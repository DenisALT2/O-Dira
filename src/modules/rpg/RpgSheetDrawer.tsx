import { CollapsibleInspectorPanel } from '../../components/ui';
import { useMemo, useState } from 'react';
import { BookOpen, Dices, Plus, Swords, Trash2, User } from 'lucide-react';
import type { RpgCharacterSheet, RpgSystem } from '../../types/rpg';
import type { CharacterAvatar, VaultNote } from '../../types/vault';
import { evaluateAttributeModifier } from '../../utils/diceRoller';
import { generateId } from '../../utils/vaultLogic';
import { playUiSound } from '../../services/uiSoundService';

export interface RpgSheetDrawerProps {
  system: RpgSystem;
  sheets: RpgCharacterSheet[];
  literaryCharacters: VaultNote[];
  avatars: CharacterAvatar[];
  onUpdateSheets: (updater: (prev: RpgCharacterSheet[]) => RpgCharacterSheet[]) => void;
  onRollFormula: (label: string, formula: string, vars: Record<string, number>) => void;
  onNotify: (msg: string) => void;
}

export function RpgSheetDrawer({
  system,
  sheets,
  literaryCharacters,
  avatars,
  onUpdateSheets,
  onRollFormula,
  onNotify,
}: RpgSheetDrawerProps) {
  const [selectedId, setSelectedId] = useState<string>(sheets[0]?.id || '');

  const active = useMemo(
    () => sheets.find((s) => s.id === selectedId) || sheets[0] || null,
    [sheets, selectedId]
  );

  const updateActive = (updater: (s: RpgCharacterSheet) => RpgCharacterSheet) => {
    if (!active) return;
    onUpdateSheets((prev) =>
      prev.map((s) =>
        s.id === active.id
          ? { ...updater(s), updatedAt: new Date().toISOString() }
          : s
      )
    );
  };

  const attrVars = useMemo(() => {
    const vars: Record<string, number> = {};
    if (!active) return vars;
    system.attributes.forEach((a) => {
      const val = active.attributes[a.id] ?? a.defaultValue;
      const mod = evaluateAttributeModifier(a.modifierFormula, val);
      vars[a.id.toLowerCase()] = mod;
      vars[a.abbr.toLowerCase()] = mod;
    });
    return vars;
  }, [active, system]);

  const handleImportLiterary = (char: VaultNote) => {
    playUiSound('success');
    const av = avatars.find((a) => a.name.toLowerCase() === char.title.toLowerCase());
    const attributes: Record<string, number> = {};
    system.attributes.forEach((a) => {
      attributes[a.id] = a.defaultValue;
    });
    const resources: Record<string, { current: number; max: number }> = {};
    system.resources.forEach((r) => {
      resources[r.id] = { current: r.defaultMax, max: r.defaultMax };
    });
    const created: RpgCharacterSheet = {
      id: generateId('sheet'),
      name: char.title,
      subtitle: char.characterProfile?.archetype || char.properties.papel || system.name,
      ownerName: 'Jogador',
      portraitUrl: char.customAvatarUrl || char.coverImage || av?.previewDataUrl,
      linkedLiteraryNoteId: char.id,
      attributes,
      resources,
      skillBonuses: {},
      attacks: [
        {
          id: generateId('atk'),
          name: 'Ataque Principal',
          formula: `${system.diceDefault} + @${system.attributes[0]?.id || 'for'}`,
          damageFormula: '1d8 + 2',
        },
      ],
      inventory: char.characterProfile?.equipment || '',
      biography: char.summary || char.characterProfile?.personality || '',
      gmNotes: '',
      updatedAt: new Date().toISOString(),
    };
    onUpdateSheets((prev) => [created, ...prev]);
    setSelectedId(created.id);
    onNotify(`Personagem "${char.title}" importado do módulo Literário!`);
  };

  return (
    <div className="h-full flex flex-col lg:flex-row overflow-hidden">
      {/* Left list */}
      <CollapsibleInspectorPanel title="Fichas RPG" side="left" widthClass="w-64" storageKey="odira_panel_rpg_sheets"><div className="p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--cg-ink-muted)]">
            Fichas ({sheets.length})
          </span>
          <button
            type="button"
            onClick={() => {
              playUiSound('click');
              const attrs: Record<string, number> = {};
              system.attributes.forEach((a) => (attrs[a.id] = a.defaultValue));
              const res: Record<string, { current: number; max: number }> = {};
              system.resources.forEach((r) => (res[r.id] = { current: r.defaultMax, max: r.defaultMax }));
              const next: RpgCharacterSheet = {
                id: generateId('sheet'),
                name: `Personagem ${sheets.length + 1}`,
                subtitle: system.name,
                ownerName: 'Jogador',
                attributes: attrs,
                resources: res,
                skillBonuses: {},
                attacks: [],
                inventory: '',
                biography: '',
                gmNotes: '',
                updatedAt: new Date().toISOString(),
              };
              onUpdateSheets((prev) => [next, ...prev]);
              setSelectedId(next.id);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--cg-accent)]/20 text-[var(--cg-accent)] text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> Nova
          </button>
        </div>

        <div className="space-y-1.5">
          {sheets.map((sh) => (
            <button
              key={sh.id}
              type="button"
              onClick={() => setSelectedId(sh.id)}
              className={`w-full text-left p-2 rounded-xl border flex items-center gap-2 transition ${
                active?.id === sh.id
                  ? 'border-[var(--cg-accent)] bg-[var(--cg-accent)]/15 text-[var(--cg-ink)]'
                  : 'border-[var(--cg-border)] bg-[var(--cg-bg)]/50 text-[var(--cg-ink-muted)]'
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-white/[0.06] overflow-hidden shrink-0 flex items-center justify-center">
                {sh.portraitUrl ? (
                  <img src={sh.portraitUrl} alt={sh.name} className="w-full h-full object-cover" />
                ) : (
                  <User className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold truncate">{sh.name}</div>
                <div className="text-[10px] opacity-75 truncate">{sh.subtitle}</div>
              </div>
            </button>
          ))}
        </div>

        {literaryCharacters.length > 0 && (
          <div className="pt-2 mt-2 border-t border-[var(--cg-border)] space-y-1.5">
            <span className="text-[10px] uppercase tracking-wider text-amber-300 font-semibold flex items-center gap-1">
              <BookOpen className="w-3 h-3" /> Importar do Literário
            </span>
            {literaryCharacters.slice(0, 6).map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleImportLiterary(ch)}
                className="w-full text-left px-2 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-[11px] text-amber-200 truncate"
              >
                + {ch.title}
              </button>
            ))}
          </div>
        )}
      </div></CollapsibleInspectorPanel>

      {/* Sheet Body */}
      {active ? (
        <div className="flex-1 overflow-y-auto p-4 md:p-5 space-y-5">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/75">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-14 h-14 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)] overflow-hidden shrink-0 flex items-center justify-center">
                {active.portraitUrl ? (
                  <img src={active.portraitUrl} alt={active.name} className="w-full h-full object-cover" />
                ) : (
                  <User className="w-6 h-6 text-[var(--cg-ink-muted)]" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <input
                  type="text"
                  value={active.name}
                  onChange={(e) => updateActive((s) => ({ ...s, name: e.target.value }))}
                  className="w-full bg-transparent text-lg font-bold text-[var(--cg-ink)] focus:outline-none"
                />
                <input
                  type="text"
                  value={active.subtitle}
                  onChange={(e) => updateActive((s) => ({ ...s, subtitle: e.target.value }))}
                  className="w-full bg-transparent text-xs text-[var(--cg-ink-muted)] focus:outline-none"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onUpdateSheets((prev) => prev.filter((s) => s.id !== active.id));
                setSelectedId('');
              }}
              aria-label="Excluir ficha"
              className="p-2 rounded-lg text-rose-400 hover:bg-rose-500/10"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          {/* Resources */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {system.resources.map((res) => {
              const cur = active.resources[res.id] || { current: res.defaultMax, max: res.defaultMax };
              const pct = Math.max(0, Math.min(100, (cur.current / Math.max(1, cur.max)) * 100));
              return (
                <div
                  key={res.id}
                  className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/70 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{res.name}</span>
                    <span className="font-mono text-[11px]" style={{ color: res.color }}>
                      {cur.current}/{cur.max}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/40 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: res.color }}
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      value={cur.current}
                      onChange={(e) =>
                        updateActive((s) => ({
                          ...s,
                          resources: {
                            ...s.resources,
                            [res.id]: { ...cur, current: Number(e.target.value) || 0 },
                          },
                        }))
                      }
                      className="w-1/2 px-2 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs font-mono text-[var(--cg-ink)]"
                    />
                    <input
                      type="number"
                      value={cur.max}
                      onChange={(e) =>
                        updateActive((s) => ({
                          ...s,
                          resources: {
                            ...s.resources,
                            [res.id]: { ...cur, max: Number(e.target.value) || 1 },
                          },
                        }))
                      }
                      className="w-1/2 px-2 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs font-mono text-[var(--cg-ink-muted)]"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Attributes (click to roll!) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
            {system.attributes.map((attr) => {
              const val = active.attributes[attr.id] ?? attr.defaultValue;
              const mod = evaluateAttributeModifier(attr.modifierFormula, val);
              return (
                <div
                  key={attr.id}
                  className="p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/75 text-center space-y-1.5"
                >
                  <button
                    type="button"
                    onClick={() =>
                      onRollFormula(
                        `${active.name} · ${attr.name}`,
                        `${system.diceDefault} + ${mod}`,
                        attrVars
                      )
                    }
                    className="w-full text-[11px] font-bold uppercase tracking-wider text-[var(--cg-accent)] hover:underline inline-flex items-center justify-center gap-1"
                  >
                    <Dices className="w-3 h-3" /> {attr.abbr}
                  </button>
                  <div className="text-lg font-extrabold font-mono text-[var(--cg-ink)]">
                    {mod >= 0 ? `+${mod}` : mod}
                  </div>
                  <input
                    type="number"
                    value={val}
                    onChange={(e) =>
                      updateActive((s) => ({
                        ...s,
                        attributes: { ...s.attributes, [attr.id]: Number(e.target.value) || 0 },
                      }))
                    }
                    className="w-14 mx-auto text-center px-1 py-0.5 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs font-mono text-[var(--cg-ink)]"
                  />
                </div>
              );
            })}
          </div>

          {/* Skills & Attacks */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="p-3.5 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/70 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                Perícias (Clique para Rolar)
              </h3>
              {system.skills.map((sk) => {
                const bonus = active.skillBonuses[sk.id] || 0;
                return (
                  <div
                    key={sk.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[var(--cg-bg)]/60 border border-[var(--cg-border)]"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onRollFormula(`${active.name} · ${sk.name}`, sk.formula, {
                          ...attrVars,
                          bonus,
                        })
                      }
                      className="flex items-center gap-1.5 text-xs font-semibold text-[var(--cg-ink)] hover:text-[var(--cg-accent)]"
                    >
                      <Dices className="w-3.5 h-3.5 text-[var(--cg-accent)]" />
                      <span>{sk.name}</span>
                    </button>
                    <input
                      type="number"
                      value={bonus}
                      onChange={(e) =>
                        updateActive((s) => ({
                          ...s,
                          skillBonuses: { ...s.skillBonuses, [sk.id]: Number(e.target.value) || 0 },
                        }))
                      }
                      className="w-14 text-center px-1.5 py-0.5 rounded bg-[var(--cg-surface)] border border-[var(--cg-border)] text-xs font-mono"
                    />
                  </div>
                );
              })}
            </section>

            <section className="p-3.5 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/70 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                  Ataques & Ações
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    updateActive((s) => ({
                      ...s,
                      attacks: [
                        ...s.attacks,
                        {
                          id: generateId('atk'),
                          name: 'Novo Ataque',
                          formula: `${system.diceDefault} + 3`,
                          damageFormula: '1d8 + 2',
                        },
                      ],
                    }))
                  }
                  className="text-xs text-[var(--cg-accent)] hover:underline"
                >
                  + Ataque
                </button>
              </div>
              {active.attacks.map((atk) => (
                <div
                  key={atk.id}
                  className="p-2 rounded-xl bg-[var(--cg-bg)]/60 border border-[var(--cg-border)] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--cg-ink)] flex items-center gap-1.5">
                      <Swords className="w-3.5 h-3.5 text-rose-400" /> {atk.name}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          onRollFormula(`${active.name} · ${atk.name} (Acerto)`, atk.formula, attrVars)
                        }
                        className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-mono"
                      >
                        {atk.formula}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onRollFormula(`${active.name} · ${atk.name} (Dano)`, atk.damageFormula, attrVars)
                        }
                        className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono"
                      >
                        {atk.damageFormula}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </section>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-xs text-[var(--cg-ink-muted)]">
          Selecione ou crie uma ficha.
        </div>
      )}
    </div>
  );
}
