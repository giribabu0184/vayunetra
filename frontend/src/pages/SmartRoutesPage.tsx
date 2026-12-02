import { useState } from 'react';
import { MapContainer, Polyline, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import { AlertTriangle, Navigation, Route } from 'lucide-react';
import { extractApiError, vayunetraApi } from '../services/apiClient';
import type { LocationConfig, RouteResponse } from '../types/api';

interface SmartRoutesPageProps {
  location: LocationConfig;
}

const ROUTE_STYLE: Record<string, { color: string; dashArray?: string }> = {
  lowest_exposure: { color: '#0D9488' },
  fastest: { color: '#2563EB', dashArray: '8 6' },
  balanced: { color: '#D97706', dashArray: '3 6' },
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
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
          <Navigation className="w-6 h-6 text-cyan-400 shrink-0" />
          Smart Low-Exposure Route Guidance
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1">
          Compares OSRM road-network alternatives by travel duration, distance, and model-derived exposure.
        </p>
      </div>

      {/* Route Planner Form */}
      <form onSubmit={handleFindRoutes} className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Start Latitude</label>
            <input
              type="number"
              step="0.0001"
              value={startLat}
              onChange={(e) => setStartLat(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Start Longitude</label>
            <input
              type="number"
              step="0.0001"
              value={startLon}
              onChange={(e) => setStartLon(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Destination Lat (e.g., Gudivada)</label>
            <input
              type="number"
              step="0.0001"
              value={endLat}
              onChange={(e) => setEndLat(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Destination Lon</label>
            <input
              type="number"
              step="0.0001"
              value={endLon}
              onChange={(e) => setEndLon(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Travel Mode</label>
            <select
              value={travelMode}
              onChange={(e) => setTravelMode(e.target.value as 'walking' | 'cycling' | 'driving')}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm bg-white"
            >
              <option value="driving">Driving</option>
              <option value="cycling">Cycling</option>
              <option value="walking">Walking</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={loading}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-forest-800 text-white text-sm font-semibold hover:bg-forest-700 transition disabled:opacity-60"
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
            className="min-h-[44px] px-2 text-xs font-semibold text-teal-700 hover:underline"
          >
            Preset: Gudlavalleru → Machilipatnam
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
          {error}
        </div>
      )}

      {result && (
        <>
          {!result.service_available ? (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
              <strong>Routing Service Unavailable:</strong> {result.error_message}
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 flex items-start gap-3 text-xs text-amber-900">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div><strong>Coverage Notice:</strong> {result.coverage_warning}</div>
                  <div><strong>Safety Notice:</strong> {result.safety_disclaimer}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="glass-card rounded-2xl p-4 lg:col-span-2 min-w-0">
                  <div className="h-[280px] sm:h-[380px] rounded-xl overflow-hidden border border-slate-200">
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
                        pathOptions={{ color: '#0F2E24', fillColor: '#14B8A6', fillOpacity: 0.9 }}
                      >
                        <Popup>Origin</Popup>
                      </CircleMarker>
                      <CircleMarker
                        center={[endLat, endLon]}
                        radius={7}
                        pathOptions={{ color: '#991B1B', fillColor: '#EF4444', fillOpacity: 0.9 }}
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
                      <div key={alt.route_id} className="glass-card rounded-2xl p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-slate-900">{alt.label}</span>
                          <span
                            className="w-3.5 h-3.5 rounded-full"
                            style={{ backgroundColor: style.color }}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="bg-slate-50 rounded-lg p-2">
                            <span className="text-slate-500">Distance:</span>{' '}
                            <strong>{alt.distance_km} km</strong>
                          </div>
                          <div className="bg-slate-50 rounded-lg p-2">
                            <span className="text-slate-500">Duration:</span>{' '}
                            <strong>{alt.duration_min} min</strong>
                          </div>
                          <div className="bg-slate-50 rounded-lg p-2">
                            <span className="text-slate-500">Model PM2.5:</span>{' '}
                            <strong>{alt.estimated_pm25 ?? 'N/A'} µg/m³</strong>
                          </div>
                          <div className="bg-slate-50 rounded-lg p-2">
                            <span className="text-slate-500">Exposure Score:</span>{' '}
                            <strong>{alt.relative_exposure_score ?? 'N/A'}</strong>
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-500">{alt.data_coverage_status}</p>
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
