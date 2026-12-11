import type { RpgDiceRollResult } from '../types/rpg';

/**
 * Avalia fórmulas de dados de RPG com suporte a:
 * - XdY (ex.: 1d20, 3d6)
 * - Keep highest / lowest: 4d6kh3, 2d20kl1 (vantagem / desvantagem)
 * - Exploding dice: 1d6! (explode no valor máximo, limitado a 10 explosões)
 * - Modificadores aritméticos (+5, -2) e variáveis (@for, @bonus)
 * - Prefixo /gmroll ou /gmr para rolagem secreta do Mestre
 */
export function rollDiceFormula(
  rawInput: string,
  variables: Record<string, number> = {}
): RpgDiceRollResult {
  let input = rawInput.trim();
  let gmOnly = false;

  if (/^\/(gmroll|gmr)\b/i.test(input)) {
    gmOnly = true;
    input = input.replace(/^\/(gmroll|gmr)\s*/i, '');
  } else if (/^\/(r|roll)\b/i.test(input)) {
    input = input.replace(/^\/(r|roll)\s*/i, '');
  }

  if (!input) {
    input = '1d20';
  }

  // Substitute @var tokens
  const substituted = input.replace(/@([a-zA-Z0-9_]+)/g, (_, key: string) => {
    const lower = key.toLowerCase();
    const val = variables[lower] ?? variables[key] ?? 0;
    return String(val);
  });

  // Tokenize into signed terms
  const clean = substituted.replace(/\s+/g, '');
  const terms = clean.match(/[+-]?[^+-]+/g) || [];

  let total = 0;
  let flatBonus = 0;
  let isCrit = false;
  let isFumble = false;
  const parts: string[] = [];
  const dice: NonNullable<RpgDiceRollResult['dice']> = [];
  let dieIdx = 0;

  for (const rawTerm of terms) {
    const sign = rawTerm.startsWith('-') ? -1 : 1;
    const body = rawTerm.replace(/^[+-]/, '');
    const diceMatch = body.match(/^(\d*)d(\d+)(!)?(?:(kh|kl)(\d+))?$/i);

    if (diceMatch) {
      const count = Math.min(50, Math.max(1, parseInt(diceMatch[1] || '1', 10)));
      const sides = Math.min(1000, Math.max(2, parseInt(diceMatch[2], 10)));
      const exploding = Boolean(diceMatch[3]);
      const keepMode = diceMatch[4]?.toLowerCase() as 'kh' | 'kl' | undefined;
      const keepCount = diceMatch[5] ? parseInt(diceMatch[5], 10) : count;

      const rolls: number[] = [];
      for (let i = 0; i < count; i += 1) {
        let r = Math.floor(Math.random() * sides) + 1;
        rolls.push(r);
        if (exploding) {
          let guard = 0;
          while (r === sides && guard < 10) {
            r = Math.floor(Math.random() * sides) + 1;
            rolls.push(r);
            guard += 1;
          }
        }
      }

      const indexed = rolls.map((value, idx) => ({ value, idx }));
      let keptIndices = new Set<number>(indexed.map((item) => item.idx));
      if (keepMode === 'kh') {
        keptIndices = new Set(
          [...indexed]
            .sort((a, b) => b.value - a.value)
            .slice(0, Math.min(keepCount, rolls.length))
            .map((item) => item.idx)
        );
      } else if (keepMode === 'kl') {
        keptIndices = new Set(
          [...indexed]
            .sort((a, b) => a.value - b.value)
            .slice(0, Math.min(keepCount, rolls.length))
            .map((item) => item.idx)
        );
      }

      const kept = rolls.filter((_, idx) => keptIndices.has(idx));
      rolls.forEach((value, idx) => {
        dice.push({
          id: `die_${dieIdx++}`,
          sides,
          value,
          sign,
          kept: keptIndices.has(idx),
        });
      });

      if (sides === 20 && kept.length === 1) {
        if (kept[0] === 20) isCrit = true;
        if (kept[0] === 1) isFumble = true;
      }

      const subSum = kept.reduce((acc, n) => acc + n, 0);
      total += sign * subSum;
      const prefix = parts.length === 0 ? (sign < 0 ? '-' : '') : sign < 0 ? ' - ' : ' + ';
      parts.push(`${prefix}[${rolls.join(', ')}]`);
    } else {
      const num = Number(body);
      if (Number.isFinite(num)) {
        total += sign * num;
        flatBonus += sign * num;
        const prefix = parts.length === 0 ? (sign < 0 ? '-' : '') : sign < 0 ? ' - ' : ' + ';
        parts.push(`${prefix}${Math.abs(num)}`);
      }
    }
  }

  return {
    formula: input,
    total,
    breakdown: parts.join('') || '0',
    isCrit,
    isFumble,
    gmOnly,
    dice,
    flatBonus,
  };
}

/**
 * Avalia fórmula de modificador de atributo (ex.: "floor((val - 10) / 2)").
 */
export function evaluateAttributeModifier(formula: string, val: number): number {
  const f = (formula || 'val').trim().toLowerCase();
  if (f === 'val') return val;
  if (f.includes('(val - 10) / 2') || f.includes('(val-10)/2')) {
    return Math.floor((val - 10) / 2);
  }
  if (f.includes('(val - 10) / 5') || f.includes('(val-10)/5')) {
    return Math.floor((val - 10) / 5);
  }
  const simpleDiv = f.match(/^floor\(val\s*\/\s*(\d+)\)$/);
  if (simpleDiv) {
    return Math.floor(val / Math.max(1, Number(simpleDiv[1])));
  }
  return val;
}
