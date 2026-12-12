import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Download,
  GitBranch,
  KeyRound,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  CharacterAvatar,
  GalleryMediaItem,
  MusicAlbum,
  SfxAudioItem,
} from '../../types/vault';
import { AccessibleTooltip } from '../../components/ui';
import { playUiSound } from '../../services/uiSoundService';
import { triggerFileDownload } from '../../services/storageService';
import { generateId } from '../../utils/vaultLogic';

export type CharacterExpression = 'neutro' | 'feliz' | 'surpreso' | 'tenso' | 'misterioso';
export type StoryNodeKind = 'dialogue' | 'narration' | 'puzzle' | 'ending';
export type ArgPuzzleType = 'caesar' | 'vigenere' | 'morse' | 'keypad' | 'runes';

export interface StoryChoice {
  id: string;
  label: string;
  targetNodeId: string;
  condition?: string; // e.g. "@chave >= 1"
  effect?: string; // e.g. "@chave += 1"
}

export interface ArgPuzzleConfig {
  type: ArgPuzzleType;
  prompt: string;
  answer: string;
  cipherShift?: number;
  cipherKey?: string;
  successTargetNodeId: string;
  successEffect?: string;
}

export interface StoryNode {
  id: string;
  title: string;
  kind: StoryNodeKind;
  speakerName: string;
  avatarId?: string;
  expression: CharacterExpression;
  text: string;
  backgroundGalleryId?: string;
  backgroundGradient: string;
  audioCueLabel?: string;
  sfxId?: string;
  x: number;
  y: number;
  choices: StoryChoice[];
  puzzle?: ArgPuzzleConfig;
}

export interface StoryProject {
  id: string;
  title: string;
  startNodeId: string;
  initialVariables: Record<string, number>;
  nodes: StoryNode[];
  updatedAt: string;
}

export interface StoryEngineViewProps {
  universeId: string;
  universeName: string;
  avatars: CharacterAvatar[];
  galleryItems: GalleryMediaItem[];
  albums: MusicAlbum[];
  sfxItems: SfxAudioItem[];
  onNotify: (msg: string) => void;
  onShareToChat?: (payload: { title: string; jsonText: string }) => void;
}

const MORSE_MAP: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.',
  G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..',
  M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
  S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..', '0': '-----', '1': '.----', '2': '..---',
  '3': '...--', '4': '....-', '5': '.....', '6': '-....', '7': '--...',
  '8': '---..', '9': '----.',
};

const RUNE_GLYPHS = [
  { id: '0', label: 'Sol', path: 'M16 4 L28 16 L16 28 L4 16 Z M16 10 L22 16 L16 22 L10 16 Z' },
  { id: '1', label: 'Lua', path: 'M20 5 A11 11 0 1 0 20 27 A8 8 0 1 1 20 5 Z' },
  { id: '2', label: 'Raio', path: 'M18 3 L8 17 H16 L14 29 L24 15 H16 Z' },
  { id: '3', label: 'Olho', path: 'M4 16 Q16 5 28 16 Q16 27 4 16 Z M16 12 A4 4 0 1 0 16 20 A4 4 0 1 0 16 12 Z' },
  { id: '4', label: 'Água', path: 'M16 4 C16 4 6 14 6 20 A10 10 0 0 0 26 20 C26 14 16 4 16 4 Z' },
  { id: '5', label: 'Portal', path: 'M7 27 V13 A9 9 0 0 1 25 13 V27 M12 27 V15 A4 4 0 0 1 20 15 V27' },
];

export function encodeCaesar(text: string, shift: number): string {
  const s = ((shift % 26) + 26) % 26;
  return text.toUpperCase().replace(/[A-Z]/g, (ch) => {
    const code = ch.charCodeAt(0) - 65;
    return String.fromCharCode(((code + s) % 26) + 65);
  });
}

export function encodeVigenere(text: string, key: string): string {
  const cleanKey = (key.toUpperCase().replace(/[^A-Z]/g, '') || 'ODIRA');
  let ki = 0;
  return text.toUpperCase().replace(/[A-Z]/g, (ch) => {
    const shift = cleanKey.charCodeAt(ki % cleanKey.length) - 65;
    ki++;
    const code = ch.charCodeAt(0) - 65;
    return String.fromCharCode(((code + shift) % 26) + 65);
  });
}

export function encodeMorse(text: string): string {
  return text
    .toUpperCase()
    .split('')
    .map((ch) => (ch === ' ' ? '/' : MORSE_MAP[ch] || ''))
    .filter(Boolean)
    .join(' ');
}

export function evaluateCondition(expr: string | undefined, vars: Record<string, number>): boolean {
  if (!expr || !expr.trim()) return true;
  const m = /^@([a-zA-Z0-9_]+)\s*(>=|<=|==|!=|>|<)\s*(-?\d+(?:\.\d+)?)$/.exec(expr.trim());
  if (!m) return true;
  const current = vars[m[1]] ?? 0;
  const target = parseFloat(m[3]);
  switch (m[2]) {
    case '>=': return current >= target;
    case '<=': return current <= target;
    case '==': return current === target;
    case '!=': return current !== target;
    case '>': return current > target;
    case '<': return current < target;
    default: return true;
  }
}

