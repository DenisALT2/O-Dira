import { BookOpen, Edit3, Sparkles, Tag, User } from 'lucide-react';
import type { VaultNote, WorldBibleEntry } from '../../types/vault';
import { playUiSound } from '../../services/uiSoundService';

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
  onExitDossier,
}: {
  character: VaultNote;
  avatarUrl?: string;
  onExitDossier: () => void;
}) {
  const p = character.characterProfile || {};
  const rawMetaRows: Array<[string, string | undefined]> = [
    ['Nome Completo', p.fullName],
    ['Alcunhas', p.aliases],
    ['Idade', p.age],
    ['Espécie / Origem', [p.species, p.origin].filter(Boolean).join(' · ') || undefined],
    ['Ocupação', p.occupation],
    ['Arquétipo', p.archetype],
    ['Status', p.status],
  ];
  const metaRows = rawMetaRows.filter((pair): pair is [string, string] => Boolean(pair[1]));

  return (
    <div className="h-full overflow-y-auto px-6 py-6 bg-[var(--cg-bg)]">
      <article className="max-w-3xl mx-auto rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/95 p-6 md:p-8 shadow-xl">
        <div className="flex items-center justify-between gap-3 mb-4">
          <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] font-semibold text-[var(--cg-accent)]">
            <BookOpen className="w-3.5 h-3.5" /> Dossiê Oficial
          </span>
          <button
            type="button"
            onClick={() => {
              playUiSound('click');
              onExitDossier();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cg-border)] bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-[var(--cg-ink)]"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Voltar à Edição</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-5 items-start">
          <div className="w-28 h-28 rounded-2xl border border-[var(--cg-border)] bg-white/[0.04] overflow-hidden shrink-0 flex items-center justify-center">
            {avatarUrl || character.coverImage ? (
              <img
                src={avatarUrl || character.coverImage}
                alt={character.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-10 h-10 text-[var(--cg-ink-muted)]" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-serif font-bold text-[var(--cg-ink)]">
              {character.title}
            </h1>
            {character.summary && (
              <p className="mt-1.5 text-sm text-[var(--cg-ink-muted)] leading-relaxed">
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

        <GeometricSvgDivider />

        {metaRows.length > 0 && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {metaRows.map(([k, v]) => (
              <div key={k} className="p-2.5 rounded-xl bg-[var(--cg-bg)]/60 border border-[var(--cg-border)]">
                <dt className="text-[10px] uppercase tracking-wider text-[var(--cg-ink-muted)]">{k}</dt>
                <dd className="mt-0.5 font-medium text-[var(--cg-ink)]">{v}</dd>
              </div>
            ))}
          </dl>
        )}

        {(p.appearance || p.personality || p.desire || p.fear) && (
          <>
            <GeometricSvgDivider />
            <div className="space-y-4 text-sm leading-relaxed text-[var(--cg-ink)]">
              {p.appearance && (
                <section>
                  <h2 className="text-xs uppercase tracking-wider font-bold text-[var(--cg-accent)] mb-1">
                    Aparência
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
              {(p.desire || p.fear) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {p.desire && (
                    <div className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/50">
                      <div className="text-[10px] uppercase tracking-wider text-emerald-400 font-bold">
                        Desejo Central
                      </div>
                      <p className="mt-1 text-xs">{p.desire}</p>
                    </div>
                  )}
                  {p.fear && (
                    <div className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/50">
                      <div className="text-[10px] uppercase tracking-wider text-rose-400 font-bold">
                        Maior Medo
                      </div>
                      <p className="mt-1 text-xs">{p.fear}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {p.abilities && p.abilities.length > 0 && (
          <>
            <GeometricSvgDivider />
            <section>
              <h2 className="text-xs uppercase tracking-wider font-bold text-[var(--cg-accent)] mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Habilidades & Poderes
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {p.abilities.map((ab) => (
                  <div
                    key={ab.id}
                    className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--cg-ink)]">{ab.name}</span>
                      <span className="text-[10px] text-[var(--cg-accent)]">{ab.level}</span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--cg-ink-muted)]">{ab.description}</p>
                  </div>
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
  return (
    <div className="h-full overflow-y-auto px-6 py-6 bg-[var(--cg-bg)]">
      <article className="max-w-3xl mx-auto rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/95 p-6 md:p-8 shadow-xl">
        <div className="flex items-center justify-between gap-3 mb-4">
          <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] font-semibold text-[var(--cg-accent)]">
            <BookOpen className="w-3.5 h-3.5" /> Enciclopédia · {entry.category}
          </span>
          <button
            type="button"
            onClick={() => {
              playUiSound('click');
              onExitDossier();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cg-border)] bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-[var(--cg-ink)]"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Voltar à Edição</span>
          </button>
        </div>

        <h1 className="text-2xl font-serif font-bold text-[var(--cg-ink)]">{entry.title}</h1>
        {entry.summary && (
          <p className="mt-2 text-sm italic text-[var(--cg-ink-muted)]">{entry.summary}</p>
        )}

        {entry.tags?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {entry.tags.map((t) => (
              <span
                key={t}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-[var(--cg-accent)]/15 text-[var(--cg-accent)]"
              >
                <Tag className="w-2.5 h-2.5" /> {t}
              </span>
            ))}
          </div>
        )}

        <GeometricSvgDivider />

        <div className="prose prose-invert max-w-none text-sm leading-relaxed text-[var(--cg-ink)] whitespace-pre-wrap">
          {entry.lore || 'Sem conteúdo registrado nesta entrada.'}
        </div>
      </article>
    </div>
  );
}
