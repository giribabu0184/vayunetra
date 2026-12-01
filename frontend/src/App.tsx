import { useState } from 'react';
import { AppLayout, type PageId } from './layouts/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { LiveAirQualityPage } from './pages/LiveAirQualityPage';
import { ModelInsightsPage } from './pages/ModelInsightsPage';
import { PneCarePage } from './pages/PneCarePage';
import { PredictionPage } from './pages/PredictionPage';
import { SensorValidationPage } from './pages/SensorValidationPage';
import { SettingsPage } from './pages/SettingsPage';
import { SmartRoutesPage } from './pages/SmartRoutesPage';
import type { LocationConfig, RequestedMode } from './types/api';

const DEFAULT_LOCATION: LocationConfig = {
  name: 'Gudlavalleru Centre, Andhra Pradesh, India',
  latitude: 16.35,
  longitude: 81.05,
};

export function App() {
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [location, setLocation] = useState<LocationConfig>(DEFAULT_LOCATION);
  const [mode, setMode] = useState<RequestedMode>('auto');
  const [refreshKey, setRefreshKey] = useState<number>(0);

  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  return (
    <AppLayout
      activePage={activePage}
      onNavigate={setActivePage}
      location={location}
      dataMode={mode}
      onChangeMode={setMode}
      onRefresh={triggerRefresh}
    >
      {activePage === 'dashboard' && (
        <DashboardPage location={location} mode={mode} refreshKey={refreshKey} />
      )}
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
        />
      )}
    </AppLayout>
  );
}

export default App;
