import { useEffect, useState } from 'react';

const LAST_SYNC_STORAGE_KEY = 'vayunetra_last_sync_utc';

export function recordSuccessfulApiSync(timestampUtc?: string): void {
  try {
    const val = timestampUtc || new Date().toISOString();
    window.localStorage.setItem(LAST_SYNC_STORAGE_KEY, val);
    window.dispatchEvent(new CustomEvent('vayunetra:sync', { detail: val }));
  } catch {
    // Ignore storage quota errors
  }
}

export function getLastSuccessfulApiSync(): string | null {
  try {
    return window.localStorage.getItem(LAST_SYNC_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [lastSyncUtc, setLastSyncUtc] = useState<string | null>(getLastSuccessfulApiSync);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleSync = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail) setLastSyncUtc(detail);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('vayunetra:sync', handleSync);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('vayunetra:sync', handleSync);
    };
  }, []);

  return { isOnline, lastSyncUtc };
}
