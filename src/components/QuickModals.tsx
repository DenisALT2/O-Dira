import { useEffect, useState, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import { buildAllTemplates, type NoteTemplate } from '../data/templates';
import {
  ART_MODULES,
  nextDefaultSpaceName,
  resolveAutoSpaceIcon,
} from '../data/workspaceFormats';
import type { ArtModuleId, CustomTemplate, EntityType, Universe } from '../types/vault';
import { DynamicIcon } from './IconRegistry';
import { AccessibleTooltip } from './ui';

interface NewNoteModalProps {
  open: boolean;
  initialType?: EntityType;
  customTemplates?: CustomTemplate[];
  onClose: () => void;
  onCreate: (template: NoteTemplate, title: string) => void;
}

export function NewNoteModal({
  open,
  initialType,
  customTemplates,
  onClose,
  onCreate,
}: NewNoteModalProps) {
  const allTemplates = buildAllTemplates(customTemplates);
  const defaultTemplate =
    allTemplates.find((t) => t.type === initialType) || allTemplates[1] || allTemplates[0];
  const [selectedId, setSelectedId] = useState<string>(defaultTemplate.id);
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setSelectedId(defaultTemplate.id);
    setError('');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, defaultTemplate.id, onClose]);

  if (!open) return null;

  const selected = allTemplates.find((t) => t.id === selectedId) || allTemplates[0];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Informe um título para criar a nota.');
      return;
    }
    setError('');
    onCreate(selected, title.trim());
    setTitle('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/40 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-label="Criar nova nota"
        className="w-full max-w-lg bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#2A313D] rounded-xl shadow-2xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Nova nota
          </h2>
          <AccessibleTooltip content="Fechar" shortcut="Esc" side="left">
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar janela"
              className="p-1.5 text-[#525B6B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="new-note-title"
            className="block text-xs font-medium text-[#374151] dark:text-[#CBD5E1]"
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
            placeholder="Título"
            className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746] text-[#111827] dark:text-[#F1F5F9] focus:border-[#1D4ED8] dark:focus:border-[#60A5FA] focus:outline-none"
          />
          {error && <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5]">{error}</p>}
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-[#374151] dark:text-[#CBD5E1]">
            Modelo
          </span>
          <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
            {allTemplates.map((tpl) => {
              const active = tpl.id === selected.id;
              return (
                <AccessibleTooltip key={tpl.id} content={tpl.description} side="top">
                  <button
                    type="button"
                    onClick={() => setSelectedId(tpl.id)}
                    className={`px-3 py-2 text-left rounded-lg border transition-colors ${
                      active
                        ? 'border-[#1D4ED8] bg-[#EFF6FF] dark:border-[#60A5FA] dark:bg-[#1E293B]'
                        : 'border-[#E2E5EA] dark:border-[#2A313D] hover:bg-[#F6F7F8] dark:hover:bg-[#1C222B]'
                    }`}
                  >
                    <div className="text-sm font-medium text-[#111827] dark:text-[#F1F5F9]">
                      {tpl.label}
                    </div>
                  </button>
                </AccessibleTooltip>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E5EA] dark:border-[#2A313D]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] rounded-lg whitespace-nowrap"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg whitespace-nowrap transition-colors"
          >
            Criar nota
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
      className="fixed inset-0 z-50 flex items-start justify-center pt-[16vh] px-4 bg-black/40 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-label="Captura rápida"
        className="w-full max-w-md bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#2A313D] rounded-xl shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Captura rápida
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar captura rápida"
            className="p-1 text-[#525B6B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white rounded"
          >
            <X className="w-4 h-4" />
          </button>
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
          placeholder="Registre uma cena, nome, regra de mundo ou diálogo súbito... Use [[Nota]] se quiser vincular."
          className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746] text-[#111827] dark:text-[#F1F5F9] focus:border-[#1D4ED8] dark:focus:border-[#60A5FA] focus:outline-none resize-none"
        />
        {error && <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5]">{error}</p>}

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#F1F3F5] dark:bg-[#0E1116] rounded-lg">
            <button
              type="button"
              onClick={() => setTarget('inbox')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                target === 'inbox'
                  ? 'bg-white dark:bg-[#1E242E] text-[#111827] dark:text-white shadow-xs'
                  : 'text-[#525B6B] dark:text-[#94A3B8]'
              }`}
            >
              Caixa de entrada
            </button>
            <button
              type="button"
              onClick={() => setTarget('journal')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                target === 'journal'
                  ? 'bg-white dark:bg-[#1E242E] text-[#111827] dark:text-white shadow-xs'
                  : 'text-[#525B6B] dark:text-[#94A3B8]'
              }`}
            >
              Diário de hoje
            </button>
          </div>

          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg whitespace-nowrap"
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
      setError('Selecione pelo menos um módulo das artes.');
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
      className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/55"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-label="Novo espaço"
        className="w-full max-w-xl bg-[#161B22] border border-[#2A313D] rounded-2xl shadow-2xl p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] flex items-center justify-center">
              <DynamicIcon name={autoIcon} className="w-4 h-4" />
            </div>
            <h2 className="text-base font-semibold text-[#F1F5F9]">Novo espaço</h2>
          </div>
          <AccessibleTooltip content="Fechar" shortcut="Esc" side="left">
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="p-1 text-[#94A3B8] hover:text-white rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[#CBD5E1]">
            Módulos
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {ART_MODULES.map((mod) => {
              const Icon = mod.icon;
              const active = selectedModules.includes(mod.id);
              return (
                <AccessibleTooltip
                  key={mod.id}
                  title={mod.label}
                  content={`${mod.subtitle} — ${mod.description}`}
                  side="top"
                >
                  <button
                    type="button"
                    onClick={() => toggleModule(mod.id)}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition-colors ${
                      active
                        ? 'bg-[#1C222D] text-[#F1F5F9] border-[var(--cg-accent)]'
                        : 'bg-[#0E1116] text-[#94A3B8] border-[#242A35] hover:text-white'
                    }`}
                  >
                    <Icon
                      className="w-4 h-4 shrink-0"
                      style={active ? { color: mod.accentColor } : undefined}
                    />
                    <span className="text-xs font-medium truncate flex-1">{mod.label}</span>
                    {active && <Check className="w-3.5 h-3.5 text-[var(--cg-accent-text)] shrink-0" />}
                  </button>
                </AccessibleTooltip>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="univ-name" className="block text-xs font-medium text-[#CBD5E1]">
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
            aria-label="Nome"
            className="w-full px-3 py-2 text-sm rounded-lg bg-[#0E1116] border border-[#2F3746] text-[#F1F5F9] focus:outline-none focus:border-[var(--cg-accent)]"
          />
          {error && <p className="text-xs text-[#FCA5A5]">{error}</p>}
        </div>

        <input
          id="univ-tag"
          type="text"
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          placeholder="Descrição ou foco criativo (opcional)"
          aria-label="Descrição"
          className="w-full px-3 py-2 text-xs rounded-lg bg-[#0E1116] border border-[#2F3746] text-[#F1F5F9] focus:outline-none focus:border-[var(--cg-accent)]"
        />

        <div className="flex justify-end gap-2 pt-2 border-t border-[#2A313D]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[#1E242E] rounded-lg"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium text-white bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] rounded-lg"
          >
            Criar espaço
          </button>
        </div>
      </form>
    </div>
  );
}
