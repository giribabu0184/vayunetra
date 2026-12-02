import { useState } from 'react';
import { MapContainer, Polyline, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import { AlertTriangle, Navigation, Route } from 'lucide-react';
import { extractApiError, vayunetraApi } from '../services/apiClient';
import type { LocationConfig, RouteResponse } from '../types/api';

interface SmartRoutesPageProps {
  location: LocationConfig;
}

const ROUTE_STYLE: Record<string, { color: string; dashArray?: string }> = {
  lowest_exposure: { color: '#0F766E' },
  fastest: { color: '#0369A1', dashArray: '8 6' },
  balanced: { color: '#B45309', dashArray: '3 6' },
};

export function SmartRoutesPage({ location }: SmartRoutesPageProps) {
  const [startLat, setStartLat] = useState(location.latitude);
  const [startLon, setStartLon] = useState(location.longitude);
  const [endLat, setEndLat] = useState(16.4345);
  const [endLon, setEndLon] = useState(80.9964);
  const [travelMode, setTravelMode] = useState<'walking' | 'cycling' | 'driving'>('driving');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RouteResponse | null>(null);

  const handleFindRoutes = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await vayunetraApi.getRouteAlternatives({
        start_lat: startLat,
        start_lon: startLon,
        end_lat: endLat,
        end_lon: endLon,
        travel_mode: travelMode,
      });
      setResult(res);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E] flex items-center justify-center shrink-0 mt-0.5">
          <Navigation className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight">
            Smart Low-Exposure Route Guidance
          </h2>
          <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
            Compares OSRM road-network alternatives by travel duration, distance, and model-derived exposure.
          </p>
        </div>
      </div>

      {/* Route Planner Form */}
      <form onSubmit={handleFindRoutes} className="surface-card rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Start Latitude</label>
            <input
              type="number"
              step="0.0001"
              value={startLat}
              onChange={(e) => setStartLat(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm font-mono tabular-nums bg-white focus:outline-none focus:border-[#0F766E]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Start Longitude</label>
            <input
              type="number"
              step="0.0001"
              value={startLon}
              onChange={(e) => setStartLon(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm font-mono tabular-nums bg-white focus:outline-none focus:border-[#0F766E]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              Destination Lat (e.g., Gudivada)
            </label>
            <input
              type="number"
              step="0.0001"
              value={endLat}
              onChange={(e) => setEndLat(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm font-mono tabular-nums bg-white focus:outline-none focus:border-[#0F766E]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Destination Lon</label>
            <input
              type="number"
              step="0.0001"
              value={endLon}
              onChange={(e) => setEndLon(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm font-mono tabular-nums bg-white focus:outline-none focus:border-[#0F766E]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Travel Mode</label>
            <select
              value={travelMode}
              onChange={(e) => setTravelMode(e.target.value as 'walking' | 'cycling' | 'driving')}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm bg-white text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
            >
              <option value="driving">Driving</option>
              <option value="cycling">Cycling</option>
              <option value="walking">Walking</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="submit"
            disabled={loading}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] transition disabled:opacity-60 shadow-sm"
          >
            <Route className="w-4 h-4" />
            {loading ? 'Analyzing Road Alternatives...' : 'Analyze Route Alternatives'}
          </button>

          <button
            type="button"
            onClick={() => {
              setStartLat(16.35);
              setStartLon(81.05);
              setEndLat(16.1875);
              setEndLon(81.1389);
            }}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#0F766E] hover:bg-teal-50 transition"
          >
            Preset: Gudlavalleru → Machilipatnam
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#B91C1C]">
          {error}
        </div>
      )}

      {result && (
        <>
          {!result.service_available ? (
            <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-5 text-sm text-[#B45309]">
              <strong>Routing Service Unavailable:</strong> {result.error_message}
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 flex items-start gap-3 text-xs text-[#B45309]">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="space-y-1 leading-relaxed">
                  <div>
                    <strong className="text-[#0F172A]">Coverage Notice:</strong> {result.coverage_warning}
                  </div>
                  <div>
                    <strong className="text-[#0F172A]">Safety Notice:</strong> {result.safety_disclaimer}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="surface-card rounded-2xl p-4 sm:p-5 lg:col-span-2 min-w-0">
                  <div className="h-[280px] sm:h-[380px] rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                    <MapContainer
                      center={[(startLat + endLat) / 2, (startLon + endLon) / 2]}
                      zoom={11}
                      style={{ height: '100%', width: '100%' }}
                    >
                      <TileLayer
                        attribution="&copy; OpenStreetMap contributors"
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      />
                      <CircleMarker
                        center={[startLat, startLon]}
                        radius={7}
                        pathOptions={{ color: '#0F2E24', fillColor: '#0F766E', fillOpacity: 0.9 }}
                      >
                        <Popup>Origin</Popup>
                      </CircleMarker>
                      <CircleMarker
                        center={[endLat, endLon]}
                        radius={7}
                        pathOptions={{ color: '#991B1B', fillColor: '#B91C1C', fillOpacity: 0.9 }}
                      >
                        <Popup>Destination</Popup>
                      </CircleMarker>

                      {result.alternatives.map((alt) => {
                        const style = ROUTE_STYLE[alt.category] ?? { color: '#475569' };
                        return (
                          <Polyline
                            key={alt.route_id}
                            positions={alt.coordinates}
                            pathOptions={{
                              color: style.color,
                              weight: 5,
                              opacity: 0.85,
                              dashArray: style.dashArray,
                            }}
                          >
                            <Popup>
                              <strong>{alt.label}</strong>
                              <br />
                              {alt.distance_km} km · {alt.duration_min} min
                            </Popup>
                          </Polyline>
                        );
                      })}
                    </MapContainer>
                  </div>
                </div>

                <div className="space-y-3">
                  {result.alternatives.map((alt) => {
                    const style = ROUTE_STYLE[alt.category] ?? { color: '#475569' };
                    return (
                      <div key={alt.route_id} className="surface-card rounded-2xl p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#0F172A]">{alt.label}</span>
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0"
                            style={{ backgroundColor: style.color }}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="bg-slate-50 border border-slate-200/75 rounded-lg p-2.5">
                            <span className="text-[#64748B]">Distance:</span>{' '}
                            <strong className="font-mono tabular-nums text-[#0F172A]">
                              {alt.distance_km} km
                            </strong>
                          </div>
                          <div className="bg-slate-50 border border-slate-200/75 rounded-lg p-2.5">
                            <span className="text-[#64748B]">Duration:</span>{' '}
                            <strong className="font-mono tabular-nums text-[#0F172A]">
                              {alt.duration_min} min
                            </strong>
                          </div>
                          <div className="bg-slate-50 border border-slate-200/75 rounded-lg p-2.5">
                            <span className="text-[#64748B]">Model PM2.5:</span>{' '}
                            <strong className="font-mono tabular-nums text-[#0F172A]">
                              {alt.estimated_pm25 ?? 'N/A'} µg/m³
                            </strong>
                          </div>
                          <div className="bg-slate-50 border border-slate-200/75 rounded-lg p-2.5">
                            <span className="text-[#64748B]">Exposure:</span>{' '}
                            <strong className="font-mono tabular-nums text-[#0F172A]">
                              {alt.relative_exposure_score ?? 'N/A'}
                            </strong>
                          </div>
                        </div>
                        <p className="text-[11px] text-[#64748B]">{alt.data_coverage_status}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
