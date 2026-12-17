import {
  BookOpen,
  Edit3,
  Heart,
  Image as ImageIcon,
  Link2,
  MessageCircle,
  Shield,
  Sparkles,
  Star,
  Tag,
  User,
} from 'lucide-react';
import type { CharacterAvatar, VaultNote, WorldBibleEntry } from '../../../../../core/types/vault';
import type { BacklinkMatch } from '../../../../../services/crossModuleService';
import { playUiSound } from '../../../../../services/uiSoundService';
import { AvatarSvg } from '../../../../visual/modes/novo/tabs/avatar/AvatarSvg';
import { getBibleCategorySchema } from '../bibleSchemas';
import { getRelationKindColor } from './CharacterRelationsBoard';

function GeometricSvgDivider() {
  return (
    <div className="my-5 flex items-center justify-center opacity-50" aria-hidden="true">
      <svg viewBox="0 0 320 16" className="w-64 h-4 text-[var(--cg-accent)]">
        <line x1="0" y1="8" x2="128" y2="8" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" />
        <polygon points="160,2 168,8 160,14 152,8" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="142" cy="8" r="2" fill="currentColor" />
        <circle cx="178" cy="8" r="2" fill="currentColor" />
        <line x1="192" y1="8" x2="320" y2="8" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" />
      </svg>
    </div>
  );
}

