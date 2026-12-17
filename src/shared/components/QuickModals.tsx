import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import {
  ART_MODULES,
  getModuleAccentCss,
  nextDefaultSpaceName,
  resolveAutoSpaceIcon,
} from '../../core/registry/workspaceFormats';
import type { ArtModuleId, Universe } from '../../core/types/vault';
import { DynamicIcon } from '../../core/registry/IconRegistry';
import { AccessibleTooltip } from '../ui';

interface NewNoteModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (title: string) => void;
}

export function NewNoteModal({
  open,
  onClose,
  onCreate,
}: NewNoteModalProps) {
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Informe um título para criar o documento.');
      return;
    }
    setError('');
    onCreate(title.trim());
    setTitle('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/50 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-label="Criar novo documento"
        className="w-full max-w-md odira-surface-elevated odira-popover-enter border border-[var(--border-subtle)] rounded-2xl shadow-2xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            Novo documento
          </h2>
          <AccessibleTooltip content="Fechar janela" shortcut="Esc" side="left">
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar janela"
              className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="new-note-title"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            Título
          </label>
          <input
            id="new-note-title"
            type="text"
            autoFocus
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError('');
            }}
            placeholder="Título do documento"
            className="w-full px-3 py-2 text-sm rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          {error && <p className="text-xs text-rose-500 dark:text-rose-400">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] rounded-lg whitespace-nowrap transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium text-[var(--accent-contrast)] bg-[var(--accent-primary)] hover:bg-[var(--cg-accent-hover)] rounded-lg whitespace-nowrap transition-colors cursor-pointer"
          >
            Criar documento
          </button>
        </div>
      </form>
    </div>
  );
}

interface QuickCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onCaptureInbox: (text: string) => void;
  onCaptureJournal: (text: string) => void;
}

export function QuickCaptureModal({
  open,
  onClose,
  onCaptureInbox,
  onCaptureJournal,
}: QuickCaptureModalProps) {
  const [text, setText] = useState('');
  const [target, setTarget] = useState<'inbox' | 'journal'>('inbox');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) {
      setError('Digite uma ideia ou anotação antes de salvar.');
      return;
    }
    if (target === 'inbox') {
      onCaptureInbox(text.trim());
    } else {
      onCaptureJournal(text.trim());
    }
    setText('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[16vh] px-4 bg-black/50 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-label="Captura rápida"
        className="w-full max-w-md odira-surface-elevated odira-popover-enter border border-[var(--border-subtle)] rounded-2xl shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            Captura rápida
          </h2>
          <AccessibleTooltip content="Fechar captura rápida" shortcut="Esc" side="left">
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar captura rápida"
              className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
        </div>

        <textarea
          autoFocus
          rows={4}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (error) setError('');
          }}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              (e.currentTarget.form as HTMLFormElement | null)?.requestSubmit();
            }
          }}
          aria-label="Texto da captura rápida"
          placeholder="Registre uma cena, nome, regra de mundo ou diálogo súbito... Use [[Nota]] se quiser vincular."
          className="w-full px-3 py-2 text-sm rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none resize-none"
        />
        {error && <p className="text-xs text-rose-500 dark:text-rose-400">{error}</p>}

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] rounded-lg">
            <AccessibleTooltip content="Salvar anotação na caixa de entrada do espaço" side="top">
              <button
                type="button"
                onClick={() => setTarget('inbox')}
                aria-pressed={target === 'inbox'}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                  target === 'inbox'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Caixa de entrada
              </button>
            </AccessibleTooltip>
            <AccessibleTooltip content="Adicionar anotação ao diário de hoje" side="top">
              <button
                type="button"
                onClick={() => setTarget('journal')}
                aria-pressed={target === 'journal'}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                  target === 'journal'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Diário de hoje
              </button>
            </AccessibleTooltip>
          </div>

          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium text-[var(--accent-contrast)] bg-[var(--accent-primary)] hover:bg-[var(--cg-accent-hover)] rounded-lg whitespace-nowrap transition-colors cursor-pointer"
          >
            Salvar
          </button>
        </div>
      </form>
    </div>
  );
}

interface NewUniverseModalProps {
  open: boolean;
  existingUniverses: Universe[];
  defaultModule?: ArtModuleId;
  onClose: () => void;
  onCreate: (data: {
    modules: ArtModuleId[];
    name: string;
    tagline?: string;
  }) => void;
}