export function applyEffect(
  expr: string | undefined,
  vars: Record<string, number>
): Record<string, number> {
  if (!expr || !expr.trim()) return vars;
  const next = { ...vars };
  for (const part of expr.split(';')) {
    const m = /^@([a-zA-Z0-9_]+)\s*(\+=|-=|=)\s*(-?\d+(?:\.\d+)?)$/.exec(part.trim());
    if (!m) continue;
    const key = m[1];
    const val = parseFloat(m[3]);
    const prev = next[key] ?? 0;
    if (m[2] === '+=') next[key] = prev + val;
    else if (m[2] === '-=') next[key] = prev - val;
    else next[key] = val;
  }
  return next;
}

function playMorseBeepSequence(morse: string): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    let t = ctx.currentTime + 0.05;
    const unit = 0.08;
    for (const ch of morse) {
      if (ch === '.' || ch === '-') {
        const dur = ch === '.' ? unit : unit * 3;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 660;
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur);
        t += dur + unit;
      } else if (ch === ' ') {
        t += unit * 2;
      } else if (ch === '/') {
        t += unit * 5;
      }
    }
  } catch {
    // ignore Web Audio block
  }
}

function playKeypadTone(digit: string): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 320 + (parseInt(digit, 10) || 0) * 45;
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.11);
  } catch {
    // ignore
  }
}

function createStarterStory(universeName: string): StoryProject {
  const n1 = 'node_intro';
  const n2 = 'node_puzzle';
  const n3 = 'node_end';
  return {
    id: generateId('story'),
    title: `Crônica Interativa — ${universeName}`,
    startNodeId: n1,
    initialVariables: { pistas: 0, sinal: 0 },
    updatedAt: new Date().toISOString(),
    nodes: [
      {
        id: n1,
        title: 'Sinal na Frequência',
        kind: 'dialogue',
        speakerName: 'Arquivista',
        expression: 'misterioso',
        text: 'Interceptamos uma transmissão encriptada vinda do setor antigo. Você consegue decifrar o código antes que a janela se feche?',
        backgroundGradient: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 55%, #312e81 100%)',
        x: 60,
        y: 80,
        choices: [
          {
            id: generateId('ch'),
            label: 'Analisar a transmissão',
            targetNodeId: n2,
            effect: '@pistas += 1',
          },
        ],
      },
      {
        id: n2,
        title: 'Enigma ARG: Cifra de César',
        kind: 'puzzle',
        speakerName: 'Terminal O-DIRÃ',
        expression: 'tenso',
        text: 'Decodifique a palavra-chave deslocada em +3 posições no alfabeto para abrir o cofre.',
        backgroundGradient: 'linear-gradient(135deg, #111827 0%, #0f172a 50%, #134e4a 100%)',
        x: 340,
        y: 80,
        choices: [],
        puzzle: {
          type: 'caesar',
          prompt: 'Decifre o código César (+3):',
          answer: 'ODIRA',
          cipherShift: 3,
          successTargetNodeId: n3,
          successEffect: '@sinal = 1',
        },
      },
      {
        id: n3,
        title: 'Cofre Desbloqueado',
        kind: 'ending',
        speakerName: 'Arquivista',
        expression: 'feliz',
        text: 'Acesso concedido! O arquivo secreto foi restaurado com sucesso.',
        backgroundGradient: 'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 55%, #0f172a 100%)',
        x: 620,
        y: 80,
        choices: [],
      },
    ],
  };
}

