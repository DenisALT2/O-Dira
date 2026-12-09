import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Eye, EyeOff, RotateCcw, Sparkles, X } from 'lucide-react';
import type { AppSettings } from '../types/vault';
import {
  applyCustomElementOrder,
  reorderIdList,
  resolveElementMeta,
  type CustomElementOverride,
} from '../utils/customizationLogic';
import { IconPickerButton } from './IconRegistry';

interface EditTarget {
  id: string;
  defaultLabel: string;
  defaultIcon: string;
  x: number;
  y: number;
}

interface CustomizationContextValue {
  settings: AppSettings;
  altPressed: boolean;
  showLegends: boolean;
  getElementMeta: (
    id: string,
    defaults: { label: string; icon?: string; description?: string }
  ) => {
    label: string;
    icon?: string;
    ariaTitle: string;
    hidden: boolean;
    style: CSSProperties;
    override?: CustomElementOverride;
  };
  orderItems: <T>(groupKey: string, items: T[], getId: (item: T) => string) => T[];
  reorderGroup: (groupKey: string, defaultIds: string[], srcId: string, targetId: string) => void;
  openElementEditor: (target: EditTarget) => void;
}

const CustomizationContext = createContext<CustomizationContextValue | null>(null);

export function useCustomization(): CustomizationContextValue | null {
  return useContext(CustomizationContext);
}

