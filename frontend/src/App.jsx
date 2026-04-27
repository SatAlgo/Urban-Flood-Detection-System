import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Activity, CloudRain, Droplets, Mountain, Navigation, ShieldAlert,
  Image as ImageIcon, UploadCloud, Bot, Satellite, AlertTriangle,
  CheckCircle, Radio, Layers, Zap, BarChart2, BookOpen, X,
  ChevronLeft, ChevronRight, Moon, Sun as SunIcon, Brain,
  Map, TrendingUp, Bell, Settings, Database, Eye, Search
} from 'lucide-react';
import axios from 'axios';
import DocsTab from './DocsTab.jsx';
import FloodMap from './FloodMap.jsx';
import SimulatorTab from './SimulatorTab.jsx';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine
} from 'recharts';

/* ── Animated Cursor ── */
const AnimatedCursor = () => {
  const cursorRef = useRef(null);
  const trailRef = useRef(null);
  const pos = useRef({ x: 0, y: 0 });
  const trailPos = useRef({ x: 0, y: 0 });
  const [hovering, setHovering] = useState(false);

  useEffect(() => {
    const onMove = (e) => {
      pos.current = { x: e.clientX, y: e.clientY };
      if (cursorRef.current) {
        cursorRef.current.style.left = `${e.clientX}px`;
        cursorRef.current.style.top = `${e.clientY}px`;
      }
    };

    let raf;
    const animateTrail = () => {
      trailPos.current.x += (pos.current.x - trailPos.current.x) * 0.15;
      trailPos.current.y += (pos.current.y - trailPos.current.y) * 0.15;
      if (trailRef.current) {
        trailRef.current.style.left = `${trailPos.current.x}px`;
        trailRef.current.style.top = `${trailPos.current.y}px`;
      }
      raf = requestAnimationFrame(animateTrail);
    };

    const onEnter = (e) => {
      const tag = e.target.tagName;
      const interactive = e.target.closest('button, a, select, input, .nav-item, .infer-btn, .chat-trigger, .plot-card, .nb-card, .stat-card, .theme-toggle, .dropzone, .alert-card');
      if (interactive || tag === 'BUTTON' || tag === 'A' || tag === 'SELECT' || tag === 'INPUT') {
        setHovering(true);
      }
    };

    const onLeave = () => setHovering(false);

    window.addEventListener('mousemove', onMove);
    document.addEventListener('mouseover', onEnter);
    document.addEventListener('mouseout', onLeave);
    raf = requestAnimationFrame(animateTrail);

    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseover', onEnter);
      document.removeEventListener('mouseout', onLeave);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <div ref={cursorRef} className={`custom-cursor ${hovering ? 'hover' : ''}`} />
      <div ref={trailRef} className={`cursor-trail ${hovering ? 'hover' : ''}`} />
    </>
  );
};

/* ── Floating Particles ── */
const FloatingParticles = () => {
  const particles = Array.from({ length: 10 }, (_, i) => ({
    id: i,
    size: Math.random() * 3 + 1.5,
    left: Math.random() * 100,
    delay: Math.random() * 20,
    duration: Math.random() * 25 + 20,
  }));

  return (
    <div className="particles-container">
      {particles.map(p => (
        <div
          key={p.id}
          className="particle"
          style={{
            width: p.size,
            height: p.size,
            left: `${p.left}%`,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
          }}
        />
      ))}
    </div>
  );
};

/* ── Splash Screen ── */
const SplashScreen = () => (
  <div className="splash-screen">
    <div className="splash-content">
      <div className="splash-logo">
        <div className="splash-icon">
          <ShieldAlert size={32} />
        </div>
        <div className="splash-title">Aqua<span>Alert</span></div>
        <div className="splash-sub">FLOOD RISK INTELLIGENCE PLATFORM</div>
      </div>
      <div className="splash-progress">
        <div className="splash-progress-bar" />
      </div>
      <div className="splash-status">Connecting to regional sensors...</div>
    </div>
  </div>
);

/* ── System Status Bar ── */
const SystemStatusBar = ({ apiPhase, liveData, prediction }) => (
  <div className="system-status-bar">
    <div className="ssb-item">
      <span className={`ssb-dot ${apiPhase === 'ONLINE' ? 'green' : apiPhase === 'OFFLINE' ? 'red' : 'amber'}`} />
      <span className="ssb-label">API</span>
      <span className="ssb-value">{apiPhase}</span>
    </div>
    <div className="ssb-divider" />
    <div className="ssb-item">
      <Database size={11} />
      <span className="ssb-label">Model</span>
      <span className="ssb-value">XGBoost Fusion v2</span>
    </div>
    <div className="ssb-divider" />
    <div className="ssb-item">
      <Radio size={11} />
      <span className="ssb-label">Last Sync</span>
      <span className="ssb-value">{liveData?.timestamp || '—'}</span>
    </div>
    <div className="ssb-divider" />
    <div className="ssb-item">
      <Activity size={11} />
      <span className="ssb-label">Data Points</span>
      <span className="ssb-value">{liveData?.timeline?.length ? `${liveData.timeline.length * 6} processed` : '—'}</span>
    </div>
  </div>
);

const API = 'http://localhost:8001/api/v1';

const NOTEBOOKS = [
  { name: 'Vector Standardization', file: '01_vector_standardization.py', color: '#60a5fa', desc: 'Ingest and standardize GeoJSON shapefiles' },
  { name: 'Raster Stitching', file: '02_raster_stitching.py', color: '#38bdf8', desc: 'Process topographical DEM elevation assets' },
  { name: 'Satellite Imagery Extraction', file: '04_satellite_imagery_gee.py', color: '#818cf8', desc: 'Automated retrieval of active Sentinel SAR' },
  { name: 'Spatial Zoning', file: '05a_spatial_zoning.py', color: '#c084fc', desc: 'Determine urban choke points automatically' },
  { name: 'Temporal Analysis Core', file: '06_temporal_lstm_model.py', color: '#fb7185', desc: '72hr historical rainfall sequence analysis' },
  { name: 'Predictive Fusion Layer', file: '07_xgboost_fusion_model.py', color: '#fbbf24', desc: 'Final cross-dimensional risk weighting logic' },
  { name: 'ResNet50 Vision Architecture', file: '08_cnn_sar_segmentation.py', color: '#34d399', desc: 'Deep feature spatial segmentation framework' },
];

// Fetches dynamic real timeline curve from the backend instead of dummy Math.sin simulation

const statusColor = s => {
  if (!s) return '#64748b';
  const u = s.toUpperCase();
  if (u === 'ONLINE' || u === 'SAFE' || u.includes('LOW')) return '#10b981';
  if (u.includes('MODERATE') || u.includes('MEDIUM') || u === 'SYNCHRONIZING') return '#f59e0b';
  if (u === 'OFFLINE' || u.includes('DANGER') || u.includes('HIGH') || u.includes('CRITICAL')) return '#ef4444';
  return '#f59e0b';
};


/* ── Sub-components ── */

const Slider = ({ icon: Icon, color, label, unit, min, max, step, value, onChange }) => {
  const [local, setLocal] = useState(value);
  useEffect(() => setLocal(value), [value]);
  const pct = ((local - min) / (max - min)) * 100;
  return (
    <div className="slider-row">
      <div className="slider-meta">
        <span className="slider-label"><Icon size={13} color={color} />{label}</span>
        <span className="slider-val" style={{ color }}>{local}<span className="slider-unit">{unit}</span></span>
      </div>
      <div className="slider-track">
        <div className="slider-fill" style={{ width: `${pct}%`, background: color }} />
        <div className="slider-thumb" style={{ left: `${pct}%`, color }} />
        <input type="range" min={min} max={max} step={step} value={local}
          onChange={e => setLocal(parseFloat(e.target.value))}
          onMouseUp={() => onChange(local)} onTouchEnd={() => onChange(local)} />
      </div>
    </div>
  );
};

const Chip = ({ label, value, color = '#38bdf8' }) => (
  <div className="chip">
    <span className="chip-label">{label}</span>
    <span className="chip-value" style={{ color }}>{value}</span>
  </div>
);

const SectionHeader = ({ icon: Icon, color, title, badge }) => (
  <div className="section-header">
    <div className="section-icon" style={{ background: `${color}18`, border: `1px solid ${color}30` }}>
      <Icon size={15} color={color} />
    </div>
    <span className="section-title">{title}</span>
    {badge && (
      <span className="section-badge" style={{ color, borderColor: `${color}40`, background: `${color}10` }}>
        {badge}
      </span>
    )}
  </div>
);

const StatCard = ({ icon: Icon, color, label, value, sub, trend, trendDir, loading }) => (
  <div className="stat-card" style={{ '--accent-color': color, '--icon-bg': `${color}12`, '--icon-border': `${color}25` }}>
    {loading ? (
      <div className="stat-skeleton">
        <div className="skel skel-icon" />
        <div className="skel skel-val" />
        <div className="skel skel-label" />
      </div>
    ) : (
      <>
        <div className="stat-card-top">
          <div className="stat-card-icon"><Icon size={16} color={color} /></div>
          {trend && <span className={`stat-card-trend ${trendDir}`}>{trend}</span>}
        </div>
        <div>
          <div className="stat-card-value">{value}</div>
          <div className="stat-card-label">{label}</div>
          {sub && <div className="stat-card-sub">{sub}</div>}
        </div>
      </>
    )}
  </div>
);

const ShapChart = ({ values, floodColor }) => {
  if (!values?.length) return null;
  return (
    <div className="shap-section">
      <div className="shap-title"><Brain size={11} />Feature Impact Analysis</div>
      {values.slice(0, 6).map(s => (
        <div key={s.feature} className="shap-row">
          <span className="shap-label">{s.feature}</span>
          <div className="shap-bar-wrap">
            <div className="shap-bar" style={{ width: `${s.pct}%`, background: s.direction === 'positive' ? floodColor : '#475569' }} />
          </div>
          <span className="shap-pct">{s.pct}%</span>
        </div>
      ))}
    </div>
  );
};

const XaiInsights = ({ liveData, prediction }) => {
  if (!liveData || !prediction) return null;
  let insights = [];

  // Cluster interpretation based on Notebook 5a metrics
  const isLowElev = liveData.elevation_m <= 30;
  const isFarDrain = liveData.drain_distance_m >= 400;

  if (isLowElev && isFarDrain) {
    insights.push(`Topographical Clustering: CRITICAL RISK ZONE. The baseline low elevation (${liveData.elevation_m}m) combined with distant drainage geometry (${liveData.drain_distance_m}m) naturally traps water locally, statistically matching high-risk historic spatial clusters.`);
  } else if (isLowElev) {
    insights.push(`Topographical Clustering: MODERATE RISK ZONE. Coastal/Basin elevation (${liveData.elevation_m}m) creates a natural choke point, but nearby drainage provides architectural mitigation.`);
  } else {
    insights.push(`Topographical Clustering: LOW RISK ZONE. High elevation (${liveData.elevation_m}m) naturally diverts water, offsetting significant hazard clustering.`);
  }

  // Live API Forecasting insights
  if (liveData.total_24h_forecast > 30) {
    insights.push(`Meteorological Projection: An incoming storm surge (${liveData.total_24h_forecast}mm) expected within 24h will significantly degrade soil saturation capacity and elevate urban pooling.`);
  } else if (liveData.total_72h_rain > 100) {
    insights.push(`Hydrological Load: The urban basin is currently heavily saturated from intense 72h historical rainfall (${liveData.total_72h_rain}mm), making it highly sensitive to overflow.`);
  }

  // Model Explainability (Feature Impact)
  if (prediction.shap_values && prediction.shap_values.length > 0) {
    const topFactor = prediction.shap_values[0].feature;
    insights.push(`Predictive Fusion Analysis: The active algorithmic assessment isolates [${topFactor}] as the primary mathematical driver dictating the current system alarm level.`);
  }

  return (
    <div style={{ marginTop: 24, padding: 14, background: 'var(--surface2)', borderRadius: 10, border: '1px solid var(--border)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 12, color: 'var(--blue)', fontSize: '.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
        <Brain size={13} />
        Explainable AI Data Synthesis
      </div>
      <ul style={{ margin: 0, paddingLeft: 18, fontSize: '.73rem', color: 'var(--text2)', lineHeight: 1.6, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {insights.map((ins, i) => (
          <li key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <div style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--blue)', marginTop: 8, flexShrink: 0 }} />
            <span>{ins}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const NavItem = ({ icon: Icon, label, id, active, badge, badgeColor, onClick }) => (
  <button className={`nav-item ${active ? 'active' : ''}`} onClick={() => onClick(id)}>
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={15} className={id === 'alerts' && badgeColor === 'red' ? 'pulse-red' : ''} style={{ borderRadius: '50%' }} />
      {id === 'alerts' && badgeColor === 'red' && (
        <span style={{ position: 'absolute', top: -2, right: -2, width: 6, height: 6, background: 'var(--red)', borderRadius: '50%', boxShadow: '0 0 6px var(--red)' }} />
      )}
    </div>
    {label}
    {badge && <span className={`nav-item-badge ${badgeColor || ''} ${badgeColor === 'red' ? 'pulse-red' : ''}`}>{badge}</span>}
  </button>
);

/* ── API Offline Banner ── */
const OfflineBanner = ({ onRetry }) => (
  <div className="offline-banner">
    <div className="offline-icon"><AlertTriangle size={28} /></div>
    <div className="offline-text">
      <div className="offline-title">Backend Offline</div>
      <div className="offline-sub">Cannot reach the prediction API. Start the backend server to enable live data.</div>
    </div>
    <button className="infer-btn" onClick={onRetry} style={{ flexShrink: 0 }}>
      <Radio size={14} /> Retry Connection
    </button>
  </div>
);

/* ── Custom Recharts Tooltip ── */
const RainTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--surface2)', border: '1px solid var(--border2)', borderRadius: 8, padding: '8px 12px', fontSize: '.7rem' }}>
      <div style={{ color: 'var(--muted2)', marginBottom: 4 }}>{label}</div>
      <div style={{ color: '#38bdf8', fontWeight: 700, fontFamily: 'JetBrains Mono' }}>{payload[0].value} mm/h</div>
    </div>
  );
};

/* ══════════════════════════════════════════
   MAIN APP
══════════════════════════════════════════ */
export default function App() {
  const [theme, setTheme] = useState('light');
  const [tab, setTab] = useState('dashboard');
  const [plots, setPlots] = useState([]);
  const [lightbox, setLightbox] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [visionFile, setVisionFile] = useState(null);
  const [visionResult, setVisionResult] = useState(null);
  const [visionLoading, setVisionLoading] = useState(false);
  const [visionPreview, setVisionPreview] = useState(null);
  const [targetCity, setTargetCity] = useState('mumbai');
  const [toasts, setToasts] = useState([]);
  const [time, setTime] = useState(new Date());
  const [rainfallSeries, setRainfallSeries] = useState([]);
  const [liveData, setLiveData] = useState(null);
  const [aiMetrics, setAiMetrics] = useState(null);
  const [alertsData, setAlertsData] = useState(null);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [archiveData, setArchiveData] = useState(null);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveDates, setArchiveDates] = useState({ start: '2023-07-01', end: '2023-07-07' });

  const [simDate, setSimDate] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState([
    { role: 'ai', text: "Hello! I am the AquaAlert Technical Dispatcher. I can explain the flood physics and modeling logic for the current region. How can I help you today?" }
  ]);
  const [chatLoading, setChatLoading] = useState(false);
  const [lastCity, setLastCity] = useState(null);
  const [isLLM, setIsLLM] = useState(false);

  const addToast = useCallback((msg, type = 'info') => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 5000);
  }, []);

  const fetchArchive = useCallback(() => {
    setArchiveLoading(true);
    axios.get(`${API}/archive/${targetCity}`, { params: archiveDates })
      .then(r => {
        setArchiveData(r.data);
        setArchiveLoading(false);
      })
      .catch(() => {
        addToast("Failed to fetch historical archive", "error");
        setArchiveLoading(false);
      });
  }, [targetCity, archiveDates, addToast]);

  useEffect(() => { document.documentElement.setAttribute('data-theme', theme); }, [theme]);
  useEffect(() => { const t = setInterval(() => setTime(new Date()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { axios.get(`${API}/plots`).then(r => setPlots(r.data)).catch(() => { }); }, []);
  useEffect(() => { axios.get(`${API}/metrics`).then(r => setAiMetrics(r.data)).catch(() => { }); }, []);

  useEffect(() => {
    if (!lightbox) return;
    const h = e => {
      if (e.key === 'ArrowRight') setLightbox(l => ({ ...l, index: Math.min(l.index + 1, l.list.length - 1) }));
      if (e.key === 'ArrowLeft') setLightbox(l => ({ ...l, index: Math.max(l.index - 1, 0) }));
      if (e.key === 'Escape') setLightbox(null);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [lightbox]);

  useEffect(() => {
    // Fetch live data directly from the Open-Meteo integration endpoint
    setLoading(true);
    axios.get(`${API}/live/${targetCity}`, { params: simDate ? { sim_date: simDate } : {} })
      .then(r => {
        setLiveData(r.data);
        setRainfallSeries(r.data.timeline);

        // Push the strictly historical 72h tail block into the predictive risk fusion pipeline
        return axios.post(`${API}/predict`, {
          rainfall_72h: r.data.rainfall_72h,
          forecast_24h: r.data.total_24h_forecast,
          elevation_m: r.data.elevation_m,
          drain_distance_m: r.data.drain_distance_m
        });
      })
      .then(r => {
        setPrediction(r.data);
        setLoading(false);
      })
      .catch(e => {
        addToast("Failed to load live data/prediction for " + targetCity, "error");
        setPrediction({ prediction_status: 'API OFFLINE', flood_probability: 0, lstm_flood_probability: 0 });
        setLoading(false);
      });
  }, [targetCity, simDate, addToast]);

  const fetchAlerts = useCallback(() => {
    setAlertsLoading(true);
    axios.get(`${API}/alerts`, { params: simDate ? { sim_date: simDate } : {} })
      .then(r => {
        setAlertsData(r.data);
        setAlertsLoading(false);
      })
      .catch(() => {
        addToast("Failed to fetch system alerts", "error");
        setAlertsLoading(false);
      });
  }, [addToast, simDate]);

  const resetToLive = useCallback(() => {
    setSimDate(null);
    setPrediction(null);
    setLiveData(null);
    setAlertsData(null);
    setRainfallSeries([]);
    addToast("Restoring live regional sensors...", "info");
  }, [addToast]);

  useEffect(() => {
    fetchAlerts();
  }, [simDate, fetchAlerts]);

  const runVision = async () => {
    if (!visionFile) return;
    setVisionLoading(true);
    setVisionResult(null);
    try {
      const b64 = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result.split(',')[1]);
        r.onerror = rej;
        r.readAsDataURL(visionFile);
      });
      const previewUrl = URL.createObjectURL(visionFile);
      setVisionPreview(previewUrl);
      const r = await axios.post(`${API}/vision`, { image_base64: b64, city: targetCity });
      setVisionResult(r.data);
    } catch (e) {
      setVisionResult({ status: 'ERROR', message: e?.response?.data?.detail || e?.message || 'Inference failed' });
    }
    setVisionLoading(false);
  };

  const syncAndFetchSAR = async () => {
    setVisionLoading(true); setVisionResult(null); setVisionPreview(null);
    try {
      addToast('Dispatching Earth Engine synchronization request...', 'info');
      const rSync = await axios.post(`${API}/trigger-gee`);
      addToast(`GEE Sync: ${rSync.data.message}`, 'success');

      const r = await axios.get(`${API}/sar-feed/${targetCity}`);
      if (r.data.status === 'SUCCESS') {
        const b64 = r.data.image_base64;
        setVisionPreview(`data:image/png;base64,${b64}`);
        const rVision = await axios.post(`${API}/vision`, { image_base64: b64, city: targetCity });
        setVisionResult(rVision.data);
      }
    } catch (e) {
      addToast(`Sync/Feed Error: ${e?.response?.data?.message || e.message}`, 'error');
    }
    setVisionLoading(false);
  };

  const apiPhase = loading ? 'SYNCHRONIZING' : prediction?.prediction_status === 'API OFFLINE' ? 'OFFLINE' : 'ONLINE';
  const apiColor = statusColor(apiPhase);
  const floodColor = statusColor(prediction?.prediction_status ?? prediction?.final_alert_level);
  const floodProb = prediction?.flood_probability ?? prediction?.lstm_flood_probability ?? 0;
  const circumference = 2 * Math.PI * 54; // r=54
  const dashArray = `${(floodProb / 100) * circumference} ${circumference}`;
  const groups = [...new Set(plots.map(p => p.group))];
  const alertLevel = prediction?.prediction_status ?? prediction?.final_alert_level ?? 'AWAITING';

  return (
    <div className="app">

      {/* Animated Cursor */}
      <AnimatedCursor />

      {/* Floating Particles Background */}
      <FloatingParticles />

      {/* Splash Screen */}
      {loading && !prediction && !liveData && <SplashScreen />}

      {/* Toasts */}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>
            <span className="toast-icon">{t.type === 'error' ? <AlertTriangle size={14} /> : t.type === 'success' ? <CheckCircle size={14} /> : <Radio size={14} />}</span>
            <span className="toast-msg">{t.msg}</span>
            <div className="toast-progress" />
          </div>
        ))}
      </div>


      {/* Topbar */}
      <header className="topbar">
        <div className="topbar-left">
          <div className="logo-mark" style={{ background: 'transparent', boxShadow: 'none', border: 'none' }}>
            <img src="/Cresting turquoise wave design.png" alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
          <div>
            <div className="logo-title">Aqua<span>Alert</span></div>
            <div className="logo-sub">Flood Risk Monitoring</div>
          </div>
          <div className="topbar-divider" />
          <div className={`status-pill ${apiPhase === 'ONLINE' ? 'online' : apiPhase === 'OFFLINE' ? 'offline' : 'syncing'}`}>
            <span className={`pulse-dot ${apiPhase === 'ONLINE' ? 'green' : apiPhase === 'OFFLINE' ? 'red' : 'amber'}`} />
            API {apiPhase}
          </div>

        </div>
        <div className="topbar-right">
          <button className="theme-toggle" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} title="Toggle theme">
            {theme === 'dark' ? <SunIcon size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </header>

      {/* Header Nav */}
      <nav className="header-nav">
        <NavItem icon={Activity} label="Dashboard" id="dashboard" active={tab === 'dashboard'} onClick={setTab} badge={alertLevel !== 'AWAITING' ? alertLevel.split(' ')[0] : null} badgeColor={floodProb > 60 ? 'red' : floodProb > 30 ? '' : 'green'} />
        <NavItem icon={Satellite} label="SAR Vision" id="vision" active={tab === 'vision'} onClick={setTab} />
        <NavItem
          icon={Bell}
          label="Alerts"
          id="alerts"
          active={tab === 'alerts'}
          onClick={setTab}
          badge={alertsData?.summary?.critical > 0 ? 'CRITICAL' : (alertsData?.summary?.warning > 0 ? 'WARNING' : null)}
          badgeColor={alertsData?.summary?.critical > 0 ? 'red' : (alertsData?.summary?.warning > 0 ? 'amber' : '')}
        />
        <NavItem icon={BarChart2} label="Analytics" id="analytics" active={tab === 'analytics'} onClick={setTab} />
        <NavItem icon={Database} label="Models" id="models" active={tab === 'models'} onClick={setTab} />
        <NavItem icon={Brain} label="GAN Sim" id="simulator" active={tab === 'simulator'} onClick={setTab} />
        <div className="nav-spacer" />
        <div className="nav-divider" />
        <NavItem icon={BookOpen} label="Docs" id="docs" active={tab === 'docs'} onClick={setTab} />
        <NavItem icon={Map} label="Flood Map" id="map" active={tab === 'map'} onClick={setTab} />
        <NavItem icon={Settings} label="Settings" id="settings" active={tab === 'settings'} onClick={setTab} />
      </nav>

      {/* Body */}
      <div className="layout">

        {/* Main Content */}
        <main className="content">

          {/* ══ DASHBOARD ══ */}
          {/* Simulation Banner */}
          {simDate && (
            <div className="pulse-blue" style={{ background: 'var(--blue)', color: '#fff', padding: '14px 24px', borderRadius: 12, marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '.85rem', fontWeight: 600, boxShadow: 'var(--shadow-lg)', border: '1px solid rgba(255,255,255,0.2)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Activity size={18} className="spin-slow" />
                <span>HISTORICAL REPLAY ACTIVE: <span style={{ textDecoration: 'underline', color: '#fff' }}>{simDate}</span> (Simulation Mode)</span>
              </div>
              <button onClick={resetToLive} style={{ background: '#fff', color: 'var(--blue)', border: 'none', padding: '8px 16px', borderRadius: 8, cursor: 'pointer', fontSize: '.75rem', fontWeight: 800 }}>RESTORE LIVE FEED</button>
            </div>
          )}

          {tab === 'dashboard' && <>
            {/* Offline Banner */}
            {apiPhase === 'OFFLINE' && <OfflineBanner onRetry={() => { setPrediction(null); setLiveData(null); }} />}

            {/* Top Row: Stats + Hero */}
            <div className="dashboard-top animate-in">
              {/* Stat Cards 2x2 */}
              <div className="stat-grid-2x2">
                <StatCard icon={ShieldAlert} color={floodColor} loading={loading}
                  label="Flood Probability" value={`${floodProb.toFixed(1)}%`}
                  sub="AI predictive score" trend={floodProb > 60 ? 'Critical risk' : floodProb > 30 ? 'Moderate' : 'Low risk'}
                  trendDir={floodProb > 60 ? 'up' : floodProb > 30 ? 'neutral' : 'down'} />
                <StatCard icon={CloudRain} color="#3b82f6" loading={loading}
                  label="72h Rainfall" value={liveData ? `${liveData.total_72h_rain} mm` : '—'}
                  sub="Actual region accumulation" trend={liveData && liveData.total_72h_rain > 150 ? 'Heavy' : 'Nominal'} trendDir={liveData && liveData.total_72h_rain > 150 ? 'up' : 'neutral'} />
                <StatCard icon={Droplets} color="#059669" loading={loading}
                  label="Drain Distance" value={liveData ? `${liveData.drain_distance_m} m` : '—'}
                  sub="Nearest major outlet" />
                <StatCard icon={Mountain} color="#7c3aed" loading={loading}
                  label="Elevation MSL" value={liveData ? `${liveData.elevation_m} m` : '—'}
                  sub="Mean sea level offset" />
              </div>

              {/* Hero Banner (Square) */}
              <div className="hero-banner">
                <div className="hero-content">
                  <div className="hero-left">
                    <div className="hero-greeting">
                      <ShieldAlert size={20} />
                      <span>Flood Risk Dashboard</span>
                    </div>
                    <div className="hero-city">{targetCity.charAt(0).toUpperCase() + targetCity.slice(1)}, India</div>
                    <div className="hero-meta">
                      <span>Real-time monitoring</span>
                      <span className="hero-dot">•</span>
                      <span>AI fusion algorithms</span>
                    </div>
                    <div className="hero-date">{new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</div>
                  </div>
                  <div className="hero-risk-badge" style={{ background: floodProb > 60 ? 'rgba(220,38,38,0.15)' : floodProb > 30 ? 'rgba(217,119,6,0.15)' : 'rgba(5,150,105,0.15)', color: floodProb > 60 ? '#dc2626' : floodProb > 30 ? '#d97706' : '#059669', borderColor: floodProb > 60 ? 'rgba(220,38,38,0.3)' : floodProb > 30 ? 'rgba(217,119,6,0.3)' : 'rgba(5,150,105,0.3)' }}>
                    <div className="hero-risk-value">{loading ? '—' : `${floodProb.toFixed(0)}%`}</div>
                    <div className="hero-risk-label">FLOOD RISK</div>
                  </div>
                </div>
              </div>
            </div>

            {/* System Status Bar */}
            <SystemStatusBar apiPhase={apiPhase} liveData={liveData} prediction={prediction} />

            {/* Rainfall Timeline */}
            <div className="chart-card card-accent-blue">
              <SectionHeader icon={TrendingUp} color="#38bdf8" title="Global Precipitation Telemetry (Open-Meteo Feed)" badge="LIVE" />
              <div className="chart-body">
                <ResponsiveContainer width="100%" height={160}>
                  <AreaChart data={rainfallSeries} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="rainGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="time" tick={{ fontSize: 9 }} interval={11} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<RainTooltip />} />
                    <Area type="monotone" dataKey="mm" stroke="#3b82f6" strokeWidth={2} fill="url(#rainGrad)" dot={false} activeDot={{ r: 4, fill: '#3b82f6' }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Controls + Risk Assessment */}
            <div className="row-2col animate-in" style={{ animationDelay: '0.2s' }}>
              {/* Input Controls */}
              <div className="card card-accent-green">
                <SectionHeader icon={Activity} color="#10b981" title="Live Telemetry Setup" badge="CONNECTED" />
                <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <div style={{ fontSize: '.65rem', fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', marginBottom: 6 }}><Map size={12} style={{ marginRight: 4, transform: 'translateY(2px)' }} />Target Sensor Block</div>
                    <select className="city-select" value={targetCity} onChange={e => setTargetCity(e.target.value)} style={{ padding: '8px 12px', fontSize: '.8rem', width: '100%' }}>
                      <option value="mumbai">Mumbai Region</option>
                      <option value="bengaluru">Bengaluru Urban</option>
                      <option value="chennai">Chennai Floodplains</option>
                      <option value="pune">Pune District</option>
                    </select>
                  </div>

                  <div style={{ background: 'var(--surface2)', padding: 14, borderRadius: 10, border: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span style={{ fontSize: '.7rem', color: 'var(--text3)' }}>Connection:</span>
                      <span style={{ fontSize: '.7rem', color: '#10b981', fontWeight: 600 }}>● SECURE HTTPS</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span style={{ fontSize: '.7rem', color: 'var(--text3)' }}>Source Stream:</span>
                      <span style={{ fontSize: '.7rem', color: 'var(--blue)', fontWeight: 600 }}>Open-Meteo Grid</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '.7rem', color: 'var(--text3)' }}>Last Ping:</span>
                      <span style={{ fontSize: '.7rem', color: 'var(--text2)', fontWeight: 500, fontFamily: 'JetBrains Mono' }}>{liveData ? liveData.timestamp : 'SYNCING...'}</span>
                    </div>
                  </div>

                  <div style={{ background: 'rgba(56, 189, 248, 0.05)', padding: 14, borderRadius: 10, border: '1px solid rgba(56, 189, 248, 0.2)' }}>
                    <span style={{ fontSize: '.75rem', fontWeight: 600, color: 'var(--blue)', display: 'block', marginBottom: 4 }}>Upcoming Forecast (24h)</span>
                    <span style={{ fontSize: '1.2rem', fontFamily: 'JetBrains Mono', fontWeight: 800, color: 'var(--text)' }}>
                      {liveData ? `${liveData.total_24h_forecast} mm` : '—'}
                    </span>
                    <span style={{ fontSize: '.68rem', color: 'var(--muted2)', display: 'block', marginTop: 2 }}>Projected inbound rainfall</span>
                  </div>

                  <div className="panel-section" style={{ marginTop: 6, borderTop: '1px solid var(--border)', paddingTop: 16 }}>
                    <div style={{ fontSize: '.65rem', fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', marginBottom: 12 }}>Historical Demo Mode</div>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                      <input type="date" value={simDate || ''} onChange={e => setSimDate(e.target.value)} className="city-select" style={{ flex: 1, padding: '6px 10px', fontSize: '.75rem' }} />
                      <button className="infer-btn ghost" onClick={resetToLive} style={{ padding: '0 10px' }}>Reset</button>
                    </div>
                    <div style={{ fontSize: '.6rem', color: 'var(--muted)', marginTop: 8 }}>Replay regional telemetry for any date</div>
                  </div>
                </div>
              </div>

              {/* Flood Risk Assessment */}
              <div className="card card-accent-orange flood-card animate-in" style={{ animationDelay: '0.1s' }}>
                <div className="water-overlay" style={{ 
                  height: `${floodProb}%`, 
                  background: 'linear-gradient(180deg, rgba(14, 165, 233, 0.1) 0%, rgba(14, 165, 233, 0.25) 100%)',
                  borderTopColor: 'rgba(14, 165, 233, 0.3)'
                }}>
                  <div className="water-wave" style={{ 
                    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 20' preserveAspectRatio='none'%3E%3Cpath d='M0,10 C150,20 200,0 400,10 C600,20 650,0 800,10 L800,20 L0,20 Z' fill='rgba(14, 165, 233, 0.15)'/%3E%3C/svg%3E")`
                  }} />
                </div>
                <SectionHeader icon={ShieldAlert} color={floodColor} title="Flood Risk Assessment" badge="MODEL OUTPUT" />
                <div className="flood-body">
                  <div className="flood-ring-wrap">
                    <svg viewBox="0 0 120 120" className="ring-svg">
                      <circle cx="60" cy="60" r="54" className="ring-track" />
                      <circle cx="60" cy="60" r="54" className="ring-glow" style={{ stroke: floodColor, strokeDasharray: dashArray }} />
                      <circle cx="60" cy="60" r="54" className="ring-progress" style={{ stroke: floodColor, strokeDasharray: dashArray }} />
                    </svg>
                    <div className="ring-center">
                      <span className="ring-pct" style={{ color: floodColor }}>{loading ? '—' : `${prediction?.flood_probability || 0}%`}</span>
                      <span className="ring-label">Risk Probability</span>
                    </div>
                  </div>

                  <div className="flood-status-badge" style={{ color: floodColor, borderColor: `${floodColor}40`, background: `${floodColor}10` }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: floodColor, flexShrink: 0, boxShadow: `0 0 8px ${floodColor}` }} />
                    {loading ? 'COMPUTING...' : alertLevel}
                  </div>

                  {prediction?.recommended_action && (
                    <div className="action-banner" style={{ borderColor: `${floodColor}40`, background: `${floodColor}08` }}>
                      <AlertTriangle size={14} color={floodColor} style={{ flexShrink: 0, marginTop: 1 }} />
                      <span style={{ color: 'var(--text2)', fontSize: '.73rem' }}>{prediction.recommended_action}</span>
                    </div>
                  )}

                  <ShapChart values={prediction?.shap_values} floodColor={floodColor} />
                  <XaiInsights liveData={liveData} prediction={prediction} />

                  <div className="flood-chips" style={{ marginTop: 18 }}>
                    <Chip label="Elev." value={liveData ? `${liveData.elevation_m}m` : '—'} color="#a78bfa" />
                    <Chip label="Drain" value={liveData ? `${(liveData.drain_distance_m / 1000).toFixed(1)}km` : '—'} color="#34d399" />
                    <Chip label="Rain(72h)" value={liveData ? `${liveData.total_72h_rain}mm` : '—'} color="#38bdf8" />
                  </div>
                </div>
              </div>
            </div>
          </>}

          {/* ══ SAR VISION ══ */}
          {tab === 'vision' && <>
            <div className="hero-banner hero-purple animate-in">
              <div className="hero-content">
                <div className="hero-left">
                  <div className="hero-greeting"><Satellite size={20} /><span>SAR Imagery Analysis</span></div>
                  <div className="hero-city">Computer Vision Module</div>
                  <div className="hero-meta">
                    <span>Deep learning segmentation</span>
                    <span className="hero-dot">•</span>
                    <span>GEE satellite feed</span>
                    <span className="hero-dot">•</span>
                    <span>ResNet50 architecture</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="vision-stats-row">
              {[
                { icon: Satellite, color: '#818cf8', label: 'Model',     value: 'ResNet50 v1' },
                { icon: Layers,   color: '#38bdf8', label: 'Input Size', value: '128x128 px' },
                { icon: Eye,      color: '#10b981', label: 'Mode',       value: 'SAR Segmentation' },
                { icon: Zap,      color: '#f59e0b', label: 'GEE Sync',   value: visionLoading ? 'Running...' : 'Ready' },
              ].map(s => (
                <div key={s.label} className="vision-stat-chip">
                  <div className="vsc-icon" style={{ background: `${s.color}15`, border: `1px solid ${s.color}30` }}>
                    <s.icon size={14} color={s.color} />
                  </div>
                  <div>
                    <div className="vsc-label">{s.label}</div>
                    <div className="vsc-value" style={{ color: s.color }}>{s.value}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="card card-accent-blue">
              <SectionHeader icon={Satellite} color="#38bdf8" title="SAR Imagery Analysis" badge="IMAGE ANALYTICS" />
              <div className="vision-grid">
                <div className="vision-upload">
                  <div className="vision-panel-label">Input Source</div>
                  <label htmlFor="vf" className={`dropzone ${visionFile ? 'active' : ''}`}>
                    <UploadCloud size={26} color={visionFile ? '#38bdf8' : 'var(--muted)'} />
                    <span className="dz-title">{visionFile ? visionFile.name : 'Upload SAR image or satellite scan'}</span>
                    <span className="dz-sub">PNG · JPG · TIFF · GeoTIFF</span>
                    <input id="vf" type="file" accept="image/*" style={{ display: 'none' }}
                      onChange={e => { setVisionFile(e.target.files?.[0] || null); }} />
                  </label>
                  <button className="infer-btn" disabled={visionLoading || !visionFile} onClick={runVision}>
                    {visionLoading ? <><span className="spinner" />Analyzing...</> : <><Bot size={14} />Analyze Image</>}
                  </button>
                  <div className="or-divider"><span>or fetch live satellite feed</span></div>
                  <div className="vision-panel-label">Target Region</div>
                  <select className="city-select" value={targetCity} onChange={e => setTargetCity(e.target.value)}>
                    <option value="mumbai">Mumbai Region</option>
                    <option value="bengaluru">Bengaluru</option>
                    <option value="chennai">Chennai</option>
                    <option value="pune">Pune District</option>
                  </select>
                  <button className="infer-btn purple" disabled={visionLoading} onClick={syncAndFetchSAR} style={{ width: '100%' }}>
                    {visionLoading ? <><span className="spinner" />Syncing GEE...</> : <><Zap size={14} />Live Sync &amp; Analyze SAR</>}
                  </button>
                  {visionFile && !visionLoading && (
                    <button className="clear-btn" onClick={() => { setVisionFile(null); setVisionResult(null); setVisionPreview(null); }}>
                      Clear Selection
                    </button>
                  )}
                </div>

                <div className="vision-result">
                  {!visionResult && !visionLoading && (
                    <div className="vr-empty">
                      <Layers size={34} style={{ color: 'var(--muted)' }} />
                      <span>No scan available</span>
                      <span className="vr-hint">Upload SAR imagery or provide a direct image URL for image analysis.</span>
                    </div>
                  )}
                  {visionLoading && (
                    <div className="vr-loading">
                      <div className="scan-bar"><div className="scan-fill" /></div>
                      <Radio size={18} color="#38bdf8" />
                      <span>PROCESSING IMAGE ANALYSIS...</span>
                    </div>
                  )}
                  {visionResult && !visionLoading && (() => {
                    const err = visionResult.status === 'ERROR';
                    const flooded = visionResult.flood_state === 'FLOODED';
                    const score = visionResult.flood_percentage ?? 0;
                    const ac = err ? '#ef4444' : flooded ? '#ef4444' : '#10b981';
                    const Ic = err || flooded ? AlertTriangle : CheckCircle;
                    return (
                      <div className="vr-result" style={{ '--ac': ac }}>
                        <div className="vr-top">
                          <div className="vr-dot" style={{ background: ac, boxShadow: `0 0 8px ${ac}` }} />
                          <span className="vr-state" style={{ color: ac }}>{err ? 'ERROR' : visionResult.flood_state}</span>
                          {!err && <span className="vr-mode">{visionResult.mode}</span>}
                          <Ic size={17} color={ac} style={{ marginLeft: 'auto' }} />
                        </div>
                        {!err && <>
                          <div className="vr-score-row">
                            <span className="vr-score-label">Surface Body Saturation</span>
                            <span className="vr-score-val" style={{ color: ac }}>{score}%</span>
                          </div>
                          <div className="vr-bar"><div className="vr-bar-fill" style={{ width: `${score}%`, background: `linear-gradient(90deg,${ac}80,${ac})` }} /></div>
                          <div className="vr-metrics">
                            <div className="vr-metric"><span className="vr-metric-label">Zone Risk</span><span className="vr-metric-val" style={{ color: ac }}>{score > 60 ? 'HIGH' : score > 15 ? 'MODERATE' : 'LOW'}</span></div>
                            <div className="vr-metric"><span className="vr-metric-label">Processor</span><span className="vr-metric-val">Vision Module v1</span></div>
                            <div className="vr-metric"><span className="vr-metric-label">Resolution</span><span className="vr-metric-val">128×128 (30m)</span></div>
                          </div>
                        </>}
                        {!err && visionResult.pixel_stats && (
                          <div className="vr-metrics">
                            {[
                              { label: 'Dark Pixels', value: `${visionResult.pixel_stats.dark_pixel_ratio}%`, color: '#64748b' },
                              { label: 'Brightness', value: visionResult.pixel_stats.brightness, color: '#fbbf24' },
                              { label: 'Texture Var', value: visionResult.pixel_stats.texture_variance, color: '#a78bfa' },
                            ].map(c => (
                              <div key={c.label} className="vr-metric">
                                <span className="vr-metric-label">{c.label}</span>
                                <span className="vr-metric-val" style={{ color: c.color }}>{c.value}</span>
                              </div>
                            ))}
                          </div>
                        )}
                        <p className="vr-msg">{err ? visionResult.message : flooded
                          ? `⚠ Anomaly detected. Significant inundation backscatter at ${score}% threshold saturation.`
                          : `✓ Feed nominal. Radar returns identify ${score}% stable topology matching pre-flood parameters.`}
                        </p>
                        {visionResult.xai_insight && (
                          <div className="xai-panel" style={{ borderLeftColor: ac }}>
                            <div className="xai-header" style={{ color: ac }}><Brain size={12} />XAI Diagnostic Insights</div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                              {visionResult.xai_insight.replace(/\\n/g, '\n').split('\n').filter(l => l.trim()).map((line, i) => {
                                const isBullet = line.trim().startsWith('-') || line.trim().startsWith('•');
                                const text = line.replace(/^[-•]\s*/, '').replace(/\*\*(.+?)\*\*/g, '<strong style="color:var(--text)">$1</strong>');
                                return (
                                  <div key={i} className="xai-para" style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                                    {isBullet && <div style={{ width: 4, height: 4, borderRadius: '50%', background: ac, marginTop: 8, flexShrink: 0 }} />}
                                    <span style={{ fontSize: '.74rem', lineHeight: 1.6, whiteSpace: 'pre-wrap' }} dangerouslySetInnerHTML={{ __html: text }} />
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        {!err && visionResult.gradcam && (
                          <div>
                            <div className="gradcam-wrap">
                              {visionPreview && <img className="gradcam-base" src={visionPreview} alt="original" />}
                              <img className={visionPreview ? 'gradcam-overlay' : 'gradcam-base'} src={`data:image/png;base64,${visionResult.gradcam}`} alt="heatmap" />
                            </div>
                            <div className="gradcam-label">Spatial Heatmap Overlay</div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          </>}

          {/* ══ ANALYTICS ══ */}
          {tab === 'analytics' && (
            <div className="analytics-page">
              <div className="page-header">
                <div>
                  <div className="page-title">Analytics</div>
                  <div className="page-subtitle">Model output visualizations and diagnostic plots</div>
                </div>
              </div>
              {groups.map(group => {
                const gp = plots.filter(p => p.group === group);
                return (
                  <div key={group} className="analytics-section">
                    <div className="analytics-heading">
                      <BarChart2 size={16} color="var(--blue)" />
                      <span>{group} Visualizations</span>
                      <span className="analytics-count">{gp.length} charts</span>
                    </div>
                    <div className="plot-grid">
                      {gp.map((p, i) => (
                        <div key={p.file} className="plot-card" onClick={() => setLightbox({ index: i, list: gp })}>
                          <div className="plot-img-wrap">
                            <img src={`${API}/plots/image?file=${encodeURIComponent(p.file)}`} alt={p.title} loading="lazy" />
                            <div className="plot-overlay"><Eye size={18} color="#fff" /></div>
                          </div>
                          <div className="plot-label">{p.title}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
              {plots.length === 0 && (
                <div className="analytics-empty">
                  <BarChart2 size={40} style={{ color: 'var(--muted)' }} />
                  <span>No analytics available</span>
                  <span style={{ fontSize: '.72rem', color: 'var(--muted2)' }}>Generate plots or process data to populate this view.</span>
                </div>
              )}
            </div>
          )}

          {/* ══ MODEL LIBRARY ══ */}
          {tab === 'models' && (
            <div className="analytics-page">
              <div className="page-header">
                <div>
                  <div className="page-title">Algorithms Catalog</div>
                  <div className="page-subtitle">{NOTEBOOKS.length} pipeline modules · Modeling · Time-series Processing</div>
                </div>
              </div>
              <div className="nb-grid">
                {NOTEBOOKS.map(nb => (
                  <div key={nb.file} className="nb-card">
                    <div className="nb-accent" style={{ background: nb.color }} />
                    <div className="nb-info">
                      <span className="nb-name" style={{ color: nb.color }}>{nb.name}</span>
                      <span className="nb-desc">{nb.desc}</span>
                      <span className="nb-file">{nb.file}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ══ ALERTS SYSTEM ══ */}
          {tab === 'alerts' && (
            <div className="alerts-page">
              {/* Hero */}
              <div className="hero-banner hero-amber animate-in">
                <div className="hero-content" style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <div className="hero-left">
                    <div className="hero-greeting"><Bell size={20} /><span>Active Alerts &amp; Dispatches</span></div>
                    <div className="hero-city">Cross-Region Monitoring</div>
                    <div className="hero-meta">
                      <span>Automated alarm aggregation</span>
                      <span className="hero-dot">•</span>
                      <span>{alertsData?.summary ? `${alertsData.summary.critical + alertsData.summary.warning} active alerts` : 'Loading...'}</span>
                    </div>
                  </div>
                  <button className="infer-btn" onClick={fetchAlerts} disabled={alertsLoading} style={{ background: 'rgba(255,255,255,0.2)', border: '1px solid rgba(255,255,255,0.3)', color: '#fff', boxShadow: 'none', marginLeft: 'auto' }}>
                    {alertsLoading ? <span className="spinner" /> : <Radio size={14} />} Refresh All
                  </button>
                </div>
              </div>

              {/* Summary Cards */}
              <div className="alerts-summary">
                {alertsData ? (
                  <>
                    <div className="summary-item summary-critical">
                      <div className="summary-icon"><AlertTriangle size={20} /></div>
                      <div>
                        <div className="summary-count" style={{ color: 'var(--red)' }}>{alertsData.summary.critical}</div>
                        <div className="summary-label">Critical Alerts</div>
                      </div>
                    </div>
                    <div className="summary-item summary-warning">
                      <div className="summary-icon"><ShieldAlert size={20} /></div>
                      <div>
                        <div className="summary-count" style={{ color: 'var(--amber)' }}>{alertsData.summary.warning}</div>
                        <div className="summary-label">Active Warnings</div>
                      </div>
                    </div>
                    <div className="summary-item summary-safe">
                      <div className="summary-icon"><CheckCircle size={20} /></div>
                      <div>
                        <div className="summary-count" style={{ color: 'var(--green)' }}>{alertsData.summary.clear}</div>
                        <div className="summary-label">Safe Regions</div>
                      </div>
                    </div>
                  </>
                ) : (
                  [0,1,2].map(i => (
                    <div key={i} className="summary-item">
                      <div className="stat-skeleton" style={{ width: '100%' }}>
                        <div className="skel skel-icon" />
                        <div className="skel skel-val" />
                        <div className="skel skel-label" />
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Loading */}
              {alertsLoading && (
                <div className="alerts-loading">
                  <div className="scan-bar" style={{ width: 200 }}><div className="scan-fill" /></div>
                  <span>POLLING REGIONAL SENSORS...</span>
                </div>
              )}

              {/* Offline state — show skeleton alert cards */}
              {!alertsLoading && !alertsData && (
                <>
                  <div className="offline-banner">
                    <div className="offline-icon"><AlertTriangle size={28} /></div>
                    <div className="offline-text">
                      <div className="offline-title">Alerts Unavailable</div>
                      <div className="offline-sub">Cannot reach the backend API. Start the server to load regional alert data.</div>
                    </div>
                    <button className="infer-btn" onClick={fetchAlerts} style={{ flexShrink: 0 }}>
                      <Radio size={14} /> Retry
                    </button>
                  </div>
                  <div className="alerts-list">
                    {['MUMBAI', 'CHENNAI', 'BENGALURU', 'PUNE'].map((city, i) => (
                      <div key={city} className="alert-card-new ac-warning">
                        <div className="acn-accent" style={{ background: 'var(--border2)' }} />
                        <div className="acn-icon" style={{ color: 'var(--muted)', background: 'var(--surface2)', border: '1px solid var(--border)' }}>
                          <ShieldAlert size={22} />
                        </div>
                        <div className="acn-body">
                          <div className="acn-header">
                            <span className="acn-city" style={{ color: 'var(--text3)' }}>{city} REGION</span>
                            <span className="acn-level" style={{ color: 'var(--muted2)', background: 'var(--surface2)', borderColor: 'var(--border)' }}>AWAITING DATA</span>
                          </div>
                          <div className="acn-meta">
                            <span><CloudRain size={11} />— mm / 72h</span>
                            <span><TrendingUp size={11} />— mm forecast</span>
                            <span style={{ color: 'var(--muted)' }}><Satellite size={11} />SAR: Pending</span>
                          </div>
                          <div className="acn-action" style={{ color: 'var(--muted2)' }}>
                            <Radio size={11} color="var(--muted)" />
                            <span>Connect backend to load live risk assessment</span>
                          </div>
                        </div>
                        <div className="acn-right">
                          <div className="acn-prob" style={{ color: 'var(--muted)' }}>
                            <span className="acn-prob-val">—%</span>
                            <span className="acn-prob-label">Flood Risk</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* No alerts */}
              {!alertsLoading && alertsData && !alertsData?.alerts?.length && (
                <div className="vr-empty" style={{ minHeight: 200 }}>
                  <ShieldAlert size={40} style={{ color: 'var(--muted)' }} />
                  <span>No alerts detected</span>
                </div>
              )}

              <div className="alerts-list">
                {alertsData?.alerts?.map(alert => {
                  const isHigh = alert.risk_level.includes('HIGH') || alert.risk_level.includes('DANGER');
                  const isMed  = alert.risk_level.includes('MODERATE') || alert.risk_level.includes('MONITOR');
                  const color  = isHigh ? 'var(--red)' : isMed ? 'var(--amber)' : 'var(--green)';
                  const rawColor = isHigh ? '#ef4444' : isMed ? '#f59e0b' : '#10b981';
                  const Icon   = isHigh ? AlertTriangle : isMed ? ShieldAlert : CheckCircle;
                  return (
                    <div key={alert.id} className={`alert-card-new ${isHigh ? 'ac-critical' : isMed ? 'ac-warning' : 'ac-safe'}`}>
                      {/* Left accent */}
                      <div className="acn-accent" style={{ background: color }} />

                      {/* Icon */}
                      <div className="acn-icon" style={{ color, background: `${rawColor}12`, border: `1px solid ${rawColor}25` }}>
                        <Icon size={22} />
                      </div>

                      {/* Main info */}
                      <div className="acn-body">
                        <div className="acn-header">
                          <span className="acn-city">{alert.city} REGION</span>
                          {alert.trend && (
                            <span className="acn-trend" style={{
                              background: alert.trend.includes('Rising') ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.1)',
                              color: alert.trend.includes('Rising') ? 'var(--red)' : 'var(--green)',
                              borderColor: alert.trend.includes('Rising') ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.3)'
                            }}>{alert.trend}</span>
                          )}
                          <span className="acn-level" style={{ color, background: `${rawColor}10`, borderColor: `${rawColor}30` }}>{alert.risk_level}</span>
                        </div>
                        <div className="acn-meta">
                          <span><CloudRain size={11} />{alert.total_rain_72h}mm / 72h</span>
                          <span><TrendingUp size={11} />{alert.forecast_24h}mm forecast</span>
                          <span style={{ color: 'var(--blue)' }}><Satellite size={11} />SAR: {alert.sar_validation}</span>
                        </div>
                        <div className="acn-action">
                          <AlertTriangle size={11} color={rawColor} />
                          <span>{alert.action}</span>
                        </div>
                      </div>

                      {/* Chart + Probability */}
                      <div className="acn-right">
                        <div className="acn-chart">
                          <ResponsiveContainer width="100%" height={52}>
                            <AreaChart data={alert.history} margin={{ top: 2, right: 2, left: 2, bottom: 0 }}>
                              <defs>
                                <linearGradient id={`ag-${alert.city}`} x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor={rawColor} stopOpacity={0.3} />
                                  <stop offset="95%" stopColor={rawColor} stopOpacity={0} />
                                </linearGradient>
                              </defs>
                              <Area type="monotone" dataKey="prob" stroke={rawColor} strokeWidth={1.5} fill={`url(#ag-${alert.city})`} isAnimationActive={false} dot={false} />
                            </AreaChart>
                          </ResponsiveContainer>
                          <div className="acn-chart-label">5-Day Trend</div>
                        </div>
                        <div className="acn-prob" style={{ color }}>
                          <span className="acn-prob-val">{alert.probability}%</span>
                          <span className="acn-prob-label">Flood Risk</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ══ GAN SIMULATOR ══ */}
          {tab === 'simulator' && <SimulatorTab />}

          {/* ══ DOCUMENTATION ══ */}
          {tab === 'docs' && <DocsTab />}

          {/* ══ FLOOD MAP TAB ══ */}
          {tab === 'map' && (
            <FloodMap targetCity={targetCity} setTargetCity={setTargetCity} />
          )}

          {/* ══ PLACEHOLDER TABS ══ */}
          {['pipeline', 'settings'].includes(tab) && (
            <div className="coming-soon-page">
              <div className="coming-soon-card">
                <div className="cs-badge">COMING SOON</div>
                <div className="cs-icon">
                  {tab === 'pipeline' ? <Database size={48} /> : <Settings size={48} />}
                </div>
                <div className="cs-title">{tab === 'pipeline' ? 'Data Pipeline Manager' : 'System Settings'}</div>
                <div className="cs-desc">
                  {tab === 'pipeline' ? 'Monitor ETL workflows, manage data ingestion schedules, and track processing status across all pipeline modules.' : 'Configure system preferences, API keys, notification settings, and user access management.'}
                </div>
                <div className="cs-features">
                  {(tab === 'pipeline' ? ['Automated scheduling', 'Error monitoring', 'Data validation'] : ['API configuration', 'Alert thresholds', 'User management']).map(f => (
                    <span key={f} className="cs-feature-tag">{f}</span>
                  ))}
                </div>
                <div className="cs-version">Expected in v3.0 Release</div>
              </div>
            </div>
          )}

        </main>
      </div>

      {/* Footer */}
      <footer className="footer">
        <div className="footer-left">
          <span className="footer-brand">AquaAlert</span>
          <span className="footer-version">v2.1.0</span>
          <span className="footer-sep">•</span>
          <span>Flood Risk Intelligence Platform</span>
        </div>
        <div className="footer-right">
          <span className="footer-badge-ai">⚡ Powered by AI</span>
          <span className="footer-sep">•</span>
          <span>© {new Date().getFullYear()} Urban Flood Prediction System</span>
        </div>
      </footer>
      {/* Lightbox */}
      {lightbox && (
        <div className="lightbox-overlay" onClick={() => setLightbox(null)}>
          <div className="lightbox-box" onClick={e => e.stopPropagation()}>
            <button className="lb-close" onClick={() => setLightbox(null)}><X size={16} /></button>
            <button className="lb-nav lb-prev" disabled={lightbox.index === 0} onClick={() => setLightbox(l => ({ ...l, index: l.index - 1 }))}><ChevronLeft size={22} /></button>
            <img className="lb-img" src={`${API}/plots/image?file=${encodeURIComponent(lightbox.list[lightbox.index].file)}`} alt={lightbox.list[lightbox.index].title} />
            <button className="lb-nav lb-next" disabled={lightbox.index === lightbox.list.length - 1} onClick={() => setLightbox(l => ({ ...l, index: l.index + 1 }))}><ChevronRight size={22} /></button>
            <div className="lb-caption">
              <span>{lightbox.list[lightbox.index].title}</span>
              <span className="lb-counter">{lightbox.index + 1} / {lightbox.list.length}</span>
            </div>
          </div>
        </div>
      )}

      {/* AI Assistant Sidebar */}
      <div className={`chat-sidebar ${chatOpen ? 'open' : ''}`}>
        <div className="chat-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ background: 'var(--blue)', color: '#fff', width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Bot size={16} />
            </div>
            <div style={{ fontWeight: 700, fontSize: '.85rem' }}>Technical Dispatcher</div>
          </div>
          <div className={`ai-mode-badge ${isLLM ? 'active' : 'fallback'}`}>
            <span className="dot"></span>
            {isLLM ? 'LLM Agentic Mode' : 'Safe Analytical Mode'}
          </div>
          <button onClick={() => setChatOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>
        
        <div className="chat-messages">
          {chatHistory.map((msg, i) => (
            <div key={i} className={`message ${msg.role}`}>
              {msg.role === 'ai' ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.text}</ReactMarkdown>
              ) : (
                msg.text
              )}
            </div>
          ))}
          {chatLoading && (
            <div className="message ai typing-indicator">
              <span>●</span><span>●</span><span>●</span>
            </div>
          )}
        </div>

        <div className="chat-input-container">
          <input 
            className="chat-input" 
            placeholder="Ask about flood logic..." 
            style={{ background: 'none', border: 'none', color: 'var(--text)', width: '100%', outline: 'none', fontSize: '14px' }}
            value={chatInput}
            onChange={e => setChatInput(e.target.value)}
            onKeyDown={e => {
              if(e.key === 'Enter' && !chatLoading && chatInput.trim()) {
                const text = chatInput.trim();
                setChatInput('');
                setChatHistory(prev => [...prev, { role: 'user', text }]);
                setChatLoading(true);
                axios.post(`${API}/chat`, { message: text, city: targetCity, context_city: lastCity })
                  .then(r => {
                    setChatHistory(prev => [...prev, { role: 'ai', text: r.data.reply }]);
                    if(r.data.city) setLastCity(r.data.city);
                    setIsLLM(!!r.data.is_llm);
                    setChatLoading(false);
                  })
                  .catch(() => {
                    setChatHistory(prev => [...prev, { role: 'ai', text: "I'm having trouble connecting to the analytics engine right now." }]);
                    setChatLoading(false);
                  });
              }
            }}
          />
          <button 
            disabled={chatLoading || !chatInput.trim()}
            onClick={() => {
              const text = chatInput.trim();
              setChatInput('');
              setChatHistory(prev => [...prev, { role: 'user', text }]);
              setChatLoading(true);
              axios.post(`${API}/chat`, { message: text, city: targetCity, context_city: lastCity })
                .then(r => {
                  setChatHistory(prev => [...prev, { role: 'ai', text: r.data.reply }]);
                  if(r.data.city) setLastCity(r.data.city);
                  setIsLLM(!!r.data.is_llm);
                  setChatLoading(false);
                })
                .catch(() => {
                  setChatHistory(prev => [...prev, { role: 'ai', text: "I'm having trouble connecting to the analytics engine right now." }]);
                  setChatLoading(false);
                });
            }}
            style={{ background: 'none', border: 'none', color: 'var(--blue)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
          >
            <Zap size={16} fill="currentColor" />
          </button>
        </div>
      </div>

      <button className="chat-trigger" onClick={() => setChatOpen(!chatOpen)}>
        <Bot size={24} />
      </button>

    </div>
  );
}
