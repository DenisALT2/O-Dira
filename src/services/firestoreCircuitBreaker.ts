/**
 * Session-scoped Circuit Breaker for Firestore quota errors.
 * When Firestore returns `resource-exhausted` or `quota-exceeded`, further
 * Firestore writes are halted for the current session (no retry loops) while
 * Google Drive + IndexedDB persistence continues uninterrupted.
 */

export const FIRESTORE_QUOTA_TRIPPED_EVENT = 'odira:firestore-quota-tripped';
export const FIRESTORE_QUOTA_WARNING =
  'Cota do Firestore atingida nesta sessão. Gravações no Firestore foram pausadas; seus dados continuam salvos no Google Drive e IndexedDB.';

export interface FirestoreCircuitState {
  open: boolean;
  trippedAt: string | null;
  reason: string | null;
}

type CircuitListener = (state: FirestoreCircuitState) => void;

let circuitState: FirestoreCircuitState = {
  open: false,
  trippedAt: null,
  reason: null,
};

const listeners = new Set<CircuitListener>();

export function isFirestoreQuotaError(error: unknown): boolean {
  if (!error) return false;
  const record = typeof error === 'object' ? (error as { code?: unknown; message?: unknown; name?: unknown }) : null;
  const code = typeof record?.code === 'string' ? record.code.toLowerCase() : '';
  const message =
    typeof error === 'string'
      ? error.toLowerCase()
      : typeof record?.message === 'string'
        ? record.message.toLowerCase()
        : String(error).toLowerCase();

  if (
    code === 'resource-exhausted' ||
    code === 'quota-exceeded' ||
    code.includes('resource-exhausted') ||
    code.includes('quota-exceeded')
  ) {
    return true;
  }

  return (
    message.includes('resource-exhausted') ||
    message.includes('resource_exhausted') ||
    message.includes('quota-exceeded') ||
    message.includes('quota exceeded') ||
    message.includes('free daily write units') ||
    message.includes('free daily read units')
  );
}

export function isFirestoreCircuitOpen(): boolean {
  return circuitState.open;
}

export function getFirestoreCircuitState(): FirestoreCircuitState {
  return { ...circuitState };
}

export function subscribeFirestoreCircuit(listener: CircuitListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function tripFirestoreCircuit(error: unknown): void {
  if (circuitState.open) return;

  const reason =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'resource-exhausted';

  circuitState = {
    open: true,
    trippedAt: new Date().toISOString(),
    reason,
  };

  for (const listener of listeners) {
    try {
      listener({ ...circuitState });
    } catch {
      // Ignore subscriber failure
    }
  }

  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent(FIRESTORE_QUOTA_TRIPPED_EVENT, {
          detail: {
            message: FIRESTORE_QUOTA_WARNING,
            state: { ...circuitState },
          },
        })
      );
    } catch {
      // Ignore restricted window environments
    }
  }
}

/**
 * Executes a Firestore write only if the circuit breaker is closed.
 * If a quota error occurs, trips the circuit breaker and resolves cleanly
 * to `null` so callers never enter retry loops.
 */
export async function guardFirestoreWrite<T>(
  operation: () => Promise<T>,
  onNonQuotaError?: (error: unknown) => void
): Promise<T | null> {
  if (circuitState.open) {
    return null;
  }
  try {
    return await operation();
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      tripFirestoreCircuit(error);
      return null;
    }
    if (onNonQuotaError) {
      onNonQuotaError(error);
      return null;
    }
    throw error;
  }
}

/**
 * Resets circuit breaker state (intended for unit tests).
 */
export function resetFirestoreCircuitForTests(): void {
  circuitState = {
    open: false,
    trippedAt: null,
    reason: null,
  };
}