export function CustomizationProvider({
  settings,
  onUpdateSettings,
  children,
}: {
  settings: AppSettings;
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
  children: ReactNode;
}) {
  const [altPressed, setAltPressed] = useState(false);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);

  const [draftLabel, setDraftLabel] = useState('');
  const [draftIcon, setDraftIcon] = useState('sparkles');
  const [draftBg, setDraftBg] = useState('');
  const [draftText, setDraftText] = useState('');
  const [draftAccent, setDraftAccent] = useState('');
  const [draftHidden, setDraftHidden] = useState(false);

  const openElementEditor = useCallback(
    (target: EditTarget) => {
      const existing = settings.customElements?.[target.id];
      setDraftLabel(existing?.label || '');
      setDraftIcon(existing?.icon || target.defaultIcon || 'sparkles');
      setDraftBg(existing?.bgColor || '');
      setDraftText(existing?.textColor || '');
      setDraftAccent(existing?.accentColor || '');
      setDraftHidden(Boolean(existing?.hidden));
      setEditTarget(target);
    },
    [settings.customElements]
  );

  // Track Alt key globally so users see dashed outlines on customizable elements
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setAltPressed(true);
      if (e.key === 'Escape') setEditTarget(null);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setAltPressed(false);
    };
    const onBlur = () => setAltPressed(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.cgAlt = altPressed ? 'on' : 'off';
    return () => {
      document.documentElement.dataset.cgAlt = 'off';
    };
  }, [altPressed]);

  // Capture-phase Alt+Click interception on any element bearing [data-custom-id]
  useEffect(() => {
    const onClickCapture = (e: MouseEvent) => {
      if (!e.altKey) return;
      const targetEl = (e.target as HTMLElement | null)?.closest?.('[data-custom-id]') as HTMLElement | null;
      if (!targetEl) return;
      const id = targetEl.dataset.customId;
      if (!id) return;
      e.preventDefault();
      e.stopPropagation();
      const defaultLabel =
        targetEl.dataset.customLabel ||
        targetEl.getAttribute('aria-label') ||
        targetEl.getAttribute('title') ||
        id;
      const defaultIcon = targetEl.dataset.customIcon || 'sparkles';
      openElementEditor({
        id,
        defaultLabel,
        defaultIcon,
        x: e.clientX,
        y: e.clientY,
      });
    };

    document.addEventListener('click', onClickCapture, true);
    return () => document.removeEventListener('click', onClickCapture, true);
  }, [openElementEditor]);

  const showLegends = settings.chrome.showElementLegends !== false;

  const getElementMeta = useCallback(
    (id: string, defaults: { label: string; icon?: string; description?: string }) =>
      resolveElementMeta(id, defaults, settings.customElements),
    [settings.customElements]
  );

  const orderItems = useCallback(
    <T,>(groupKey: string, items: T[], getId: (item: T) => string) =>
      applyCustomElementOrder(items, getId, settings.elementOrder?.[groupKey]),
    [settings.elementOrder]
  );

  const reorderGroup = useCallback(
    (groupKey: string, defaultIds: string[], srcId: string, targetId: string) => {
      onUpdateSettings((prev) => {
        const currentOrder = prev.elementOrder?.[groupKey]?.length
          ? prev.elementOrder[groupKey]
          : defaultIds;
        // Ensure all current defaultIds exist in the list before reordering
        const merged = [
          ...currentOrder.filter((id) => defaultIds.includes(id)),
          ...defaultIds.filter((id) => !currentOrder.includes(id)),
        ];
        const next = reorderIdList(merged, srcId, targetId);
        return {
          ...prev,
          elementOrder: {
            ...(prev.elementOrder || {}),
            [groupKey]: next,
          },
        };
      });
    },
    [onUpdateSettings]
  );

  const handleSaveTarget = () => {
    if (!editTarget) return;
    onUpdateSettings((prev) => {
      const nextMap = { ...(prev.customElements || {}) };
      const override: CustomElementOverride = {};
      if (draftLabel.trim() && draftLabel.trim() !== editTarget.defaultLabel) {
        override.label = draftLabel.trim();
      }
      if (draftIcon && draftIcon !== editTarget.defaultIcon) {
        override.icon = draftIcon;
      }
      if (draftBg.trim()) override.bgColor = draftBg.trim();
      if (draftText.trim()) override.textColor = draftText.trim();
      if (draftAccent.trim()) override.accentColor = draftAccent.trim();
      if (draftHidden) override.hidden = true;

      if (Object.keys(override).length === 0) {
        delete nextMap[editTarget.id];
      } else {
        nextMap[editTarget.id] = override;
      }
      return { ...prev, customElements: nextMap };
    });
    setEditTarget(null);
  };

  const handleResetTarget = () => {
    if (!editTarget) return;
    onUpdateSettings((prev) => {
      const nextMap = { ...(prev.customElements || {}) };
      delete nextMap[editTarget.id];
      return { ...prev, customElements: nextMap };
    });
    setEditTarget(null);
  };

  const value = useMemo<CustomizationContextValue>(
    () => ({
      settings,
      altPressed,
      showLegends,
      getElementMeta,
      orderItems,
      reorderGroup,
      openElementEditor,
    }),
    [settings, altPressed, showLegends, getElementMeta, orderItems, reorderGroup, openElementEditor]
  );

  // Position editor modal cleanly inside viewport
  const modalLeft = editTarget ? Math.min(Math.max(12, editTarget.x - 160), window.innerWidth - 340) : 0;
  const modalTop = editTarget ? Math.min(Math.max(12, editTarget.y + 12), window.innerHeight - 360) : 0;

  return (
    <CustomizationContext.Provider value={value}>
      {children}

      {altPressed && !editTarget && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] px-3 py-1.5 rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-accent)] shadow-2xl text-xs text-[var(--cg-ink)] flex items-center gap-2 pointer-events-none">
          <Sparkles className="w-3.5 h-3.5 text-[var(--cg-accent-text)]" />
          <span>Modo Edição (Alt): clique em qualquer item destacado para personalizar ou arraste para reordenar</span>
        </div>
      )}

      {editTarget && (
        <div
          className="fixed inset-0 z-[130] bg-black/35"
          onClick={() => setEditTarget(null)}
        >
          <div
            role="dialog"
            aria-label={`Personalizar ${editTarget.defaultLabel}`}
            onClick={(e) => e.stopPropagation()}
            style={{ left: modalLeft, top: modalTop }}
            className="fixed w-[320px] rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] shadow-2xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--cg-border)]">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-[var(--cg-accent-text)] shrink-0" />
                <span className="text-xs font-semibold text-[var(--cg-ink)] truncate">
                  Personalizar: {editTarget.defaultLabel}
                </span>
              </div>
              <button
                type="button"
                aria-label="Fechar editor"
                onClick={() => setEditTarget(null)}
                className="p-1 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <div>
                <span className="block text-[10px] text-[var(--cg-ink-muted)] mb-1">Ícone</span>
                <IconPickerButton
                  value={draftIcon}
                  label={editTarget.defaultLabel}
                  onChange={setDraftIcon}
                />
              </div>
              <div className="flex-1 min-w-0">
                <label className="block text-[10px] text-[var(--cg-ink-muted)] mb-1">
                  Nome exibido
                </label>
                <input
                  type="text"
                  value={draftLabel}
                  onChange={(e) => setDraftLabel(e.target.value)}
                  placeholder={editTarget.defaultLabel}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <span className="block text-[10px] text-[var(--cg-ink-muted)]">Fundo</span>
                <div className="flex items-center gap-1">
                  <input
                    type="color"
                    aria-label="Cor de fundo do elemento"
                    value={draftBg || '#161B22'}
                    onChange={(e) => setDraftBg(e.target.value)}
                    className="w-7 h-7 rounded border border-[var(--cg-border)] bg-transparent cursor-pointer"
                  />
                  {draftBg && (
                    <button
                      type="button"
                      onClick={() => setDraftBg('')}
                      title="Limpar fundo"
                      aria-label="Limpar fundo"
                      className="text-[10px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
              <div className="space-y-1">
                <span className="block text-[10px] text-[var(--cg-ink-muted)]">Texto</span>
                <div className="flex items-center gap-1">
                  <input
                    type="color"
                    aria-label="Cor do texto do elemento"
                    value={draftText || '#EDF2F7'}
                    onChange={(e) => setDraftText(e.target.value)}
                    className="w-7 h-7 rounded border border-[var(--cg-border)] bg-transparent cursor-pointer"
                  />
                  {draftText && (
                    <button
                      type="button"
                      onClick={() => setDraftText('')}
                      title="Limpar cor do texto"
                      aria-label="Limpar cor do texto"
                      className="text-[10px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
              <div className="space-y-1">
                <span className="block text-[10px] text-[var(--cg-ink-muted)]">Borda</span>
                <div className="flex items-center gap-1">
                  <input
                    type="color"
                    aria-label="Cor da borda do elemento"
                    value={draftAccent || '#3B82F6'}
                    onChange={(e) => setDraftAccent(e.target.value)}
                    className="w-7 h-7 rounded border border-[var(--cg-border)] bg-transparent cursor-pointer"
                  />
                  {draftAccent && (
                    <button
                      type="button"
                      onClick={() => setDraftAccent('')}
                      title="Limpar borda"
                      aria-label="Limpar borda"
                      className="text-[10px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDraftHidden((v) => !v)}
              className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg border text-xs ${
                draftHidden
                  ? 'border-[#EF4444]/60 bg-[#EF4444]/10 text-[#FCA5A5]'
                  : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)]'
              }`}
            >
              <span>{draftHidden ? 'Elemento oculto' : 'Elemento visível'}</span>
              {draftHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--cg-border)]">
              <button
                type="button"
                onClick={handleResetTarget}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.04]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Padrão</span>
              </button>
              <button
                type="button"
                onClick={handleSaveTarget}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)]"
              >
                Aplicar
              </button>
            </div>
          </div>
        </div>
      )}
    </CustomizationContext.Provider>
  );
}