export function NewUniverseModal({
  open,
  existingUniverses,
  defaultModule = 'visual',
  onClose,
  onCreate,
}: NewUniverseModalProps) {
  const [selectedModules, setSelectedModules] = useState<ArtModuleId[]>([defaultModule]);
  const [name, setName] = useState(() => nextDefaultSpaceName(existingUniverses));
  const [tagline, setTagline] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setSelectedModules([defaultModule]);
    setName(nextDefaultSpaceName(existingUniverses));
    setTagline('');
    setError('');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, defaultModule, existingUniverses, onClose]);

  if (!open) return null;

  const autoIcon = resolveAutoSpaceIcon(selectedModules);

  const toggleModule = (modId: ArtModuleId) => {
    setSelectedModules((prev) => {
      if (prev.includes(modId)) {
        return prev.length > 1 ? prev.filter((m) => m !== modId) : prev;
      }
      return [...prev, modId];
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || nextDefaultSpaceName(existingUniverses);
    if (selectedModules.length === 0) {
      setError('Selecione pelo menos um módulo.');
      return;
    }
    onCreate({
      modules: selectedModules,
      name: cleanName,
      tagline: tagline.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/55 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-label="Criar novo espaço"
        className="w-full max-w-xl odira-surface-elevated odira-popover-enter border border-[var(--border-subtle)] rounded-2xl shadow-2xl p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] flex items-center justify-center">
              <DynamicIcon name={autoIcon} className="w-4 h-4" />
            </div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Novo espaço</h2>
          </div>
          <AccessibleTooltip content="Fechar janela" shortcut="Esc" side="left">
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar janela"
              className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[var(--text-secondary)]">
            Módulos
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {ART_MODULES.map((mod) => {
              const Icon = mod.icon;
              const active = selectedModules.includes(mod.id);
              const modColor = getModuleAccentCss(mod.id);
              const isBaseWhite = mod.id === 'base';
              return (
                <AccessibleTooltip
                  key={mod.id}
                  title={mod.label}
                  content={`${mod.subtitle} — ${mod.description}`}
                  side="top"
                >
                  <button
                    type="button"
                    aria-pressed={active}
                    data-mod={mod.id}
                    data-selected={active ? 'true' : 'false'}
                    style={{ ['--mod-color' as string]: modColor } as CSSProperties}
                    onClick={() => toggleModule(mod.id)}
                    className={`odira-mod-card flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-surface-elevated)]/60 text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon
                      className="w-4 h-4 shrink-0 odira-mod-icon relative z-10"
                      strokeWidth={1.7}
                      style={{ color: modColor, opacity: active ? 1 : 0.85 }}
                    />
                    <span className="text-xs font-medium truncate flex-1 relative z-10">{mod.label}</span>
                    <span
                      aria-hidden="true"
                      style={
                        active
                          ? {
                              backgroundColor: modColor,
                              borderColor: modColor,
                              color: isBaseWhite ? 'var(--cg-bg)' : '#FFFFFF',
                            }
                          : undefined
                      }
                      className={`relative z-10 w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all ${
                        active
                          ? 'shadow-xs'
                          : 'border-[var(--text-secondary)]/45 bg-[var(--bg-surface)]/80 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" strokeWidth={2.75} />
                    </span>
                  </button>
                </AccessibleTooltip>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="univ-name" className="block text-xs font-medium text-[var(--text-secondary)]">
            Nome do espaço
          </label>
          <input
            id="univ-name"
            type="text"
            autoFocus
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            placeholder={nextDefaultSpaceName(existingUniverses)}
            aria-label="Nome do espaço"
            className="w-full px-3 py-2 text-sm rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
          {error && <p className="text-xs text-rose-500 dark:text-rose-400">{error}</p>}
        </div>

        <input
          id="univ-tag"
          type="text"
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          placeholder="Descrição ou foco criativo (opcional)"
          aria-label="Descrição do espaço"
          className="w-full px-3 py-2 text-xs rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--accent-primary)]"
        />

        <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] rounded-lg transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium text-[var(--accent-contrast)] bg-[var(--accent-primary)] hover:bg-[var(--cg-accent-hover)] rounded-lg transition-colors cursor-pointer"
          >
            Criar espaço
          </button>
        </div>
      </form>
    </div>
  );
}
