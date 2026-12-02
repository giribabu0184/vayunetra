import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { InstallAppBanner } from './components/InstallAppBanner';
import { LoadingState } from './components/StateViews';
import { useNetworkStatus } from './hooks/useNetworkStatus';
import { usePwaInstall } from './hooks/usePwaInstall';
import { AppLayout, type PageId } from './layouts/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import type { DataMode, LocationConfig, RequestedMode } from './types/api';

const LiveAirQualityPage = lazy(() =>
  import('./pages/LiveAirQualityPage').then((m) => ({ default: m.LiveAirQualityPage })),
);
const PredictionPage = lazy(() =>
  import('./pages/PredictionPage').then((m) => ({ default: m.PredictionPage })),
);
const PneCarePage = lazy(() =>
  import('./pages/PneCarePage').then((m) => ({ default: m.PneCarePage })),
);
const SmartRoutesPage = lazy(() =>
  import('./pages/SmartRoutesPage').then((m) => ({ default: m.SmartRoutesPage })),
);
const SensorValidationPage = lazy(() =>
  import('./pages/SensorValidationPage').then((m) => ({ default: m.SensorValidationPage })),
);
const ModelInsightsPage = lazy(() =>
  import('./pages/ModelInsightsPage').then((m) => ({ default: m.ModelInsightsPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);

const VALID_PAGES: PageId[] = [
  'dashboard',
  'live-aq',
  'prediction',
  'pnecare',
  'routes',
  'sensors',
  'models',
  'settings',
];

function getInitialPage(): PageId {
  if (typeof window === 'undefined') return 'dashboard';
  const hash = window.location.hash.replace('#', '') as PageId;
  return VALID_PAGES.includes(hash) ? hash : 'dashboard';
}

const DEFAULT_LOCATION: LocationConfig = {
  name: 'Gudlavalleru Centre, Andhra Pradesh, India',
  latitude: 16.35,
  longitude: 81.05,
};

function getInitialRefreshMinutes(): number {
  try {
    const raw = window.localStorage.getItem('vayunetra_auto_refresh_min');
    const parsed = Number(raw);
    return parsed === 5 || parsed === 15 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function App() {
  const [activePage, setActivePage] = useState<PageId>(getInitialPage);
  const [location, setLocation] = useState<LocationConfig>(DEFAULT_LOCATION);
  const [mode, setMode] = useState<RequestedMode>('auto');
  const [effectiveDataMode, setEffectiveDataMode] = useState<DataMode | undefined>(undefined);
  const [refreshKey, setRefreshKey] = useState<number>(0);
  const [autoRefreshMinutes, setAutoRefreshMinutes] = useState<number>(getInitialRefreshMinutes);
  const [applySwUpdate, setApplySwUpdate] = useState<(() => void) | null>(null);
  const applyUpdateRef = useRef<(() => void) | null>(null);

  const { isOnline, lastSyncUtc } = useNetworkStatus();
  const pwaInstall = usePwaInstall();

  const handleChangeAutoRefresh = useCallback((minutes: number) => {
    setAutoRefreshMinutes(minutes);
    try {
      window.localStorage.setItem('vayunetra_auto_refresh_min', String(minutes));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  useEffect(() => {
    if (autoRefreshMinutes <= 0 || !isOnline) return;
    const id = window.setInterval(() => {
      setRefreshKey((k) => k + 1);
    }, autoRefreshMinutes * 60 * 1000);
    return () => window.clearInterval(id);
  }, [autoRefreshMinutes, isOnline]);

  const navigate = useCallback((page: PageId) => {
    setActivePage((prev) => {
      if (prev === page) return prev;
      if (typeof window !== 'undefined') {
        window.history.pushState({ page }, '', `#${page}`);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return page;
    });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.location.hash) {
      window.history.replaceState({ page: activePage }, '', `#${activePage}`);
    }
    const handlePopState = () => {
      const next = getInitialPage();
      setActivePage(next);
    };
    const handleSwUpdate = (e: Event) => {
      const fn = (e as CustomEvent<() => void>).detail;
      if (typeof fn === 'function') {
        applyUpdateRef.current = fn;
        setApplySwUpdate(() => fn);
      }
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('vayunetra:sw-update', handleSwUpdate);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('vayunetra:sw-update', handleSwUpdate);
    };
  }, [activePage]);

  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  return (
    <AppLayout
      activePage={activePage}
      onNavigate={navigate}
      location={location}
      dataMode={mode}
      effectiveDataMode={effectiveDataMode}
      onChangeMode={setMode}
      onRefresh={triggerRefresh}
      isOnline={isOnline}
      lastSyncUtc={lastSyncUtc}
      canInstall={pwaInstall.canInstall}
      isStandalone={pwaInstall.isStandalone}
      onInstall={pwaInstall.promptInstall}
      swUpdateAvailable={Boolean(applySwUpdate)}
      onApplySwUpdate={() => applyUpdateRef.current?.()}
    >
      <InstallAppBanner
        canInstall={pwaInstall.canInstall}
        isStandalone={pwaInstall.isStandalone}
        isIosSafari={pwaInstall.isIosSafari}
        onInstall={pwaInstall.promptInstall}
      />

      {activePage === 'dashboard' && (
        <DashboardPage
          location={location}
          mode={mode}
          refreshKey={refreshKey}
          onNavigate={navigate}
          onDataModeObserved={setEffectiveDataMode}
        />
      )}

      <Suspense fallback={<LoadingState label="Loading module..." />}>
        {activePage === 'live-aq' && (
          <LiveAirQualityPage location={location} mode={mode} refreshKey={refreshKey} />
        )}
        {activePage === 'prediction' && (
          <PredictionPage location={location} mode={mode} refreshKey={refreshKey} />
        )}
        {activePage === 'pnecare' && (
          <PneCarePage location={location} mode={mode} refreshKey={refreshKey} />
        )}
        {activePage === 'routes' && <SmartRoutesPage location={location} />}
        {activePage === 'sensors' && (
          <SensorValidationPage location={location} refreshKey={refreshKey} />
        )}
        {activePage === 'models' && (
          <ModelInsightsPage refreshKey={refreshKey} onRetrained={triggerRefresh} />
        )}
        {activePage === 'settings' && (
          <SettingsPage
            location={location}
            onChangeLocation={setLocation}
            mode={mode}
            onChangeMode={setMode}
            refreshKey={refreshKey}
            autoRefreshMinutes={autoRefreshMinutes}
            onChangeAutoRefreshMinutes={handleChangeAutoRefresh}
            onRefreshNow={triggerRefresh}
            pwaInstall={pwaInstall}
            isOnline={isOnline}
            lastSyncUtc={lastSyncUtc}
          />
        )}
      </Suspense>
    </AppLayout>
  );
}

export default App;
