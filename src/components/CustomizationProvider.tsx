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
  buildElementBoxShadow,
  reorderIdList,
  resolveElementMeta,
  type CustomElementOverride,
} from '../utils/customizationLogic';
import { resolveFontStack } from '../data/settingsDefaults';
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
  isEditMode: boolean;
  toggleEditMode: () => void;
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
  const [isEditMode, setIsEditMode] = useState(false);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);

  const [draftLabel, setDraftLabel] = useState('');
  const [draftIcon, setDraftIcon] = useState('sparkles');
  const [draftBg, setDraftBg] = useState('');
  const [draftText, setDraftText] = useState('');
  const [draftAccent, setDraftAccent] = useState('');
  const [draftBorderColor, setDraftBorderColor] = useState('');
  const [draftBorderWidth, setDraftBorderWidth] = useState('none');
  const [draftBorderStyle, setDraftBorderStyle] = useState<'solid' | 'dashed' | 'double'>('solid');
  const [draftBorderGlow, setDraftBorderGlow] = useState('');
  const [draftBorderRadius, setDraftBorderRadius] = useState('none');
  const [draftOpacity, setDraftOpacity] = useState(1);
  const [draftBackdropBlur, setDraftBackdropBlur] = useState('none');
  const [draftBoxShadow, setDraftBoxShadow] = useState<'none' | 'soft' | 'glow' | 'deep'>('none');
  const [draftPaddingScale, setDraftPaddingScale] = useState<'compact' | 'normal' | 'spacious'>('normal');
  const [draftHidden, setDraftHidden] = useState(false);

  const toggleEditMode = useCallback(() => {
    setIsEditMode((prev) => !prev);
  }, []);

  const openElementEditor = useCallback(
    (target: EditTarget) => {
      const existing = settings.customElements?.[target.id];
      setDraftLabel(existing?.label || '');
      setDraftIcon(existing?.icon || target.defaultIcon || 'sparkles');
      setDraftBg(existing?.bgColor || '');
      setDraftText(existing?.textColor || '');
      setDraftAccent(existing?.accentColor || '');
      setDraftBorderColor(existing?.borderColor || '');
      setDraftBorderWidth(existing?.borderWidth || 'none');
      setDraftBorderStyle(existing?.borderStyle || 'solid');
      setDraftBorderGlow(existing?.borderGlow || '');
      setDraftBorderRadius(existing?.borderRadius || 'none');
      setDraftOpacity(existing?.opacity ?? 1);
      setDraftBackdropBlur(existing?.backdropBlur || 'none');
      setDraftBoxShadow(existing?.boxShadow || 'none');
      setDraftPaddingScale(existing?.paddingScale || 'normal');
      setDraftHidden(Boolean(existing?.hidden));
      setEditTarget(target);
    },
    [settings.customElements]
  );

  // Sync typography, spacing scale, and glass blur variables on :root
  useEffect(() => {
    const root = document.documentElement;
    const headingStack = resolveFontStack(settings.theme.headingFont);
    if (headingStack) {
      root.style.setProperty('--cg-font-heading', headingStack);
      root.style.setProperty('--cg-font-display', headingStack);
    } else {
      root.style.removeProperty('--cg-font-heading');
      root.style.removeProperty('--cg-font-display');
    }

    const bodyStack = resolveFontStack(settings.theme.bodyFont);
    if (bodyStack) {
      root.style.setProperty('--cg-font-body', bodyStack);
    } else {
      root.style.removeProperty('--cg-font-body');
    }

    const spacingScale = settings.theme.spacingScale || 'normal';
    root.dataset.cgSpacing = spacingScale;
    const spacingMultiplier =
      spacingScale === 'compact' ? '0.85' : spacingScale === 'comfortable' ? '1.15' : '1';
    root.style.setProperty('--cg-spacing-scale', spacingMultiplier);

    const rawBlur =
      typeof settings.theme.glassBlurPx === 'number'
        ? settings.theme.glassBlurPx
        : Number(settings.chrome.backdropBlurPx ?? 8);
    const effectiveBlur = settings.chrome.reducedTransparency
      ? 0
      : Math.max(0, Math.min(24, rawBlur));
    root.style.setProperty('--cg-surface-blur', `${effectiveBlur}px`);
  }, [
    settings.theme.headingFont,
    settings.theme.bodyFont,
    settings.theme.spacingScale,
    settings.theme.glassBlurPx,
    settings.chrome.backdropBlurPx,
    settings.chrome.reducedTransparency,
  ]);

  // Apply borderStyle and borderGlow directly to DOM nodes with [data-custom-id]
  useEffect(() => {
    const customMap = settings.customElements || {};

    const syncCustomDomStyles = () => {
      const nodes = document.querySelectorAll<HTMLElement>('[data-custom-id]');
      nodes.forEach((el) => {
        const id = el.dataset.customId;
        if (!id) return;
        const override = customMap[id];
        if (!override) {
          if (el.dataset.cgDomStyled === '1') {
            el.style.removeProperty('border-style');
            el.style.removeProperty('box-shadow');
            el.style.removeProperty('border-color');
            el.style.removeProperty('border-width');
            delete el.dataset.cgDomStyled;
          }
          return;
        }

        let touched = false;
        if (override.borderStyle) {
          el.style.borderStyle = override.borderStyle;
          if (!override.borderWidth || override.borderWidth === 'none') {
            if (!el.style.borderWidth) {
              el.style.borderWidth = '1px';
            }
          }
          touched = true;
        } else if (el.dataset.cgDomStyled === '1') {
          el.style.removeProperty('border-style');
        }

        if (override.borderWidth && override.borderWidth !== 'none') {
          el.style.borderWidth = override.borderWidth;
          if (!override.borderStyle) {
            el.style.borderStyle = 'solid';
          }
          touched = true;
        }

        if (override.borderColor || override.accentColor) {
          el.style.borderColor = override.borderColor || override.accentColor || '';
          touched = true;
        }

        const shadow = buildElementBoxShadow(override.boxShadow, override.borderGlow);
        if (shadow) {
          el.style.boxShadow = shadow;
          touched = true;
        } else if (el.dataset.cgDomStyled === '1') {
          el.style.removeProperty('box-shadow');
        }

        if (touched) {
          el.dataset.cgDomStyled = '1';
        }
      });
    };

    syncCustomDomStyles();

    const observer = new MutationObserver(() => {
      syncCustomDomStyles();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [settings.customElements]);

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
    document.documentElement.dataset.cgAlt = (altPressed || isEditMode) ? 'on' : 'off';
    return () => {
      document.documentElement.dataset.cgAlt = 'off';
    };
  }, [altPressed, isEditMode]);

  // Capture-phase Alt+Click interception on any element bearing [data-custom-id]
  useEffect(() => {
    const onClickCapture = (e: MouseEvent) => {
      if (!e.altKey && !isEditMode) return;
      const rawTarget = e.target as HTMLElement | null;
      if (rawTarget?.closest?.('[data-customization-toggle="1"]') || rawTarget?.closest?.('[data-customization-modal="1"]')) {
        return;
      }
      const targetEl = rawTarget?.closest?.('[data-custom-id]') as HTMLElement | null;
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
  }, [openElementEditor, isEditMode]);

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
      if (draftBorderColor.trim()) override.borderColor = draftBorderColor.trim();
      if (draftBorderWidth !== 'none') override.borderWidth = draftBorderWidth;
      if (draftBorderStyle !== 'solid' || draftBorderWidth !== 'none') {
        override.borderStyle = draftBorderStyle;
      }
      if (draftBorderGlow.trim()) override.borderGlow = draftBorderGlow.trim();
      if (draftBorderRadius !== 'none') override.borderRadius = draftBorderRadius;
      if (draftOpacity < 0.99) override.opacity = Number(draftOpacity.toFixed(2));
      if (draftBackdropBlur !== 'none') override.backdropBlur = draftBackdropBlur;
      if (draftBoxShadow !== 'none') override.boxShadow = draftBoxShadow;
      if (draftPaddingScale !== 'normal') override.paddingScale = draftPaddingScale;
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
      isEditMode,
      toggleEditMode,
      showLegends,
      getElementMeta,
      orderItems,
      reorderGroup,
      openElementEditor,
    }),
    [settings, altPressed, isEditMode, toggleEditMode, showLegends, getElementMeta, orderItems, reorderGroup, openElementEditor]
  );

  return (
    <CustomizationContext.Provider value={value}>
      {children}

      {(altPressed || isEditMode) && !editTarget && (
        <div
          data-customization-modal="1"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] px-3.5 py-1.5 rounded-xl bg-[var(--cg-surface)] border-2 border-[var(--cg-accent)] shadow-2xl text-xs text-[var(--cg-ink)] flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4 text-[var(--cg-accent-text)] animate-pulse" />
          <span>Modo Personalização Total: clique em qualquer elemento destacado para editar tudo</span>
          {isEditMode && (
            <button
              type="button"
              onClick={toggleEditMode}
              className="ml-2 px-2 py-0.5 rounded text-[10px] bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] hover:bg-[var(--cg-border)] text-[var(--cg-ink)]"
            >
              Concluir
            </button>
          )}
        </div>
      )}

      {editTarget && (
        <div
          data-customization-modal="1"
          className="fixed inset-0 z-[130] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditTarget(null)}
        >
          <div
            role="dialog"
            aria-label={`Personalizar ${editTarget.defaultLabel}`}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] max-h-[88vh] overflow-y-auto rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] shadow-2xl p-4 space-y-3.5"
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

            {/* Label & Icon */}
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

            {/* Colors */}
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
                    value={draftBorderColor || draftAccent || '#3B82F6'}
                    onChange={(e) => {
                      setDraftBorderColor(e.target.value);
                      setDraftAccent(e.target.value);
                    }}
                    className="w-7 h-7 rounded border border-[var(--cg-border)] bg-transparent cursor-pointer"
                  />
                  {(draftBorderColor || draftAccent) && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftBorderColor('');
                        setDraftAccent('');
                      }}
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

            {/* Transparency / Opacity */}
            <div className="space-y-1 pt-1 border-t border-[var(--cg-border)]">
              <div className="flex justify-between text-[10px] text-[var(--cg-ink-muted)]">
                <span>Transparência / Opacidade</span>
                <span className="font-mono">{Math.round(draftOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={Math.round(draftOpacity * 100)}
                onChange={(e) => setDraftOpacity(Number(e.target.value) / 100)}
                className="w-full accent-[var(--cg-accent)]"
              />
            </div>

            {/* Border Radius & Width */}
            <div className="grid grid-cols-2 gap-2 text-[10px] pt-1 border-t border-[var(--cg-border)]">
              <div>
                <span className="block text-[var(--cg-ink-muted)] mb-1">Curvatura (Raio)</span>
                <select
                  value={draftBorderRadius}
                  onChange={(e) => setDraftBorderRadius(e.target.value)}
                  className="w-full px-2 py-1 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] text-[10px]"
                >
                  <option value="none">Padrão</option>
                  <option value="0px">Quadrado (0px)</option>
                  <option value="6px">Discreto (6px)</option>
                  <option value="12px">Médio (12px)</option>
                  <option value="16px">Arredondado (16px)</option>
                  <option value="9999px">Pílula (9999px)</option>
                </select>
              </div>
              <div>
                <span className="block text-[var(--cg-ink-muted)] mb-1">Espessura Borda</span>
                <select
                  value={draftBorderWidth}
                  onChange={(e) => setDraftBorderWidth(e.target.value)}
                  className="w-full px-2 py-1 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] text-[10px]"
                >
                  <option value="none">Padrão</option>
                  <option value="1px">Fina (1px)</option>
                  <option value="2px">Média (2px)</option>
                  <option value="3px">Forte (3px)</option>
                </select>
              </div>
            </div>

            {/* Border Style & Border Glow */}
            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <div>
                <span className="block text-[var(--cg-ink-muted)] mb-1">Estilo da Borda</span>
                <select
                  aria-label="Estilo da borda do elemento"
                  value={draftBorderStyle}
                  onChange={(e) =>
                    setDraftBorderStyle(e.target.value as 'solid' | 'dashed' | 'double')
                  }
                  className="w-full px-2 py-1 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] text-[10px]"
                >
                  <option value="solid">Sólida (solid)</option>
                  <option value="dashed">Tracejada (dashed)</option>
                  <option value="double">Dupla (double)</option>
                </select>
              </div>
              <div>
                <span className="block text-[var(--cg-ink-muted)] mb-1">Brilho na Borda (Glow)</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    aria-label="Cor de brilho externo na borda"
                    value={draftBorderGlow || '#3B82F6'}
                    onChange={(e) => setDraftBorderGlow(e.target.value)}
                    className="w-7 h-7 rounded border border-[var(--cg-border)] bg-transparent cursor-pointer shrink-0"
                  />
                  <span className="text-[10px] font-mono text-[var(--cg-ink-muted)] truncate flex-1">
                    {draftBorderGlow || 'Sem brilho'}
                  </span>
                  {draftBorderGlow && (
                    <button
                      type="button"
                      onClick={() => setDraftBorderGlow('')}
                      title="Remover brilho da borda"
                      aria-label="Remover brilho da borda"
                      className="text-xs px-1 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Backdrop Blur (Vidro) & Shadow */}
            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <div>
                <span className="block text-[var(--cg-ink-muted)] mb-1">Efeito Vidro (Blur)</span>
                <select
                  value={draftBackdropBlur}
                  onChange={(e) => setDraftBackdropBlur(e.target.value)}
                  className="w-full px-2 py-1 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] text-[10px]"
                >
                  <option value="none">Nenhum</option>
                  <option value="4px">Sutil (4px)</option>
                  <option value="8px">Médio (8px)</option>
                  <option value="16px">Intenso (16px)</option>
                </select>
              </div>
              <div>
                <span className="block text-[var(--cg-ink-muted)] mb-1">Sombra / Efeito</span>
                <select
                  value={draftBoxShadow}
                  onChange={(e) =>
                    setDraftBoxShadow(e.target.value as 'none' | 'soft' | 'glow' | 'deep')
                  }
                  className="w-full px-2 py-1 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] text-[10px]"
                >
                  <option value="none">Padrão</option>
                  <option value="soft">Sombra Suave</option>
                  <option value="glow">Brilho Neon</option>
                  <option value="deep">Sombra Profunda</option>
                </select>
              </div>
            </div>

            {/* Padding Scale */}
            <div className="space-y-1 text-[10px]">
              <span className="block text-[var(--cg-ink-muted)]">Espaçamento / Padding</span>
              <div className="grid grid-cols-3 gap-1">
                {(['compact', 'normal', 'spacious'] as const).map((pScale) => (
                  <button
                    key={pScale}
                    type="button"
                    onClick={() => setDraftPaddingScale(pScale)}
                    className={`py-1 rounded-md border text-[10px] ${
                      draftPaddingScale === pScale
                        ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-semibold'
                        : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                    }`}
                  >
                    {pScale === 'compact' ? 'Compacto' : pScale === 'normal' ? 'Normal' : 'Amplo'}
                  </button>
                ))}
              </div>
            </div>

            {/* Visibility Toggle */}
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

            {/* Footer Buttons */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--cg-border)]">
              <button
                type="button"
                onClick={handleResetTarget}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-[#FCA5A5] hover:text-white hover:bg-[#EF4444]/15 border border-transparent hover:border-[#EF4444]/40 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Resetar estilo deste elemento</span>
              </button>
              <button
                type="button"
                onClick={handleSaveTarget}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)] shrink-0"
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

export function CustomizationModeToggle({ variant = 'header' }: { variant?: 'header' | 'sidebar' }) {
  const ctx = useCustomization();
  if (!ctx) return null;
  const isSidebar = variant === 'sidebar';
  return (
    <button
      type="button"
      data-customization-toggle="1"
      onClick={ctx.toggleEditMode}
      aria-pressed={ctx.isEditMode}
      title={
        ctx.isEditMode
          ? 'Sair do Modo Edição Visual (clique em qualquer elemento para editar)'
          : 'Editar elementos da interface (ou segure Alt + Clique)'
      }
      aria-label={
        ctx.isEditMode
          ? 'Desativar modo edição de interface'
          : 'Ativar modo edição de interface (Alt + Clique)'
      }
      className={
        isSidebar
          ? `p-2 rounded-md border transition-colors ${
              ctx.isEditMode
                ? 'bg-[var(--cg-accent)] text-white border-[var(--cg-accent)]'
                : 'text-[#9CA3AF] hover:text-white hover:bg-white/[0.04] border-transparent'
            }`
          : `p-1.5 rounded-lg border transition-colors ${
              ctx.isEditMode
                ? 'border-[var(--cg-accent)] bg-[var(--cg-accent)] text-white'
                : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)]'
            }`
      }
    >
      <Sparkles className={isSidebar ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
    </button>
  );
}
