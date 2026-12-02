import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MapPin, Radio } from 'lucide-react';
import { DataModeBanner } from '../components/DataModeBanner';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useAsyncData } from '../hooks/useAsyncData';
import { vayunetraApi } from '../services/apiClient';
import type { LocationConfig, RequestedMode } from '../types/api';
import { formatHourShort, formatUtcToLocal } from '../utils/formatters';

interface LiveAirQualityPageProps {
  location: LocationConfig;
  mode: RequestedMode;
  refreshKey: number;
}

export function LiveAirQualityPage({ location, mode, refreshKey }: LiveAirQualityPageProps) {
  const {
    data: current,
    loading: l1,
    error: e1,
    reload: r1,
  } = useAsyncData(
    () => vayunetraApi.getCurrentAirQuality(location, mode),
    [location.latitude, location.longitude, location.name, mode, refreshKey],
  );

  const {
    data: history,
    loading: l2,
  } = useAsyncData(
    () => vayunetraApi.getAirQualityHistory(location, mode, 72),
    [location.latitude, location.longitude, location.name, mode, refreshKey],
  );

  if (l1 && !current) return <LoadingState label="Querying regional stations and meteorology..." />;
  if (e1 && !current) return <ErrorState message={e1} onRetry={r1} />;
  if (!current) return null;

  const historyRows = (history?.points ?? []).map((p) => ({
    time: formatHourShort(p.timestamp),
    pm25: p.pm25,
    pm10: p.pm10,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-white">Live Air Quality & Station Coverage</h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1">
          Transparent distinction between verified nearby monitors, meteorological feeds, and demonstration data.
        </p>
      </div>

      <DataModeBanner
        mode={current.data_mode}
        notice={current.monitoring_gap_notice}
        apiErrors={current.api_errors}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Station Map */}
        <div className="glass-card rounded-2xl p-4 lg:col-span-2 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-teal-600 shrink-0" />
              <span>Monitoring Station Map (Radius: {current.search_radius_km.toFixed(0)} km)</span>
            </h3>
            <span className="text-xs text-slate-500">
              {current.nearest_stations.length} verified station(s)
            </span>
          </div>
          <div className="h-[280px] sm:h-[380px] w-full overflow-hidden rounded-xl border border-slate-200">
            <MapContainer
              center={[current.latitude, current.longitude]}
              zoom={10}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <CircleMarker
                center={[current.latitude, current.longitude]}
                radius={9}
                pathOptions={{ color: '#0F2E24', fillColor: '#14B8A6', fillOpacity: 0.9 }}
              >
                <Popup>
                  <strong>Target: {current.location_name}</strong>
                  <br />
                  {current.latitude.toFixed(4)}, {current.longitude.toFixed(4)}
                </Popup>
              </CircleMarker>

              {current.nearest_stations.map((st) => (
                <CircleMarker
                  key={st.station_id}
                  center={[st.latitude, st.longitude]}
                  radius={7}
                  pathOptions={{ color: '#1D4ED8', fillColor: '#3B82F6', fillOpacity: 0.85 }}
                >
                  <Popup>
                    <strong>{st.name}</strong>
                    <br />
                    Distance: {st.distance_km} km
                    <br />
                    PM2.5: {st.pm25 ?? 'N/A'} µg/m³
                  </Popup>
                </CircleMarker>
              ))}
            </MapContainer>
          </div>
        </div>

        {/* CPCB Sub-Index Breakdown */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Radio className="w-4 h-4 text-teal-600" />
            CPCB Indian AQI Breakdown
          </h3>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="text-xs text-slate-500">
              {current.aqi.is_partial_estimate ? 'Estimated / Partial AQI' : 'Overall AQI'}
            </div>
            <div className="text-3xl font-bold text-slate-900 mt-1">
              {current.aqi.estimated_aqi ?? 'N/A'}
            </div>
            <div className="text-xs font-semibold text-teal-700 mt-1">
              Category: {current.aqi.category}
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="font-semibold text-slate-700">Available Pollutant Sub-Indices:</div>
            {Object.keys(current.aqi.sub_indices).length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(current.aqi.sub_indices).map(([pol, idx]) => (
                  <div key={pol} className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5 flex justify-between">
                    <span className="uppercase font-medium text-slate-600">{pol}</span>
                    <span className="font-bold text-slate-900">{idx}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-500">No pollutant sub-indices computed.</p>
            )}
            <div className="text-slate-500 pt-1">
              <strong>Missing pollutants:</strong>{' '}
              {current.aqi.missing_pollutants.join(', ') || 'None'}
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {current.aqi.methodology_note}
            </p>
          </div>
        </div>
      </div>

      {/* Station Table */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 min-w-0">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">
          Discovered Monitoring Stations
        </h3>
        {current.nearest_stations.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4">Station</th>
                  <th className="py-2 pr-4">Source</th>
                  <th className="py-2 pr-4">Distance (km)</th>
                  <th className="py-2 pr-4">PM2.5 (µg/m³)</th>
                  <th className="py-2 pr-4">PM10 (µg/m³)</th>
                  <th className="py-2">Last Observed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {current.nearest_stations.map((st) => (
                  <tr key={st.station_id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-800">{st.name}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{st.source}</td>
                    <td className="py-2.5 pr-4">{st.distance_km.toFixed(1)} km</td>
                    <td className="py-2.5 pr-4 font-semibold">{st.pm25 ?? '—'}</td>
                    <td className="py-2.5 pr-4">{st.pm10 ?? '—'}</td>
                    <td className="py-2.5 text-slate-500">{formatUtcToLocal(st.last_observed_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-slate-600">
            No live monitoring stations were returned for this search radius. Configure{' '}
            <code className="bg-slate-100 px-1.5 py-0.5 rounded">OPENAQ_API_KEY</code> in{' '}
            <code className="bg-slate-100 px-1.5 py-0.5 rounded">backend/.env</code> to enable live OpenAQ station lookups.
          </p>
        )}
      </div>

      {/* Historical Chart */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 min-w-0">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">
          72-Hour Pollutant History ({l2 ? 'Loading...' : history?.data_mode ?? current.data_mode})
        </h3>
        <div className="h-[240px] sm:h-[280px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={historyRows}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="time" tick={{ fontSize: 11 }} minTickGap={24} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="pm25" name="PM2.5" stroke="#0D9488" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="pm10" name="PM10" stroke="#2563EB" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
