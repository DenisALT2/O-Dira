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
import type { AppSettings } from '../types/vault';
import {
  applyCustomElementOrder,
  reorderIdList,
  resolveElementMeta,
  type CustomElementOverride,
} from '../utils/customizationLogic';
import { mergeDefaultOrder, moveItemByStep } from '../utils/reorderLogic';
import { resolveFontStack } from '../data/settingsDefaults';

interface CustomizationContextValue {
  settings: AppSettings;
  showLegends: boolean;
  reorderMode: boolean;
  setReorderMode: (active: boolean) => void;
  toggleReorderMode: () => void;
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
  moveItemInGroup: (
    groupKey: string,
    defaultIds: string[],
    id: string,
    direction: 'prev' | 'next'
  ) => void;
  resetGroupOrder: (groupKey: string) => void;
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
  const reorderMode = false;
  const setReorderMode = useCallback((_on: boolean) => {}, []);
  const toggleReorderMode = useCallback(() => {}, []);

  // Sync typography, spacing scale, density, and glass blur variables on :root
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

    const density = settings.theme.density || 'equilibrado';
    root.dataset.cgDensity = density;
    const densityPad =
      density === 'compacto' ? '0.75rem' : density === 'arejado' ? '1.5rem' : '1.125rem';
    const densityGap =
      density === 'compacto' ? '0.5rem' : density === 'arejado' ? '1rem' : '0.75rem';
    root.style.setProperty('--odira-pad', densityPad);
    root.style.setProperty('--odira-gap', densityGap);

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
    settings.theme.density,
    settings.theme.glassBlurPx,
    settings.chrome.backdropBlurPx,
    settings.chrome.reducedTransparency,
  ]);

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
        const merged = mergeDefaultOrder(prev.elementOrder?.[groupKey], defaultIds);
        const nextOrder = reorderIdList(merged, srcId, targetId);
        return {
          ...prev,
          elementOrder: {
            ...(prev.elementOrder || {}),
            [groupKey]: nextOrder,
          },
        };
      });
    },
    [onUpdateSettings]
  );

  const moveItemInGroup = useCallback(
    (groupKey: string, defaultIds: string[], id: string, direction: 'prev' | 'next') => {
      onUpdateSettings((prev) => {
        const merged = mergeDefaultOrder(prev.elementOrder?.[groupKey], defaultIds);
        const nextOrder = moveItemByStep(merged, id, direction);
        return {
          ...prev,
          elementOrder: {
            ...(prev.elementOrder || {}),
            [groupKey]: nextOrder,
          },
        };
      });
    },
    [onUpdateSettings]
  );

  const resetGroupOrder = useCallback(
    (groupKey: string) => {
      onUpdateSettings((prev) => {
        const nextMap = { ...(prev.elementOrder || {}) };
        delete nextMap[groupKey];
        return {
          ...prev,
          elementOrder: nextMap,
        };
      });
    },
    [onUpdateSettings]
  );

  const value = useMemo<CustomizationContextValue>(
    () => ({
      settings,
      showLegends,
      reorderMode,
      setReorderMode,
      toggleReorderMode,
      getElementMeta,
      orderItems,
      reorderGroup,
      moveItemInGroup,
      resetGroupOrder,
    }),
    [
      settings,
      showLegends,
      reorderMode,
      toggleReorderMode,
      getElementMeta,
      orderItems,
      reorderGroup,
      moveItemInGroup,
      resetGroupOrder,
    ]
  );

  return (
    <CustomizationContext.Provider value={value}>
      {children}
    </CustomizationContext.Provider>
  );
}
