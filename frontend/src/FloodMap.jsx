import React, { useState, useEffect, useCallback } from 'react';
import { MapContainer, TileLayer, CircleMarker, Circle, useMap, Tooltip } from 'react-leaflet';
import { ShieldAlert, CloudRain, Droplets, Mountain, Activity, Radio, TrendingUp, AlertTriangle, CheckCircle } from 'lucide-react';
import axios from 'axios';
import 'leaflet/dist/leaflet.css';

const API = 'http://localhost:8001/api/v1';

const CITIES = {
  mumbai: { name: 'Mumbai', lat: 19.076, lng: 72.8777, desc: 'Coastal metropolitan, high flood risk zone' },
  bengaluru: { name: 'Bengaluru', lat: 12.9716, lng: 77.5946, desc: 'Urban plateau, moderate drainage capacity' },
  chennai: { name: 'Chennai', lat: 13.0827, lng: 80.2707, desc: 'Coastal floodplain, cyclone-prone region' },
  pune: { name: 'Pune', lat: 18.5204, lng: 73.8567, desc: 'Western Ghats foothills, river basin zone' },
};

const riskColor = (prob) => {
  if (prob > 60) return '#ef4444';
  if (prob > 30) return '#f59e0b';
  return '#10b981';
};

const riskLabel = (prob) => {
  if (prob > 60) return 'HIGH RISK';
  if (prob > 30) return 'MODERATE';
  return 'LOW RISK';
};

/* Animated pulse ring effect */
const PulseRing = ({ center, color, radius }) => {
  const [opacity, setOpacity] = useState(0.4);
  useEffect(() => {
    const interval = setInterval(() => {
      setOpacity(o => o <= 0.05 ? 0.4 : o - 0.02);
    }, 80);
    return () => clearInterval(interval);
  }, []);
  return (
    <Circle
      center={center}
      radius={radius}
      pathOptions={{ color, fillColor: color, fillOpacity: opacity * 0.3, weight: 1, opacity: opacity }}
    />
  );
};

/* Recenter map when city changes */
const MapRecenter = ({ lat, lng }) => {
  const map = useMap();
  useEffect(() => {
    map.flyTo([lat, lng], 7, { duration: 1.5 });
  }, [lat, lng, map]);
  return null;
};

