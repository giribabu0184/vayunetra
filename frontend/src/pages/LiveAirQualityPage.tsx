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
import { MapPin, Radio, Wind } from 'lucide-react';
import { DataModeBanner } from '../components/DataModeBanner';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useAsyncData } from '../hooks/useAsyncData';
import { vayunetraApi } from '../services/apiClient';
import type { LocationConfig, RequestedMode } from '../types/api';
import { formatHourShort, formatUtcToLocal, getAqiBadgeStyle, describeAqiInPlainLanguage } from '../utils/formatters';

interface LiveAirQualityPageProps {
  location: LocationConfig;
  mode: RequestedMode;
  refreshKey: number;
}

const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  borderRadius: '12px',
  border: '1px solid #E2E8F0',
  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
  fontSize: '12px',
  color: '#0F172A',
};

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

  const { data: history, loading: l2 } = useAsyncData(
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

  const plainAqi = describeAqiInPlainLanguage({
    aqi: current.aqi,
    weather: current.weather,
    locationName: current.location_name,
    nearestStationKm: current.nearest_stations[0]?.distance_km ?? null,
    isDirectLocalStation: current.is_direct_local_station,
    isForecast: false,
  });

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E] flex items-center justify-center shrink-0 mt-0.5">
          <Wind className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight">
            Live Air Quality & Station Coverage
          </h2>
          <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
            Transparent distinction between verified nearby monitors, meteorological feeds, and demonstration data.
          </p>
        </div>
      </div>

      <DataModeBanner
        mode={current.data_mode}
        notice={current.monitoring_gap_notice}
        apiErrors={current.api_errors}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Station Map */}
        <div className="surface-card rounded-2xl p-4 sm:p-5 lg:col-span-2 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#0F766E] shrink-0" />
              <span>
                Monitoring Station Map (Radius:{' '}
                <span className="font-mono tabular-nums">{current.search_radius_km.toFixed(0)}</span> km)
              </span>
            </h3>
            <span className="text-xs text-[#64748B] tabular-nums">
              {current.nearest_stations.length} verified station(s)
            </span>
          </div>
          <div className="h-[280px] sm:h-[380px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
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
                pathOptions={{ color: '#0F2E24', fillColor: '#0F766E', fillOpacity: 0.9 }}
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
                  pathOptions={{ color: '#0F172A', fillColor: '#0369A1', fillOpacity: 0.85 }}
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
        <div className="surface-card rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#0F766E]" />
            CPCB Indian AQI Breakdown
          </h3>
          <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-4 space-y-2">
            <div className="text-xs text-[#64748B]">
              {current.aqi.is_partial_estimate
                ? 'Current Observed AQI (Partial Estimate)'
                : 'Current Observed AQI (Official Criteria Met)'}
            </div>
            <div className="text-3xl font-bold text-[#0F172A] tabular-nums mt-1">
              {current.aqi.estimated_aqi ?? 'N/A'}
            </div>
            <div className="mt-2">
              <span
                className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getAqiBadgeStyle(current.aqi.category)}`}
              >
                {current.aqi.category}
              </span>
            </div>
            <p className="text-xs text-[#475569] leading-relaxed pt-1">{plainAqi.headline}</p>
          </div>

          <div className="space-y-2 text-xs">
            <div className="font-semibold text-[#334155]">Available Pollutant Sub-Indices:</div>
            {Object.keys(current.aqi.sub_indices).length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(current.aqi.sub_indices).map(([pol, idx]) => (
                  <div
                    key={pol}
                    className="rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-2 flex justify-between items-center"
                  >
                    <span className="uppercase font-medium text-[#475569]">{pol}</span>
                    <span className="font-mono tabular-nums font-bold text-[#0F172A]">{idx}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[#64748B]">No pollutant sub-indices computed.</p>
            )}
            <div className="text-[#475569] pt-1">
              <strong className="text-[#0F172A]">Missing pollutants:</strong>{' '}
              {current.aqi.missing_pollutants.join(', ') || 'None'}
            </div>
            <p className="text-[11px] text-[#64748B] leading-relaxed">
              {current.aqi.methodology_note}
            </p>
          </div>
        </div>
      </div>

      {/* Station Table */}
      <div className="surface-card rounded-2xl p-5 min-w-0">
        <h3 className="text-sm font-semibold text-[#0F172A] mb-3">
          Discovered Monitoring Stations
        </h3>
        {current.nearest_stations.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[#64748B] bg-slate-50/70">
                  <th className="py-2.5 px-3 font-semibold">Station</th>
                  <th className="py-2.5 px-3 font-semibold">Source</th>
                  <th className="py-2.5 px-3 font-semibold">Distance (km)</th>
                  <th className="py-2.5 px-3 font-semibold">PM2.5 (µg/m³)</th>
                  <th className="py-2.5 px-3 font-semibold">PM10 (µg/m³)</th>
                  <th className="py-2.5 px-3 font-semibold">Last Observed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {current.nearest_stations.map((st) => (
                  <tr key={st.station_id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-medium text-[#0F172A]">{st.name}</td>
                    <td className="py-2.5 px-3 text-[#475569]">{st.source}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-[#475569]">
                      {st.distance_km.toFixed(1)} km
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-[#0F172A]">
                      {st.pm25 ?? '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-[#475569]">
                      {st.pm10 ?? '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-[#64748B]">
                      {formatUtcToLocal(st.last_observed_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-[#475569]">
            No live monitoring stations were returned for this search radius. Configure{' '}
            <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono">OPENAQ_API_KEY</code> in{' '}
            <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono">backend/.env</code> to enable live OpenAQ station lookups.
          </p>
        )}
      </div>

      {/* Historical Chart */}
      <div className="surface-card rounded-2xl p-5 min-w-0">
        <h3 className="text-sm font-semibold text-[#0F172A] mb-3">
          72-Hour Pollutant History ({l2 ? 'Loading...' : history?.data_mode ?? current.data_mode})
        </h3>
        <div className="h-[240px] sm:h-[280px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={historyRows}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} minTickGap={24} />
              <YAxis tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} width={34} />
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: '12px', color: '#475569' }} />
              <Line type="monotone" dataKey="pm25" name="PM2.5" stroke="#0F766E" strokeWidth={2.2} dot={false} />
              <Line type="monotone" dataKey="pm10" name="PM10" stroke="#334155" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