export function CharacterDossierView({
  character,
  avatarUrl,
  linkedAvatar,
  allCharacters = [],
  avatars = [],
  backlinks = [],
  onSelectNote,
  onExitDossier,
}: {
  character: VaultNote;
  avatarUrl?: string;
  linkedAvatar?: CharacterAvatar | null;
  allCharacters?: VaultNote[];
  avatars?: CharacterAvatar[];
  backlinks?: BacklinkMatch[];
  onSelectNote?: (noteId: string) => void;
  onExitDossier: () => void;
}) {
  const p = character.characterProfile || {};
  const props = character.properties;

  const customPropRows: Array<[string, string]> = Object.entries(props?.custom || {})
    .filter(([, val]) => val !== '' && val !== undefined && val !== null)
    .map(([key, val]) => [key, typeof val === 'boolean' ? (val ? 'Sim' : 'Não') : String(val)]);

  const rawMetaRows: Array<[string, string | undefined]> = [
    ['Nome Completo', p.fullName],
    ['Alcunhas / Epítetos', p.aliases],
    ['Papel / Título', props?.papel],
    ['Linhagem / Facção', props?.linhagem],
    ['Idade', p.age],
    ['Espécie / Origem', [p.species, p.origin].filter(Boolean).join(' · ') || undefined],
    ['Ocupação', p.occupation],
    ['Estado Atual', p.status],
    ['Arquétipo', p.archetype],
    ['MBTI', p.mbti],
    ['Zodíaco / Signo', p.zodiac],
    ['Localização', props?.localizacao],
    ['Era / Ano', [props?.era, props?.ano !== undefined && props?.ano !== null ? String(props.ano) : ''].filter(Boolean).join(' · ') || undefined],
    ...customPropRows,
  ];
  const metaRows = rawMetaRows.filter((pair): pair is [string, string] => Boolean(pair[1]?.trim()));

  const hasPsySection = Boolean(
    p.appearance ||
      p.personality ||
      p.flaw ||
      p.desire ||
      p.fear ||
      p.internalArc ||
      p.externalArc ||
      p.voiceTone
  );
  const hasCombatSection = Boolean(
    p.powerSource ||
      p.combatStyle ||
      p.weaknesses ||
      p.equipment ||
      (p.abilities && p.abilities.length > 0)
  );
  const hasRoleplaySection = Boolean(
    p.roleplayGreeting || p.roleplayTone || p.roleplayExamples || p.roleplayGuidelines
  );
  const hasRelations = Boolean(p.relations && p.relations.length > 0);
  const hasVisuals = Boolean(p.visualLinks && p.visualLinks.length > 0);
  const topics = (character.characterTopics || []).filter(
    (t) => t.content?.trim() || (t.fields && t.fields.length > 0)
  );

  return (
    <div className="h-full overflow-y-auto px-5 pt-6 pb-24 bg-[var(--bg-app)] odira-scroll">
      <article className="max-w-3xl mx-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 md:p-9 shadow-[var(--surface-top-highlight)] odira-view-enter">
        <div className="flex items-center justify-between gap-3 mb-5 pb-3 border-b border-[var(--border-subtle)]">
          <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] font-semibold text-[var(--cg-accent-text)]">
            <BookOpen className="w-3.5 h-3.5" /> Dossiê Oficial
          </span>
          <button
            type="button"
            onClick={() => {
              playUiSound('click');
              onExitDossier();
            }}
            className="inline-flex items-center gap-1.5 h-[32px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-primary)]/50 text-xs font-medium text-[var(--text-primary)] active:scale-[0.97] transition-all cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Voltar à Edição</span>
          </button>
        </div>

        {/* Identity Hero */}
        <div className="flex flex-col sm:flex-row gap-5 items-start">
          <div className="w-28 h-28 rounded-2xl border border-[var(--cg-border)] bg-white/[0.04] overflow-hidden shrink-0 flex items-center justify-center">
            {character.customAvatarUrl || avatarUrl || character.coverImage ? (
              <img
                src={character.customAvatarUrl || avatarUrl || character.coverImage}
                alt={character.title}
                className="w-full h-full object-cover"
              />
            ) : linkedAvatar ? (
              <AvatarSvg config={linkedAvatar.config} name={character.title} className="w-full h-full" />
            ) : (
              <User className="w-10 h-10 text-[var(--cg-ink-muted)]" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-serif font-bold text-[var(--cg-ink)]">
                {character.title || 'Sem nome'}
              </h1>
              {typeof props?.importancia === 'number' && props.importancia > 0 && (
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/25 text-amber-400 text-[11px]">
                  {Array.from({ length: props.importancia }).map((_, i) => (
                    <Star key={i} className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                  ))}
                </span>
              )}
              {character.folderId && (
                <span className="px-2 py-0.5 rounded-md text-[10px] uppercase tracking-wider bg-white/[0.05] border border-[var(--cg-border)] text-[var(--cg-ink-muted)]">
                  {character.folderId}
                </span>
              )}
            </div>
            {character.summary && (
              <p className="mt-1.5 text-sm text-[var(--cg-ink-muted)] leading-relaxed whitespace-pre-wrap">
                {character.summary}
              </p>
            )}
            {character.supertags?.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {character.supertags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-[var(--cg-accent)]/15 text-[var(--cg-accent)]"
                  >
                    <Tag className="w-2.5 h-2.5" /> {t}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Metadata */}
        {metaRows.length > 0 && (
          <>
            <GeometricSvgDivider />
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {metaRows.map(([k, v]) => (
                <div key={k} className="p-2.5 rounded-xl bg-[var(--cg-bg)]/60 border border-[var(--cg-border)]">
                  <dt className="text-[10px] uppercase tracking-wider text-[var(--cg-ink-muted)]">{k}</dt>
                  <dd className="mt-0.5 font-medium text-[var(--cg-ink)]">{v}</dd>
                </div>
              ))}
            </dl>
          </>
        )}

        {/* Appearance, Psychology & Narrative Arc */}
        {hasPsySection && (
          <>
            <GeometricSvgDivider />
            <div className="space-y-4 text-sm leading-relaxed text-[var(--cg-ink)]">
              {p.appearance && (
                <section>
                  <h2 className="text-xs uppercase tracking-wider font-bold text-[var(--cg-accent)] mb-1">
                    Aparência & Vestimenta
                  </h2>
                  <p className="whitespace-pre-wrap">{p.appearance}</p>
                </section>
              )}
              {p.personality && (
                <section>
                  <h2 className="text-xs uppercase tracking-wider font-bold text-[var(--cg-accent)] mb-1">
                    Personalidade
                  </h2>
                  <p className="whitespace-pre-wrap">{p.personality}</p>
                </section>
              )}
              {(p.desire || p.fear || p.flaw || p.voiceTone) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {p.desire && (
                    <div className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/65">
                      <div className="text-[11px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-bold">
                        Desejo Central
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-primary)] whitespace-pre-wrap">{p.desire}</p>
                    </div>
                  )}
                  {p.fear && (
                    <div className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/65">
                      <div className="text-[11px] uppercase tracking-wider text-rose-600 dark:text-rose-400 font-bold">
                        Maior Medo
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-primary)] whitespace-pre-wrap">{p.fear}</p>
                    </div>
                  )}
                  {p.flaw && (
                    <div className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/65">
                      <div className="text-[11px] uppercase tracking-wider text-amber-500 font-bold">
                        Falha Trágica
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-primary)] whitespace-pre-wrap">{p.flaw}</p>
                    </div>
                  )}
                  {p.voiceTone && (
                    <div className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/65">
                      <div className="text-[11px] uppercase tracking-wider text-[var(--cg-accent)] font-bold">
                        Tom de Voz
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-primary)] whitespace-pre-wrap">{p.voiceTone}</p>
                    </div>
                  )}
                </div>
              )}
              {(p.internalArc || p.externalArc) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {p.internalArc && (
                    <div className="p-3.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/60">
                      <div className="text-[10px] uppercase tracking-wider font-bold text-[var(--cg-accent)]">
                        Arco Interno
                      </div>
                      <p className="mt-1 text-xs text-[var(--cg-ink)] whitespace-pre-wrap">{p.internalArc}</p>
                    </div>
                  )}
                  {p.externalArc && (
                    <div className="p-3.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/60">
                      <div className="text-[10px] uppercase tracking-wider font-bold text-[var(--cg-accent)]">
                        Arco Externo
                      </div>
                      <p className="mt-1 text-xs text-[var(--cg-ink)] whitespace-pre-wrap">{p.externalArc}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* Combat & Abilities */}
        {hasCombatSection && (
          <>
            <GeometricSvgDivider />
            <section className="space-y-3">
              <h2 className="text-xs uppercase tracking-wider font-bold text-[var(--cg-accent)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Habilidades, Poderes & Combate
              </h2>

              {(p.powerSource || p.combatStyle || p.weaknesses || p.equipment) && (
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {p.powerSource && (
                    <div className="p-2.5 rounded-xl bg-[var(--cg-bg)]/60 border border-[var(--cg-border)]">
                      <dt className="text-[10px] uppercase tracking-wider text-[var(--cg-ink-muted)]">Fonte de Poder</dt>
                      <dd className="mt-0.5 text-[var(--cg-ink)]">{p.powerSource}</dd>
                    </div>
                  )}
                  {p.combatStyle && (
                    <div className="p-2.5 rounded-xl bg-[var(--cg-bg)]/60 border border-[var(--cg-border)]">
                      <dt className="text-[10px] uppercase tracking-wider text-[var(--cg-ink-muted)]">Estilo de Combate</dt>
                      <dd className="mt-0.5 text-[var(--cg-ink)]">{p.combatStyle}</dd>
                    </div>
                  )}
                  {p.weaknesses && (
                    <div className="p-2.5 rounded-xl bg-[var(--cg-bg)]/60 border border-[var(--cg-border)]">
                      <dt className="text-[10px] uppercase tracking-wider text-[var(--cg-ink-muted)]">Fraquezas & Custos</dt>
                      <dd className="mt-0.5 text-[var(--cg-ink)]">{p.weaknesses}</dd>
                    </div>
                  )}
                  {p.equipment && (
                    <div className="p-2.5 rounded-xl bg-[var(--cg-bg)]/60 border border-[var(--cg-border)]">
                      <dt className="text-[10px] uppercase tracking-wider text-[var(--cg-ink-muted)]">Equipamento Principal</dt>
                      <dd className="mt-0.5 text-[var(--cg-ink)]">{p.equipment}</dd>
                    </div>
                  )}
                </dl>
              )}

              {p.abilities && p.abilities.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {p.abilities.map((ab) => (
                    <div
                      key={ab.id}
                      className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/60 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--cg-ink)]">
                          <Shield className="w-3 h-3 text-[var(--cg-accent)]" />
                          {ab.name}
                        </span>
                        <span className="text-[10px] text-[var(--cg-accent)] font-medium">
                          {[ab.category, ab.level].filter(Boolean).join(' · ')}
                        </span>
                      </div>
                      {ab.cost && (
                        <div className="text-[10px] font-mono text-[var(--cg-ink-muted)]">
                          Custo: {ab.cost}
                        </div>
                      )}
                      {ab.description && (
                        <p className="text-xs text-[var(--cg-ink-muted)] whitespace-pre-wrap">
                          {ab.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {/* Relations */}
        {hasRelations && (
          <>
            <GeometricSvgDivider />
            <section className="space-y-2.5">
              <h2 className="text-xs uppercase tracking-wider font-bold text-[var(--cg-accent)] flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5" /> Relações & Vínculos
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(p.relations || []).map((rel) => {
                  const target = allCharacters.find((c) => c.id === rel.targetNoteId);
                  const color = getRelationKindColor(rel.kind, rel.affinity);
                  const av = target
                    ? avatars.find((a) => target.avatarId && a.id === target.avatarId) ||
                      avatars.find((a) => a.linkedNoteId === target.id)
                    : undefined;
                  const thumb = target?.customAvatarUrl || target?.coverImage || av?.previewDataUrl;

                  return (
                    <div
                      key={rel.id}
                      className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/60 flex items-start gap-2.5"
                    >
                      <div
                        className="w-9 h-9 rounded-lg overflow-hidden border bg-[var(--cg-surface)] shrink-0 flex items-center justify-center"
                        style={{ borderColor: color }}
                      >
                        {thumb ? (
                          <img src={thumb} alt={target?.title || rel.targetName} className="w-full h-full object-cover" />
                        ) : av ? (
                          <AvatarSvg config={av.config} name={target?.title || rel.targetName} className="w-full h-full" />
                        ) : (
                          <User className="w-4 h-4 text-[var(--cg-ink-muted)]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-bold text-[var(--cg-ink)] truncate">
                            {target?.title || rel.targetName}
                          </span>
                          <span className="font-mono text-[10px] font-bold shrink-0" style={{ color }}>
                            {rel.affinity > 0 ? `+${rel.affinity}` : rel.affinity}
                          </span>
                        </div>
                        <div className="text-[10px] font-medium" style={{ color }}>
                          {rel.kind}
                        </div>
                        {rel.notes && (
                          <p className="mt-1 text-xs text-[var(--cg-ink-muted)] whitespace-pre-wrap">
                            {rel.notes}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {/* Roleplay / Interpretation Profile */}
        {hasRoleplaySection && (
          <>
            <GeometricSvgDivider />
            <section className="space-y-3">
              <h2 className="text-xs uppercase tracking-wider font-bold text-[var(--cg-accent)] flex items-center gap-1.5">
                <MessageCircle className="w-3.5 h-3.5" /> Perfil de Interpretação
              </h2>
              <div className="space-y-2.5 text-xs">
                {p.roleplayGreeting && (
                  <div className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/60">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--cg-ink-muted)] mb-1">
                      Saudação Inicial
                    </div>
                    <p className="text-[var(--cg-ink)] italic whitespace-pre-wrap">{p.roleplayGreeting}</p>
                  </div>
                )}
                {p.roleplayTone && (
                  <div className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/60">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--cg-ink-muted)] mb-1">
                      Tom & Maneirismos
                    </div>
                    <p className="text-[var(--cg-ink)] whitespace-pre-wrap">{p.roleplayTone}</p>
                  </div>
                )}
                {p.roleplayExamples && (
                  <div className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/60">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--cg-ink-muted)] mb-1">
                      Exemplos de Diálogo
                    </div>
                    <pre className="font-mono text-[11px] text-[var(--cg-ink)] whitespace-pre-wrap">
                      {p.roleplayExamples}
                    </pre>
                  </div>
                )}
                {p.roleplayGuidelines && (
                  <div className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/60">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--cg-ink-muted)] mb-1">
                      Diretrizes & Segredos
                    </div>
                    <p className="text-[var(--cg-ink)] whitespace-pre-wrap">{p.roleplayGuidelines}</p>
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        {/* Visual Links Gallery */}
        {hasVisuals && (
          <>
            <GeometricSvgDivider />
            <section className="space-y-2.5">
              <h2 className="text-xs uppercase tracking-wider font-bold text-[var(--cg-accent)] flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5" /> Galeria Visual
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(p.visualLinks || []).map((vis) => {
                  const avObj =
                    vis.source === 'avatar'
                      ? avatars.find((a) => a.id === vis.sourceId)
                      : undefined;
                  return (
                    <div
                      key={vis.id}
                      className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/60 overflow-hidden"
                    >
                      <div className="aspect-square bg-[var(--cg-surface)] flex items-center justify-center overflow-hidden">
                        {vis.imageUrl ? (
                          <img src={vis.imageUrl} alt={vis.label} className="w-full h-full object-cover" />
                        ) : avObj ? (
                          <AvatarSvg config={avObj.config} name={vis.label} className="w-full h-full" />
                        ) : (
                          <ImageIcon className="w-6 h-6 text-[var(--cg-ink-muted)] opacity-45" />
                        )}
                      </div>
                      <div className="px-2 py-1.5 text-[11px] font-medium text-[var(--cg-ink)] truncate">
                        {vis.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {/* Extra Character Topics */}
        {topics.length > 0 && (
          <>
            <GeometricSvgDivider />
            <section className="space-y-3">
              <h2 className="text-xs uppercase tracking-wider font-bold text-[var(--cg-accent)]">
                Tópicos Complementares
              </h2>
              {topics.map((topic) => (
                <div
                  key={topic.id}
                  className="p-3.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/60 space-y-2"
                >
                  <h3 className="text-xs font-bold text-[var(--cg-ink)]">{topic.title}</h3>
                  {topic.content && (
                    <p className="text-xs text-[var(--cg-ink-muted)] whitespace-pre-wrap leading-relaxed">
                      {topic.content}
                    </p>
                  )}
                  {topic.fields && topic.fields.length > 0 && (
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {topic.fields.map((f) => (
                        <div key={f.id} className="text-xs">
                          <dt className="text-[10px] uppercase text-[var(--cg-ink-muted)]">{f.label}</dt>
                          <dd className="text-[var(--cg-ink)] font-medium">{f.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              ))}
            </section>
          </>
        )}

        {/* Backlinks */}
        {backlinks.length > 0 && (
          <>
            <GeometricSvgDivider />
            <section className="space-y-2">
              <h2 className="text-xs uppercase tracking-wider font-bold text-[var(--cg-accent)] flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5" /> Menções Recebidas ({backlinks.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {backlinks.map((b) => (
                  <button
                    key={`${b.noteId}_${b.matchKind}`}
                    type="button"
                    onClick={() => onSelectNote?.(b.noteId)}
                    className="p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/60 hover:border-[var(--cg-accent)] text-left space-y-1"
                  >
                    <div className="text-xs font-semibold text-[var(--cg-ink)] truncate">
                      {b.noteTitle || 'Sem título'}
                    </div>
                    <p className="text-[11px] text-[var(--cg-ink-muted)] line-clamp-2">{b.snippet}</p>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
      </article>
    </div>
  );
}

export function BibleDossierView({
  entry,
  onExitDossier,
}: {
  entry: WorldBibleEntry;
  onExitDossier: () => void;
}) {
  const validFields = (entry.fields || []).filter((f) => f.label.trim() || f.value.trim());

  return (
    <div className="h-full overflow-y-auto px-5 pt-6 pb-24 bg-[var(--bg-app)] odira-scroll">
      <article className="max-w-3xl mx-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 md:p-9 shadow-[var(--surface-top-highlight)] odira-view-enter">
        <div className="flex items-center justify-between gap-3 mb-5 pb-3 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] font-semibold text-[var(--cg-accent-text)]">
              <BookOpen className="w-3.5 h-3.5" /> Enciclopédia · {getBibleCategorySchema(entry.category).shortLabel}
            </span>
            {entry.folder && (
              <span className="px-2 py-0.5 rounded-md text-[10px] bg-white/[0.05] border border-[var(--cg-border)] text-[var(--cg-ink-muted)]">
                {entry.folder}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              playUiSound('click');
              onExitDossier();
            }}
            className="inline-flex items-center gap-1.5 h-[32px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-primary)]/50 text-xs font-medium text-[var(--text-primary)] active:scale-[0.97] transition-all cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Voltar à Edição</span>
          </button>
        </div>

        {entry.coverImage && (
          <div className="mb-5 rounded-xl overflow-hidden border border-[var(--cg-border)]">
            <img src={entry.coverImage} alt={entry.title} className="w-full max-h-64 object-cover" />
          </div>
        )}

        <h1 className="text-2xl font-editorial font-bold text-[var(--text-primary)]">{entry.title}</h1>
        {entry.subtitle && (
          <p className="mt-1 text-xs uppercase tracking-wider font-medium text-[var(--cg-accent-text)]">
            {entry.subtitle}
          </p>
        )}
        {entry.summary && (
          <p className="mt-2 text-sm italic text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap">
            {entry.summary}
          </p>
        )}

        {entry.tags?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {entry.tags.map((t) => (
              <span
                key={t}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] border border-[var(--accent-primary)]/25"
              >
                <Tag className="w-2.5 h-2.5" /> {t}
              </span>
            ))}
          </div>
        )}

        {validFields.length > 0 && (
          <>
            <GeometricSvgDivider />
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {validFields.map((field) => (
                <div
                  key={field.id}
                  className="p-2.5 rounded-xl bg-[var(--cg-bg)]/60 border border-[var(--cg-border)]"
                >
                  <dt className="text-[10px] uppercase tracking-wider text-[var(--cg-ink-muted)]">
                    {field.label || 'Campo'}
                  </dt>
                  <dd className="mt-0.5 font-medium text-[var(--cg-ink)] whitespace-pre-wrap">
                    {field.value || '—'}
                  </dd>
                </div>
              ))}
            </dl>
          </>
        )}

        <GeometricSvgDivider />

        <div className="max-w-none text-[15px] leading-[1.8] text-[var(--text-primary)] whitespace-pre-wrap">
          {entry.lore || 'Sem conteúdo registrado nesta entrada.'}
        </div>
      </article>
    </div>
  );
}