export default function FloodMap({ targetCity, setTargetCity }) {
  const [cityData, setCityData] = useState(() =>
    Object.fromEntries(
      Object.entries(CITIES).map(([key, info]) => [
        key,
        { ...info, live: null, prediction: null, prob: 0, loading: true },
      ]),
    ),
  );
  const [loading, setLoading] = useState(true);

  /* Fetch risk data for all 4 cities */
  const fetchAllCities = useCallback(async () => {
    setLoading(true);
    const results = await Promise.all(
      Object.entries(CITIES).map(async ([key, info]) => {
        try {
          const liveRes = await axios.get(`${API}/live/${key}`);
          const predRes = await axios.post(`${API}/predict`, {
            rainfall_72h: liveRes.data.rainfall_72h,
            forecast_24h: liveRes.data.total_24h_forecast,
            elevation_m: liveRes.data.elevation_m,
            drain_distance_m: liveRes.data.drain_distance_m,
          });

          return [
            key,
            {
              ...info,
              live: liveRes.data,
              prediction: predRes.data,
              prob: predRes.data.flood_probability ?? predRes.data.lstm_flood_probability ?? 0,
              loading: false,
            },
          ];
        } catch {
          return [
            key,
            {
              ...info,
              live: null,
              prediction: null,
              prob: 0,
              error: true,
              loading: false,
            },
          ];
        }
      }),
    );

    setCityData(Object.fromEntries(results));
    setLoading(false);
  }, []);

  useEffect(() => { fetchAllCities(); }, [fetchAllCities]);

  const center = CITIES[targetCity] || CITIES.mumbai;

  return (
    <div className="flood-map-container">
      {/* Map Header */}
      <div className="hero-banner hero-map animate-in">
        <div className="hero-content" style={{ flexDirection: 'row', alignItems: 'center' }}>
          <div className="hero-left">
            <div className="hero-greeting"><Activity size={20} /><span>Interactive Flood Map</span></div>
            <div className="hero-city">Geospatial Risk Visualization</div>
            <div className="hero-meta">
              <span>4 monitored regions</span>
              <span className="hero-dot">•</span>
              <span>Real-time risk overlays</span>
              <span className="hero-dot">•</span>
              <span>OpenStreetMap + AI data</span>
            </div>
          </div>
          <button
            className="infer-btn"
            onClick={fetchAllCities}
            disabled={loading}
            style={{ background: 'rgba(255,255,255,0.2)', border: '1px solid rgba(255,255,255,0.3)', color: '#fff', boxShadow: 'none' }}
          >
            {loading ? <span className="spinner" /> : <Radio size={14} />} Refresh Data
          </button>
        </div>
      </div>

      <div className="map-layout">
        {/* Map */}
        <div className="map-wrapper">
          {loading && (
            <div className="map-loading">
              <div className="scan-bar" style={{ width: 160 }}><div className="scan-fill" /></div>
              <span>Loading regional data...</span>
            </div>
          )}
          <MapContainer
            center={[center.lat, center.lng]}
            zoom={6}
            style={{ height: '100%', width: '100%', borderRadius: 12 }}
            zoomControl={false}
            attributionControl={false}
          >
            <TileLayer
              url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
              attribution='&copy; OpenStreetMap'
            />
            <MapRecenter lat={center.lat} lng={center.lng} />

            {Object.entries(cityData).map(([key, city]) => {
              const prob = city.prob || 0;
              const color = riskColor(prob);
              const isActive = key === targetCity;

              return (
                <React.Fragment key={key}>
                  {/* Risk zone overlay */}
                  <Circle
                    center={[city.lat, city.lng]}
                    radius={prob > 60 ? 35000 : prob > 30 ? 25000 : 15000}
                    pathOptions={{
                      color: color,
                      fillColor: color,
                      fillOpacity: 0.12,
                      weight: isActive ? 2.5 : 1.5,
                      dashArray: isActive ? null : '6 4',
                    }}
                  />

                  {/* Animated pulse for high-risk cities */}
                  {prob > 30 && (
                    <PulseRing
                      center={[city.lat, city.lng]}
                      color={color}
                      radius={prob > 60 ? 50000 : 35000}
                    />
                  )}

                  {/* City marker */}
                  <CircleMarker
                    center={[city.lat, city.lng]}
                    radius={isActive ? 12 : 8}
                    pathOptions={{
                      color: '#fff',
                      fillColor: color,
                      fillOpacity: 1,
                      weight: isActive ? 3 : 2,
                    }}
                    eventHandlers={{
                      click: () => {
                        setTargetCity(key);
                      },
                    }}
                  >
                    <Tooltip direction="top" offset={[0, -10]} permanent={isActive}>
                      <div style={{ fontWeight: 700, fontSize: 12 }}>{city.name}</div>
                      <div style={{ fontSize: 11, color: color, fontWeight: 800 }}>{prob.toFixed(0)}% Risk</div>
                    </Tooltip>
                  </CircleMarker>
                </React.Fragment>
              );
            })}
          </MapContainer>
        </div>

        {/* Side Panel */}
        <div className="map-side-panel">
          <div className="msp-title">Region Overview</div>

          {Object.entries(cityData).map(([key, city]) => {
            const prob = city.prob || 0;
            const color = riskColor(prob);
            const isActive = key === targetCity;

            return (
              <div
                key={key}
                className={`msp-card ${isActive ? 'active' : ''}`}
                onClick={() => setTargetCity(key)}
                style={{ '--accent': color }}
              >
                <div className="msp-card-header">
                  <div className="msp-dot" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
                  <span className="msp-city-name">{city.name}</span>
                  <span className="msp-risk-badge" style={{ color, background: `${color}15`, borderColor: `${color}30` }}>
                    {riskLabel(prob)}
                  </span>
                </div>

                <div className="msp-prob-row">
                  <div className="msp-prob-bar-bg">
                    <div className="msp-prob-bar-fill" style={{ width: `${prob}%`, background: color }} />
                  </div>
                  <span className="msp-prob-value" style={{ color }}>{prob.toFixed(1)}%</span>
                </div>

                {city.error && (
                  <div className="msp-desc" style={{ color: 'var(--amber)' }}>
                    Live feed unavailable. Showing map location with fallback risk.
                  </div>
                )}

                {city.live && (
                  <div className="msp-stats">
                    <div className="msp-stat">
                      <CloudRain size={11} />
                      <span>{city.live.total_72h_rain}mm</span>
                    </div>
                    <div className="msp-stat">
                      <TrendingUp size={11} />
                      <span>{city.live.total_24h_forecast}mm</span>
                    </div>
                    <div className="msp-stat">
                      <Mountain size={11} />
                      <span>{city.live.elevation_m}m</span>
                    </div>
                  </div>
                )}

                <div className="msp-desc">{city.desc}</div>
              </div>
            );
          })}

          {/* Legend */}
          <div className="map-legend">
            <div className="map-legend-title">Risk Legend</div>
            <div className="map-legend-item"><div className="ml-dot" style={{ background: '#ef4444' }} /> High Risk (&gt;60%)</div>
            <div className="map-legend-item"><div className="ml-dot" style={{ background: '#f59e0b' }} /> Moderate (30-60%)</div>
            <div className="map-legend-item"><div className="ml-dot" style={{ background: '#10b981' }} /> Low Risk (&lt;30%)</div>
          </div>
        </div>
      </div>
    </div>
  );
}
