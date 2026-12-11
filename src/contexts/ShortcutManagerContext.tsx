import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

export type ShortcutScope = 'global' | 'left' | 'right' | 'pip' | 'modal';

export interface ScopedShortcutDefinition {
  id: string;
  key: string; // e.g. 'k', 'e', 'Escape', 'b'
  mod?: boolean; // Ctrl on Win/Linux, Cmd on macOS
  shift?: boolean;
  alt?: boolean;
  scope: ShortcutScope;
  description?: string;
  handler: (event: KeyboardEvent) => void;
}

export interface ShortcutMatchInput {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  isEditableTarget: boolean;
  activeScope: ShortcutScope;
  modalLocked: boolean;
}

/**
 * Pure deterministic matcher used by both ShortcutManagerProvider and Vitest tests.
 * - Blocks single-key and Alt shortcuts when focus is inside an editable element.
 * - Locks non-modal shortcuts when a modal or Command Palette (Ctrl+K) is open.
 */
export function shouldTriggerShortcut(
  def: Pick<ScopedShortcutDefinition, 'key' | 'mod' | 'shift' | 'alt' | 'scope'>,
  input: ShortcutMatchInput
): boolean {
  if (def.key.toLowerCase() !== input.key.toLowerCase()) return false;
  const hasMod = input.ctrlKey || input.metaKey;
  if (Boolean(def.mod) !== hasMod) return false;
  if (Boolean(def.shift) !== input.shiftKey) return false;
  if (Boolean(def.alt) !== input.altKey) return false;

  // When a modal or Ctrl+K is open, only 'modal' shortcuts (or Escape) may fire
  if (input.modalLocked && def.scope !== 'modal') {
    return false;
  }

  // Block single-key and Alt shortcuts when typing in input/textarea/select/contentEditable
  if (input.isEditableTarget && !def.mod && def.key.toLowerCase() !== 'escape') {
    return false;
  }

  if (def.scope === 'global') return true;
  return def.scope === input.activeScope;
}

export function isEditableEventTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"], [contenteditable=""]'));
}

interface ShortcutManagerContextValue {
  activeScope: ShortcutScope;
  setActiveScope: (scope: ShortcutScope) => void;
  modalLocked: boolean;
  setModalLocked: (locked: boolean) => void;
  uiEditMode: boolean;
  toggleUiEditMode: () => void;
  registerShortcut: (def: ScopedShortcutDefinition) => () => void;
}

const ShortcutManagerContext = createContext<ShortcutManagerContextValue | null>(null);

export function ShortcutManagerProvider({ children }: { children: ReactNode }) {
  const [activeScope, setActiveScope] = useState<ShortcutScope>('left');
  const [modalLocked, setModalLocked] = useState(false);
  const [uiEditMode, setUiEditMode] = useState(false);
  const registryRef = useRef<Map<string, ScopedShortcutDefinition>>(new Map());

  const toggleUiEditMode = useCallback(() => {
    setUiEditMode((prev) => !prev);
  }, []);

  const registerShortcut = useCallback((def: ScopedShortcutDefinition) => {
    registryRef.current.set(def.id, def);
    return () => {
      registryRef.current.delete(def.id);
    };
  }, []);

  // Register Mod+Shift+E ("Editar UI") as Firefox-safe alternative to Alt+Click
  useEffect(() => {
    return registerShortcut({
      id: 'odira:toggle-ui-edit-mode',
      key: 'e',
      mod: true,
      shift: true,
      scope: 'global',
      description: 'Alternar modo Editar UI',
      handler: (ev) => {
        ev.preventDefault();
        toggleUiEditMode();
      },
    });
  }, [registerShortcut, toggleUiEditMode]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const editable = isEditableEventTarget(event.target);
      const input: ShortcutMatchInput = {
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
        isEditableTarget: editable,
        activeScope,
        modalLocked,
      };
      for (const def of registryRef.current.values()) {
        if (shouldTriggerShortcut(def, input)) {
          def.handler(event);
          break;
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeScope, modalLocked]);

  const value = useMemo<ShortcutManagerContextValue>(
    () => ({
      activeScope,
      setActiveScope,
      modalLocked,
      setModalLocked,
      uiEditMode,
      toggleUiEditMode,
      registerShortcut,
    }),
    [activeScope, modalLocked, uiEditMode, toggleUiEditMode, registerShortcut]
  );

  return (
    <ShortcutManagerContext.Provider value={value}>
      {children}
    </ShortcutManagerContext.Provider>
  );
}

export function useShortcutManager(): ShortcutManagerContextValue {
  const ctx = useContext(ShortcutManagerContext);
  if (!ctx) {
    return {
      activeScope: 'left',
      setActiveScope: () => undefined,
      modalLocked: false,
      setModalLocked: () => undefined,
      uiEditMode: false,
      toggleUiEditMode: () => undefined,
      registerShortcut: () => () => undefined,
    };
  }
  return ctx;
}
