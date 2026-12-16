import { useEffect, useRef, useState } from 'react';

export const STORAGE_ERROR_EVENT = 'rps:storage-error';
let pendingStorageError: string | null = null;

function reportStorageError(message: string) {
  pendingStorageError = message;
  window.dispatchEvent(new CustomEvent<string>(STORAGE_ERROR_EVENT, { detail: message }));
}

export function consumeStorageError() {
  const message = pendingStorageError;
  pendingStorageError = null;
  return message;
}

interface PersistentOptions {
  enabled?: boolean;
  clearWhenDisabled?: boolean;
  label?: string;
}

interface WorkspaceSnapshot {
  products: unknown;
  orders: unknown;
  settings: unknown;
}

/**
 * Preflight and synchronously commit a demo restore, rolling every key back if
 * any write fails. React applies the in-memory snapshot in the same event turn.
 */
export function persistWorkspaceRestore(keys: { products: string; orders: string; settings: string }, snapshot: WorkspaceSnapshot) {
  const entries = [
    [keys.products, JSON.stringify(snapshot.products)],
    [keys.orders, JSON.stringify(snapshot.orders)],
    [keys.settings, JSON.stringify(snapshot.settings)],
  ] as const;
  if (entries.some(([, value]) => value.length > 4_500_000) || entries.reduce((sum, [, value]) => sum + value.length, 0) > 4_500_000) {
    throw new Error('This backup is too large for browser storage. Use hosted product images instead of embedded files.');
  }
  const previous = entries.map(([key]) => [key, window.localStorage.getItem(key)] as const);
  const stagingKey = 'rps-restore-staging-v2';
  const staging = JSON.stringify({ version: 2, ...snapshot });
  try {
    window.localStorage.setItem(stagingKey, staging);
    entries.forEach(([key, value]) => window.localStorage.setItem(key, value));
    window.localStorage.removeItem(stagingKey);
  } catch (error) {
    let rollbackFailed = false;
    previous.forEach(([key, value]) => {
      try {
        if (value === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, value);
      } catch { rollbackFailed = true; }
    });
    try { window.localStorage.removeItem(stagingKey); } catch { rollbackFailed = true; }
    if (rollbackFailed) throw new Error('Browser storage became unavailable during restore. Download the current backup before closing this tab, then clear site data and retry.');
    throw error instanceof Error && error.name === 'QuotaExceededError'
      ? new Error('There is not enough browser storage for this backup. Nothing was changed; replace embedded images with hosted URLs and retry.')
      : new Error('This browser blocked the restore. Nothing was changed.');
  }
}

export function usePersistentState<T>(
  key: string,
  initialValue: T,
  validate: (value: unknown) => T | null,
  options: PersistentOptions = {},
) {
  const { enabled = true, clearWhenDisabled = false, label = 'saved data' } = options;
  const [value, setValue] = useState<T>(() => {
    if (!enabled) return initialValue;
    try {
      const saved = window.localStorage.getItem(key);
      if (!saved) return initialValue;
      const parsed = validate(JSON.parse(saved));
      if (parsed === null) {
        reportStorageError(`Some ${label} could not be read safely and was reset. Download a backup before restoring older data.`);
        return initialValue;
      }
      return parsed;
    } catch {
      reportStorageError(`Some ${label} was damaged or unavailable and was reset for this session.`);
      return initialValue;
    }
  });
  const writeFailed = useRef(false);

  useEffect(() => {
    if (!enabled) {
      if (clearWhenDisabled) {
        try { window.localStorage.removeItem(key); } catch { /* Storage may be blocked by the browser. */ }
      }
      return;
    }
    try {
      const serialised = JSON.stringify(value);
      if (serialised.length > 4_500_000) throw new Error('Storage budget exceeded');
      window.localStorage.setItem(key, serialised);
      writeFailed.current = false;
    } catch {
      if (!writeFailed.current) {
        writeFailed.current = true;
        reportStorageError(`This browser could not save your ${label}. Your current screen still works, but download a backup and remove large product images before closing it.`);
      }
    }
  }, [enabled, clearWhenDisabled, key, label, value]);

  useEffect(() => {
    if (!enabled) return;
    const syncAcrossTabs = (event: StorageEvent) => {
      if (event.key !== key || event.newValue === null) return;
      try {
        const parsed = validate(JSON.parse(event.newValue));
        if (parsed !== null) setValue(parsed);
      } catch { /* Ignore malformed writes from another tab. */ }
    };
    window.addEventListener('storage', syncAcrossTabs);
    return () => window.removeEventListener('storage', syncAcrossTabs);
  }, [enabled, key, validate]);

  return [value, setValue] as const;
}