function CharacterPortraitSvg({
  name,
  expression,
  accentColor,
}: {
  name: string;
  expression: CharacterExpression;
  accentColor?: string;
}) {
  const accent = accentColor || '#818cf8';
  const mouthPath =
    expression === 'feliz'
      ? 'M38 62 Q50 72 62 62'
      : expression === 'surpreso'
      ? 'M45 63 A5 6 0 1 0 55 63 A5 6 0 1 0 45 63'
      : expression === 'tenso'
      ? 'M39 66 Q50 61 61 66'
      : expression === 'misterioso'
      ? 'M41 64 Q50 66 59 61'
      : 'M40 64 L60 64';

  const browOffset = expression === 'tenso' ? 3 : expression === 'surpreso' ? -4 : 0;

  return (
    <svg
      viewBox="0 0 100 110"
      className="w-24 h-28 shrink-0 drop-shadow-lg"
      role="img"
      aria-label={`Retrato de ${name} (${expression})`}
    >
      <defs>
        <linearGradient id="odiraPortraitBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.35" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="92" height="102" rx="16" fill="url(#odiraPortraitBg)" stroke={accent} strokeWidth="2" />
      <path d="M22 104 C22 82 78 82 78 104 Z" fill={accent} opacity="0.7" />
      <circle cx="50" cy="48" r="24" fill="#e2e8f0" />
      <path d="M26 44 C26 24 74 24 74 44 C68 34 32 34 26 44 Z" fill="#1e293b" />
      <line x1="34" y1={40 + browOffset} x2="44" y2={39 - browOffset * 0.4} stroke="#1e293b" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="56" y1={39 - browOffset * 0.4} x2="66" y2={40 + browOffset} stroke="#1e293b" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="40" cy="48" r={expression === 'surpreso' ? 3.4 : 2.6} fill="#0f172a" />
      <circle cx="60" cy="48" r={expression === 'surpreso' ? 3.4 : 2.6} fill="#0f172a" />
      <path d={mouthPath} fill="none" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function exportStoryAsStandaloneHtml(project: StoryProject): string {
  const safeJson = JSON.stringify(project).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${project.title.replace(/</g, '&lt;')}</title>
<style>
  body{margin:0;font-family:system-ui,sans-serif;background:#090b10;color:#f1f5f9;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px}
  .stage{width:100%;max-width:760px;border-radius:18px;border:1px solid #334155;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.6)}
  .scene{padding:28px;min-height:360px;display:flex;flex-direction:column;justify-content:space-between}
  .meta{display:flex;justify-content:space-between;font-size:12px;opacity:.8}
  .box{background:rgba(15,23,42,.86);border:1px solid rgba(148,163,184,.25);border-radius:14px;padding:18px;margin-top:24px}
  .speaker{font-weight:700;color:#818cf8;margin-bottom:6px}
  .choices{display:flex;flex-direction:column;gap:8px;margin-top:14px}
  button{cursor:pointer;background:#4f46e5;color:#fff;border:0;border-radius:10px;padding:10px 14px;font-weight:600;text-align:left}
  button:hover{background:#6366f1}
  input{width:100%;box-sizing:border-box;padding:10px;border-radius:8px;border:1px solid #475569;background:#0f172a;color:#fff;margin-top:8px}
</style>
</head>
<body>
<div class="stage"><div id="app" class="scene"></div></div>
<script>
const STORY = ${safeJson};
let vars = Object.assign({}, STORY.initialVariables || {});
let currentId = STORY.startNodeId;
function evalCond(e){if(!e)return true;const m=/^@([a-zA-Z0-9_]+)\\s*(>=|<=|==|!=|>|<)\\s*(-?\\d+(?:\\.\\d+)?)$/.exec(e.trim());if(!m)return true;const c=vars[m[1]]||0,t=parseFloat(m[3]);return m[2]==='>='?c>=t:m[2]==='<='?c<=t:m[2]==='=='?c===t:m[2]==='!='?c!==t:m[2]==='>'?c>t:c<t;}
function applyEff(e){if(!e)return;e.split(';').forEach(p=>{const m=/^@([a-zA-Z0-9_]+)\\s*(\\+=|-=|=)\\s*(-?\\d+(?:\\.\\d+)?)$/.exec(p.trim());if(!m)return;const v=parseFloat(m[3]),cur=vars[m[1]]||0;vars[m[1]]=m[2]==='+='?cur+v:m[2]==='-='?cur-v:v;});}
function render(){
  const n = STORY.nodes.find(x=>x.id===currentId) || STORY.nodes[0];
  const el = document.getElementById('app');
  el.style.background = n.backgroundGradient || '#0f172a';
  let html = '<div class="meta"><span>'+STORY.title+'</span><span>'+JSON.stringify(vars)+'</span></div>';
  html += '<div class="box"><div class="speaker">'+(n.speakerName||n.title)+'</div><p>'+n.text+'</p>';
  if(n.kind==='puzzle' && n.puzzle){
    html += '<p style="font-family:monospace;color:#38bdf8">'+n.puzzle.prompt+'</p>';
    html += '<input id="ans" placeholder="Digite sua resposta..." /><div class="choices"><button id="checkBtn">Verificar Enigma</button></div>';
  } else {
    html += '<div class="choices">';
    (n.choices||[]).filter(c=>evalCond(c.condition)).forEach((c,i)=>{
      html += '<button data-idx="'+i+'">'+c.label+'</button>';
    });
    if(n.kind==='ending' || !(n.choices&&n.choices.length)){
      html += '<button id="restartBtn">Reiniciar História</button>';
    }
    html += '</div>';
  }
  html += '</div>';
  el.innerHTML = html;
  el.querySelectorAll('button[data-idx]').forEach(btn=>{
    btn.onclick = ()=>{
      const list = (n.choices||[]).filter(c=>evalCond(c.condition));
      const c = list[parseInt(btn.getAttribute('data-idx'),10)];
      if(!c) return;
      applyEff(c.effect);
      currentId = c.targetNodeId;
      render();
    };
  });
  const chk = document.getElementById('checkBtn');
  if(chk && n.puzzle){
    chk.onclick = ()=>{
      const val = (document.getElementById('ans').value||'').trim().toUpperCase();
      if(val === (n.puzzle.answer||'').trim().toUpperCase()){
        applyEff(n.puzzle.successEffect);
        currentId = n.puzzle.successTargetNodeId;
        render();
      } else { alert('Resposta incorreta. Tente novamente!'); }
    };
  }
  const rst = document.getElementById('restartBtn');
  if(rst){ rst.onclick = ()=>{ vars = Object.assign({}, STORY.initialVariables||{}); currentId = STORY.startNodeId; render(); }; }
}
render();
</script>
</body>
</html>`;
}

export function StoryEngineView({
  universeId,
  universeName,
  avatars,
  galleryItems,
  sfxItems,
  onNotify,
  onShareToChat,
}: StoryEngineViewProps) {
  const storageKey = `odira_story_engine_${universeId}`;

  const [project, setProject] = useState<StoryProject>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as StoryProject;
        if (parsed && Array.isArray(parsed.nodes) && parsed.nodes.length > 0) {
          return parsed;
        }
      }
    } catch {
      // fallback
    }
    return createStarterStory(universeName);
  });

  const [selectedNodeId, setSelectedNodeId] = useState<string>(() => project.nodes[0]?.id || '');
  const [playerOpen, setPlayerOpen] = useState(false);
  const [playNodeId, setPlayNodeId] = useState<string>(project.startNodeId);
  const [playVars, setPlayVars] = useState<Record<string, number>>(project.initialVariables);
  const [puzzleInput, setPuzzleInput] = useState('');
  const [runeSequence, setRuneSequence] = useState<string[]>([]);
  const [puzzleFeedback, setPuzzleFeedback] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(project));
    } catch {
      // ignore quota
    }
  }, [project, storageKey]);

  const selectedNode = useMemo(
    () => project.nodes.find((n) => n.id === selectedNodeId) || project.nodes[0] || null,
    [project.nodes, selectedNodeId]
  );

  const updateNode = useCallback((nodeId: string, patch: Partial<StoryNode>) => {
    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
    }));
  }, []);

  const handleAddNode = useCallback(
    (kind: StoryNodeKind) => {
      playUiSound('click');
      const idx = project.nodes.length;
      const newNode: StoryNode = {
        id: generateId('node'),
        title:
          kind === 'puzzle'
            ? `Enigma ARG #${idx + 1}`
            : kind === 'ending'
            ? `Final #${idx + 1}`
            : `Cena #${idx + 1}`,
        kind,
        speakerName: kind === 'narration' ? 'Narrador' : 'Personagem',
        expression: 'neutro',
        text:
          kind === 'puzzle'
            ? 'Resolva o enigma para desbloquear o próximo nó.'
            : 'Escreva o diálogo ou narração desta cena...',
        backgroundGradient: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
        x: 60 + (idx % 3) * 270,
        y: 80 + Math.floor(idx / 3) * 160,
        choices: [],
        ...(kind === 'puzzle'
          ? {
              puzzle: {
                type: 'keypad' as ArgPuzzleType,
                prompt: 'Digite a senha de 4 dígitos:',
                answer: '2048',
                successTargetNodeId: project.nodes[0]?.id || '',
                successEffect: '@enigma += 1',
              },
            }
          : {}),
      };
      setProject((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        nodes: [...prev.nodes, newNode],
      }));
      setSelectedNodeId(newNode.id);
    },
    [project.nodes]
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      if (project.nodes.length <= 1) {
        onNotify('A história precisa ter pelo menos 1 nó.');
        return;
      }
      setProject((prev) => {
        const remaining = prev.nodes.filter((n) => n.id !== nodeId);
        return {
          ...prev,
          startNodeId: prev.startNodeId === nodeId ? remaining[0].id : prev.startNodeId,
          nodes: remaining,
        };
      });
      setSelectedNodeId(project.nodes.find((n) => n.id !== nodeId)?.id || '');
    },
    [project.nodes, onNotify]
  );

  const startPlayer = useCallback(() => {
    playUiSound('click');
    setPlayNodeId(project.startNodeId);
    setPlayVars({ ...project.initialVariables });
    setPuzzleInput('');
    setRuneSequence([]);
    setPuzzleFeedback(null);
    setPlayerOpen(true);
  }, [project.startNodeId, project.initialVariables]);

  const handleExportJson = useCallback(() => {
    triggerFileDownload(
      `${project.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.odira-story.json`,
      JSON.stringify(project, null, 2),
      'application/json'
    );
    onNotify('Pacote .odira-story.json exportado!');
  }, [project, onNotify]);

  const handleExportHtml = useCallback(() => {
    const html = exportStoryAsStandaloneHtml(project);
    triggerFileDownload(
      `${project.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.html`,
      html,
      'text/html'
    );
    onNotify('Arquivo .html autônomo exportado!');
  }, [project, onNotify]);

  const activePlayNode = useMemo(
    () => project.nodes.find((n) => n.id === playNodeId) || project.nodes[0] || null,
    [project.nodes, playNodeId]
  );

  const handleVerifyPuzzle = useCallback(
    (overrideAnswer?: string) => {
      if (!activePlayNode?.puzzle) return;
      const p = activePlayNode.puzzle;
      const userVal = (overrideAnswer ?? puzzleInput).trim().toUpperCase();
      const expected = p.answer.trim().toUpperCase();
      if (userVal === expected) {
        playUiSound('success');
        setPlayVars((prev) => applyEffect(p.successEffect, prev));
        setPuzzleFeedback('Enigma resolvido!');
        setPuzzleInput('');
        setRuneSequence([]);
        if (p.successTargetNodeId) {
          setPlayNodeId(p.successTargetNodeId);
        }
      } else {
        setPuzzleFeedback('Código incorreto. Tente novamente.');
      }
    },
    [activePlayNode, puzzleInput]
  );

  const edges = useMemo(() => {
    const list: Array<{ from: StoryNode; to: StoryNode; label: string }> = [];
    const byId = new Map(project.nodes.map((n) => [n.id, n]));
    for (const node of project.nodes) {
      for (const ch of node.choices) {
        const target = byId.get(ch.targetNodeId);
        if (target) list.push({ from: node, to: target, label: ch.label });
      }
      if (node.puzzle?.successTargetNodeId) {
        const target = byId.get(node.puzzle.successTargetNodeId);
        if (target) list.push({ from: node, to: target, label: 'ARG ✓' });
      }
    }
    return list;
  }, [project.nodes]);

  return (
    <div className="h-full flex flex-col bg-[var(--cg-bg)] text-[var(--cg-ink)] overflow-hidden">
      {/* Top Toolbar */}
      <div className="h-11 sm:h-12 shrink-0 px-2.5 sm:px-3 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <GitBranch className="w-4 h-4 text-[var(--cg-accent)] shrink-0" />
          <input
            type="text"
            value={project.title}
            onChange={(e) => setProject((p) => ({ ...p, title: e.target.value }))}
            aria-label="Título da História Interativa"
            className="bg-transparent text-xs font-semibold text-[var(--cg-ink)] border-b border-transparent hover:border-[var(--cg-border)] focus:border-[var(--cg-accent)] focus:outline-none truncate w-32 sm:w-56"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <AccessibleTooltip content="Adicionar Nó de Diálogo/Cena" side="bottom">
            <button
              type="button"
              onClick={() => handleAddNode('dialogue')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] bg-white/[0.06] hover:bg-white/[0.12] border border-[var(--cg-border)]"
            >
              <Plus className="w-3 h-3" /> Cena
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Adicionar Nó de Enigma ARG (César, Vigenère, Morse, Keypad, Runas)" side="bottom">
            <button
              type="button"
              onClick={() => handleAddNode('puzzle')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 border border-amber-500/30"
            >
              <KeyRound className="w-3 h-3" /> ARG
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Testar História em Tela Cheia" side="bottom">
            <button
              type="button"
              onClick={startPlayer}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--cg-accent)] text-white hover:opacity-90"
            >
              <Play className="w-3 h-3" /> Jogar
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Exportar pacote .odira-story.json" side="bottom">
            <button
              type="button"
              onClick={handleExportJson}
              className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
              aria-label="Exportar JSON"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Exportar .html autônomo jogável" side="bottom">
            <button
              type="button"
              onClick={handleExportHtml}
              className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
              aria-label="Exportar HTML Standalone"
            >
              <Code2 className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>

          {onShareToChat && (
            <AccessibleTooltip content="Compartilhar pacote no Chat Global" side="bottom">
              <button
                type="button"
                onClick={() =>
                  onShareToChat({
                    title: project.title,
                    jsonText: JSON.stringify(project),
                  })
                }
                className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-accent)]"
                aria-label="Compartilhar no Chat Global"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
            </AccessibleTooltip>
          )}
        </div>
      </div>

      {/* Main Split: Visual Node Graph + Inspector */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
        {/* Visual Node Graph Canvas */}
        <div className="flex-1 min-w-0 relative overflow-auto bg-[radial-gradient(circle_at_1px_1px,rgba(148,163,184,0.16)_1px,transparent_0)] [background-size:20px_20px]">
          <div className="relative min-w-[920px] min-h-[540px] p-6">
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              {edges.map((edge, idx) => {
                const x1 = edge.from.x + 110;
                const y1 = edge.from.y + 42;
                const x2 = edge.to.x + 110;
                const y2 = edge.to.y + 42;
                return (
                  <g key={`${edge.from.id}-${edge.to.id}-${idx}`}>
                    <path
                      d={`M ${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke="var(--cg-accent)"
                      strokeOpacity="0.55"
                      strokeWidth="2"
                    />
                  </g>
                );
              })}
            </svg>

            {project.nodes.map((node) => {
              const isSelected = selectedNode?.id === node.id;
              const isStart = project.startNodeId === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  style={{ left: `${node.x}px`, top: `${node.y}px` }}
                  className={`absolute w-56 text-left rounded-xl p-2.5 border transition shadow-lg ${
                    isSelected
                      ? 'border-[var(--cg-accent)] bg-[var(--cg-surface)] ring-2 ring-[var(--cg-accent)]/30'
                      : 'border-[var(--cg-border)] bg-[var(--cg-surface)]/90 hover:border-[var(--cg-accent)]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--cg-accent)]">
                      {node.kind === 'puzzle'
                        ? `ARG · ${node.puzzle?.type || 'enigma'}`
                        : node.kind === 'ending'
                        ? 'Final'
                        : node.speakerName || 'Cena'}
                    </span>
                    {isStart && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-semibold">
                        INÍCIO
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-semibold text-[var(--cg-ink)] truncate">
                    {node.title}
                  </div>
                  <div className="text-[11px] text-[var(--cg-ink-muted)] line-clamp-2 mt-0.5">
                    {node.text}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Node Inspector */}
        {selectedNode && (
          <aside className="w-full md:w-80 max-h-[46vh] md:max-h-none shrink-0 border-t md:border-t-0 md:border-l border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-y-auto p-3 pb-16 md:pb-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                Inspetor do Nó
              </span>
              <div className="flex items-center gap-1">
                {project.startNodeId !== selectedNode.id && (
                  <button
                    type="button"
                    onClick={() => setProject((p) => ({ ...p, startNodeId: selectedNode.id }))}
                    className="px-2 py-0.5 rounded text-[10px] border border-[var(--cg-border)] hover:border-[var(--cg-accent)]"
                  >
                    Definir Início
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDeleteNode(selectedNode.id)}
                  aria-label="Excluir nó"
                  className="p-1 rounded text-[var(--cg-ink-muted)] hover:text-rose-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <input
                type="text"
                value={selectedNode.title}
                onChange={(e) => updateNode(selectedNode.id, { title: e.target.value })}
                placeholder="Título do nó"
                className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs"
              />

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={selectedNode.kind}
                  onChange={(e) => {
                    const kind = e.target.value as StoryNodeKind;
                    updateNode(selectedNode.id, {
                      kind,
                      puzzle:
                        kind === 'puzzle' && !selectedNode.puzzle
                          ? {
                              type: 'caesar',
                              prompt: 'Decifre o código:',
                              answer: 'ODIRA',
                              cipherShift: 3,
                              successTargetNodeId: project.nodes[0]?.id || '',
                            }
                          : selectedNode.puzzle,
                    });
                  }}
                  aria-label="Tipo de nó"
                  className="px-2 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs"
                >
                  <option value="dialogue">Diálogo</option>
                  <option value="narration">Narração</option>
                  <option value="puzzle">Enigma ARG</option>
                  <option value="ending">Final</option>
                </select>

                <select
                  value={selectedNode.expression}
                  onChange={(e) =>
                    updateNode(selectedNode.id, {
                      expression: e.target.value as CharacterExpression,
                    })
                  }
                  aria-label="Expressão do personagem"
                  className="px-2 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs"
                >
                  <option value="neutro">Neutro</option>
                  <option value="feliz">Feliz</option>
                  <option value="surpreso">Surpreso</option>
                  <option value="tenso">Tenso</option>
                  <option value="misterioso">Misterioso</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={selectedNode.speakerName}
                  onChange={(e) => updateNode(selectedNode.id, { speakerName: e.target.value })}
                  placeholder="Personagem"
                  className="px-2 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs"
                />
                <select
                  value={selectedNode.avatarId || ''}
                  onChange={(e) => {
                    const av = avatars.find((a) => a.id === e.target.value);
                    updateNode(selectedNode.id, {
                      avatarId: e.target.value || undefined,
                      speakerName: av ? av.name : selectedNode.speakerName,
                    });
                  }}
                  aria-label="Avatar SVG"
                  className="px-2 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs"
                >
                  <option value="">Avatar SVG Padrão</option>
                  {avatars.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={selectedNode.backgroundGalleryId || ''}
                  onChange={(e) =>
                    updateNode(selectedNode.id, {
                      backgroundGalleryId: e.target.value || undefined,
                    })
                  }
                  aria-label="Cenário da Galeria"
                  className="px-2 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs"
                >
                  <option value="">Cenário Gradiente</option>
                  {galleryItems
                    .filter((g) => g.kind === 'image')
                    .map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                </select>

                <select
                  value={selectedNode.sfxId || ''}
                  onChange={(e) =>
                    updateNode(selectedNode.id, {
                      sfxId: e.target.value || undefined,
                    })
                  }
                  aria-label="SFX do Músico"
                  className="px-2 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs"
                >
                  <option value="">Sem SFX</option>
                  {sfxItems.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <textarea
                rows={4}
                value={selectedNode.text}
                onChange={(e) => updateNode(selectedNode.id, { text: e.target.value })}
                placeholder="Texto da cena..."
                className="w-full px-2.5 py-2 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs resize-none"
              />
            </div>

            {/* ARG Puzzle Config */}
            {selectedNode.kind === 'puzzle' && selectedNode.puzzle && (
              <div className="p-2.5 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-2">
                <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" /> Configuração do Enigma ARG
                </div>
                <select
                  value={selectedNode.puzzle.type}
                  onChange={(e) =>
                    updateNode(selectedNode.id, {
                      puzzle: {
                        ...selectedNode.puzzle!,
                        type: e.target.value as ArgPuzzleType,
                        answer:
                          e.target.value === 'runes'
                            ? '0,2,4'
                            : e.target.value === 'keypad'
                            ? '2048'
                            : selectedNode.puzzle!.answer,
                      },
                    })
                  }
                  className="w-full px-2 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs"
                >
                  <option value="caesar">Cifra de César</option>
                  <option value="vigenere">Cifra de Vigenère</option>
                  <option value="morse">Decodificador Morse</option>
                  <option value="keypad">Teclado Numérico</option>
                  <option value="runes">Sequência de Runas</option>
                </select>
                <input
                  type="text"
                  value={selectedNode.puzzle.prompt}
                  onChange={(e) =>
                    updateNode(selectedNode.id, {
                      puzzle: { ...selectedNode.puzzle!, prompt: e.target.value },
                    })
                  }
                  placeholder="Enunciado do enigma"
                  className="w-full px-2 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs"
                />
                <input
                  type="text"
                  value={selectedNode.puzzle.answer}
                  onChange={(e) =>
                    updateNode(selectedNode.id, {
                      puzzle: { ...selectedNode.puzzle!, answer: e.target.value },
                    })
                  }
                  placeholder="Resposta correta (ex: ODIRA ou 0,2,4)"
                  className="w-full px-2 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs font-mono"
                />
                <select
                  value={selectedNode.puzzle.successTargetNodeId}
                  onChange={(e) =>
                    updateNode(selectedNode.id, {
                      puzzle: { ...selectedNode.puzzle!, successTargetNodeId: e.target.value },
                    })
                  }
                  aria-label="Nó de destino ao acertar"
                  className="w-full px-2 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs"
                >
                  {project.nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      Destino: {n.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Choices Editor */}
            {selectedNode.kind !== 'puzzle' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[var(--cg-ink-muted)]">
                    Escolhas Ramificadas
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateNode(selectedNode.id, {
                        choices: [
                          ...selectedNode.choices,
                          {
                            id: generateId('ch'),
                            label: 'Continuar',
                            targetNodeId: project.nodes[0]?.id || selectedNode.id,
                          },
                        ],
                      })
                    }
                    className="text-[11px] text-[var(--cg-accent)] hover:underline"
                  >
                    + Escolha
                  </button>
                </div>

                {selectedNode.choices.map((ch, idx) => (
                  <div
                    key={ch.id}
                    className="p-2 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)]/60 space-y-1.5"
                  >
                    <div className="flex gap-1">
                      <input
                        type="text"
                        value={ch.label}
                        onChange={(e) => {
                          const next = [...selectedNode.choices];
                          next[idx] = { ...ch, label: e.target.value };
                          updateNode(selectedNode.id, { choices: next });
                        }}
                        placeholder="Texto da escolha"
                        className="flex-1 px-2 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[11px]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateNode(selectedNode.id, {
                            choices: selectedNode.choices.filter((c) => c.id !== ch.id),
                          })
                        }
                        aria-label="Remover escolha"
                        className="p-1 text-[var(--cg-ink-muted)] hover:text-rose-400"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                    <select
                      value={ch.targetNodeId}
                      onChange={(e) => {
                        const next = [...selectedNode.choices];
                        next[idx] = { ...ch, targetNodeId: e.target.value };
                        updateNode(selectedNode.id, { choices: next });
                      }}
                      className="w-full px-2 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[11px]"
                    >
                      {project.nodes.map((n) => (
                        <option key={n.id} value={n.id}>
                          Ir para: {n.title}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-1">
                      <input
                        type="text"
                        value={ch.condition || ''}
                        onChange={(e) => {
                          const next = [...selectedNode.choices];
                          next[idx] = { ...ch, condition: e.target.value };
                          updateNode(selectedNode.id, { choices: next });
                        }}
                        placeholder="@var >= 1"
                        className="px-1.5 py-0.5 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[10px] font-mono"
                      />
                      <input
                        type="text"
                        value={ch.effect || ''}
                        onChange={(e) => {
                          const next = [...selectedNode.choices];
                          next[idx] = { ...ch, effect: e.target.value };
                          updateNode(selectedNode.id, { choices: next });
                        }}
                        placeholder="@var += 1"
                        className="px-1.5 py-0.5 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[10px] font-mono"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Fullscreen Visual Novel & ARG Player Modal */}
      {playerOpen && activePlayNode && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div
            className="w-full max-w-3xl rounded-2xl border border-white/15 overflow-hidden shadow-2xl flex flex-col min-h-[480px]"
            style={{ background: activePlayNode.backgroundGradient }}
          >
            <div className="px-4 py-2.5 bg-black/40 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                <span>{project.title}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 text-[10px] font-mono text-indigo-200 bg-white/10 px-2 py-0.5 rounded-full">
                  {Object.entries(playVars).map(([k, v]) => (
                    <span key={k}>@{k}={v}</span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={startPlayer}
                  aria-label="Reiniciar"
                  className="p-1 rounded hover:bg-white/10 text-white/80"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPlayerOpen(false)}
                  aria-label="Fechar player"
                  className="p-1 rounded hover:bg-white/10 text-white/80"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 p-6 flex flex-col justify-end gap-4">
              <div className="flex items-end gap-4 bg-slate-950/85 border border-white/15 rounded-2xl p-4 backdrop-blur-md">
                <CharacterPortraitSvg
                  name={activePlayNode.speakerName || activePlayNode.title}
                  expression={activePlayNode.expression}
                />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                    {activePlayNode.speakerName || activePlayNode.title}
                  </div>
                  <p className="text-sm text-slate-100 leading-relaxed whitespace-pre-wrap">
                    {activePlayNode.text}
                  </p>

                  {/* ARG Puzzle Interactive UI */}
                  {activePlayNode.kind === 'puzzle' && activePlayNode.puzzle && (
                    <div className="mt-3 p-3 rounded-xl bg-black/50 border border-amber-400/30 space-y-2.5">
                      <div className="text-xs font-semibold text-amber-300">
                        {activePlayNode.puzzle.prompt}
                      </div>

                      {activePlayNode.puzzle.type === 'caesar' && (
                        <div className="font-mono text-sm tracking-widest text-cyan-300 bg-slate-900 px-3 py-2 rounded-lg">
                          {encodeCaesar(
                            activePlayNode.puzzle.answer,
                            activePlayNode.puzzle.cipherShift ?? 3
                          )}
                        </div>
                      )}

                      {activePlayNode.puzzle.type === 'vigenere' && (
                        <div className="font-mono text-sm tracking-widest text-cyan-300 bg-slate-900 px-3 py-2 rounded-lg">
                          {encodeVigenere(
                            activePlayNode.puzzle.answer,
                            activePlayNode.puzzle.cipherKey || 'ODIRA'
                          )}{' '}
                          <span className="text-[10px] text-slate-400">
                            (Chave: {activePlayNode.puzzle.cipherKey || 'ODIRA'})
                          </span>
                        </div>
                      )}

                      {activePlayNode.puzzle.type === 'morse' && (
                        <div className="flex items-center justify-between gap-2 bg-slate-900 px-3 py-2 rounded-lg">
                          <span className="font-mono text-sm tracking-widest text-emerald-300">
                            {encodeMorse(activePlayNode.puzzle.answer)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              playMorseBeepSequence(encodeMorse(activePlayNode.puzzle!.answer))
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 text-white text-[11px]"
                          >
                            <Radio className="w-3 h-3" /> Ouvir Morse
                          </button>
                        </div>
                      )}

                      {activePlayNode.puzzle.type === 'keypad' && (
                        <div className="space-y-2">
                          <div className="font-mono text-center text-base tracking-[0.4em] bg-slate-900 py-1.5 rounded text-emerald-300">
                            {puzzleInput || '----'}
                          </div>
                          <div className="grid grid-cols-5 gap-1.5">
                            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((d) => (
                              <button
                                key={d}
                                type="button"
                                onClick={() => {
                                  playKeypadTone(d);
                                  setPuzzleInput((v) => (v + d).slice(0, 8));
                                }}
                                className="py-1.5 rounded bg-slate-800 hover:bg-indigo-600 text-white font-mono text-xs font-bold"
                              >
                                {d}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {activePlayNode.puzzle.type === 'runes' && (
                        <div className="space-y-2">
                          <div className="grid grid-cols-6 gap-1.5">
                            {RUNE_GLYPHS.map((r) => {
                              const active = runeSequence.includes(r.id);
                              return (
                                <button
                                  key={r.id}
                                  type="button"
                                  onClick={() => {
                                    playUiSound('click');
                                    const next = [...runeSequence, r.id];
                                    setRuneSequence(next);
                                    setPuzzleInput(next.join(','));
                                  }}
                                  className={`p-2 rounded-lg border flex flex-col items-center gap-1 transition ${
                                    active
                                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                      : 'border-white/15 bg-slate-900 text-slate-300 hover:border-indigo-400'
                                  }`}
                                >
                                  <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d={r.path} />
                                  </svg>
                                  <span className="text-[9px]">{r.label}</span>
                                </button>
                              );
                            })}
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span>Sequência: {runeSequence.join(' → ') || 'nenhuma'}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setRuneSequence([]);
                                setPuzzleInput('');
                              }}
                              className="text-amber-300 hover:underline"
                            >
                              Limpar
                            </button>
                          </div>
                        </div>
                      )}

                      {activePlayNode.puzzle.type !== 'runes' && (
                        <input
                          type="text"
                          value={puzzleInput}
                          onChange={(e) => setPuzzleInput(e.target.value)}
                          placeholder="Digite a resposta decodificada..."
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs font-mono text-white"
                        />
                      )}

                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-amber-200">{puzzleFeedback || ''}</span>
                        <button
                          type="button"
                          onClick={() => handleVerifyPuzzle()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Verificar
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Branching Choices */}
                  {activePlayNode.kind !== 'puzzle' && (
                    <div className="pt-2 flex flex-col gap-1.5">
                      {activePlayNode.choices
                        .filter((c) => evaluateCondition(c.condition, playVars))
                        .map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              playUiSound('click');
                              setPlayVars((prev) => applyEffect(c.effect, prev));
                              setPlayNodeId(c.targetNodeId);
                              setPuzzleFeedback(null);
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl bg-indigo-600/80 hover:bg-indigo-500 text-white text-xs font-semibold transition flex items-center justify-between"
                          >
                            <span>{c.label}</span>
                            {activePlayNode.sfxId && <Volume2 className="w-3.5 h-3.5 opacity-70" />}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
