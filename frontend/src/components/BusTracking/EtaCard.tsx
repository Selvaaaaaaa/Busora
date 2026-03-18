import React from 'react';
import api from '../../lib/api';
import { useTranslation } from 'react-i18next';
import { Activity, Check, Clock3, Gauge, MapPin, Navigation, User } from 'lucide-react';

const API = import.meta.env.VITE_API_BASE_URL;

function formatStatusLabel(status: string): string {
  if (!status) return '-';
  return status
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getStatusBadgeClass(status: string): string {
  const normalized = status.toLowerCase();
  if (normalized.includes('active') || normalized.includes('live') || normalized.includes('en route')) {
    return 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300';
  }
  if (normalized.includes('waiting') || normalized.includes('pending')) {
    return 'border-amber-500/30 bg-amber-500/15 text-amber-300';
  }
  if (normalized.includes('inactive') || normalized.includes('offline') || normalized.includes('not')) {
    return 'border-rose-500/30 bg-rose-500/15 text-rose-300';
  }
  return 'border-slate-500/30 bg-slate-500/15 text-slate-200';
}

interface EtaCardProps {
  eta: string;
  busNumber: string; // for display only
  busId: string; // document ID for lookups
  nextStop: string;
  location: string;
  status: string;
  driverName: string;
  avgSpeed: string;
  isLive?: boolean;
  lastUpdate?: string;
}

const EtaCard: React.FC<EtaCardProps> = ({ eta, busNumber, busId, nextStop, location, status, driverName, avgSpeed, isLive, lastUpdate }) => {
  // --- Offline cache logic ---
  const CACHE_KEY = `etacard_last_${busId}`;

  const formatLocation = (value: unknown): string => {
    if (typeof value === 'string') return value;
    if (value && typeof value === 'object') {
      const maybeAny = value as { name?: string; latitude?: number; longitude?: number };
      if (maybeAny.name) return maybeAny.name;
      if (typeof maybeAny.latitude === 'number' && typeof maybeAny.longitude === 'number') {
        return `${maybeAny.latitude}, ${maybeAny.longitude}`;
      }
    }
    return '';
  };
  const safeLocation = formatLocation(location);
  const safeNextStop = formatLocation(nextStop);

  // Save to cache whenever eta/location updates (and online)
  React.useEffect(() => {
    if (navigator.onLine && eta && safeLocation) {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ eta, location: safeLocation, nextStop: safeNextStop, status, driverName, avgSpeed, lastUpdate }));
    }
  }, [eta, safeLocation, safeNextStop, status, driverName, avgSpeed, lastUpdate, busId, CACHE_KEY]);

  // If offline, load from cache
  const [offlineData, setOfflineData] = React.useState<any>(null);
  React.useEffect(() => {
    function handleOffline() {
      try {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) setOfflineData(JSON.parse(cached));
      } catch { /* ignored */ }
    }
    function handleOnline() {
      setOfflineData(null);
    }
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    if (!navigator.onLine) handleOffline();
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [busId, CACHE_KEY]);
  const { t } = useTranslation();
  const [resolvedDriverName, setResolvedDriverName] = React.useState(driverName || t('eta_card.na', 'N/A'));
  const [resolvedEta, setResolvedEta] = React.useState(eta);
  const [resolvedAvgSpeed, setResolvedAvgSpeed] = React.useState(avgSpeed);
  const statusBadgeClass = getStatusBadgeClass(status);

  // Fetch driver name if not provided
  React.useEffect(() => {
    async function fetchDriver() {
      if (driverName && driverName !== t('eta_card.na', 'N/A')) {
        setResolvedDriverName(driverName);
        return;
      }
      // Use busId directly for lookups
      if (!busId) {
        setResolvedDriverName(t('eta_card.na', 'N/A'));
        return;
      }
      try {
        const busRes = await api.get(`${API}/buses/${busId}`);
        const busData = busRes.data;
        if (busData?.driver && busData.driver.name) {
          setResolvedDriverName(busData.driver.name);
        } else if (busData?.driverId) {
          const userRes = await api.get(`${API}/users/${busData.driverId}`);
          const user = userRes.data;
          if (user && (user.firstName || user.lastName)) {
            setResolvedDriverName(`${user.firstName || ''} ${user.lastName || ''}`.trim() || t('eta_card.na', 'N/A'));
          } else if (user && user.name) {
            setResolvedDriverName(user.name);
          } else {
            setResolvedDriverName(t('eta_card.na', 'N/A'));
          }
        } else {
          setResolvedDriverName(t('eta_card.na', 'N/A'));
        }
      } catch {
        setResolvedDriverName(t('eta_card.na', 'N/A'));
      }
    }
    fetchDriver();
  }, [driverName, busId, t]);

  // Fetch ETA and avgSpeed if not provided
  React.useEffect(() => {
    async function fetchEta() {
      if (eta !== 'N/A' && avgSpeed !== 'N/A') {
        setResolvedEta(eta);
        setResolvedAvgSpeed(avgSpeed);
        return;
      }
      // Use busId directly for lookups
      if (!busId) {
        setResolvedEta('N/A');
        setResolvedAvgSpeed('N/A');
        return;
      }
      try {
        const busRes = await api.get(`${API}/buses/${busId}`);
        const busData = busRes.data;
        if (busData && busData.currentLocation && busData.route) {
          const res = await api.post(`${API}/bus-eta`, {
            bus_lat: busData.currentLocation.latitude,
            bus_lon: busData.currentLocation.longitude,
            speed: busData.speed,
            route_id: busData.route,
          });
          if (res.data) {
            setResolvedEta(typeof res.data.eta_minutes !== 'undefined' && res.data.eta_minutes !== null ? res.data.eta_minutes + ' min' : 'N/A');
            setResolvedAvgSpeed(res.data.used_speed ? res.data.used_speed + ' km/h' : 'N/A');
          } else {
            setResolvedEta('N/A');
            setResolvedAvgSpeed('N/A');
          }
        } else {
          setResolvedEta('N/A');
          setResolvedAvgSpeed('N/A');
        }
      } catch {
        setResolvedEta('N/A');
        setResolvedAvgSpeed('N/A');
      }
    }
    fetchEta();
  }, [eta, avgSpeed, busId]);

  // Prefer live props, then offline cache
  const showData = navigator.onLine || !offlineData ? { eta: resolvedEta, busNumber, nextStop: safeNextStop, location: safeLocation, status, driverName: resolvedDriverName, avgSpeed: resolvedAvgSpeed, lastUpdate, isOffline: false } : { ...offlineData, isOffline: true };

  return (
    <div className="w-full min-w-0 rounded-3xl border border-white/10 bg-gradient-to-b from-[#1A1A1E] to-[#141417] p-4 shadow-[0_14px_40px_rgba(0,0,0,0.35)] backdrop-blur md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div className="min-w-0">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">{t('eta_card.eta', 'ETA')}</p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
              <Clock3 className="h-5 w-5" />
            </span>
            <span className="break-words text-2xl font-extrabold leading-none text-white">{showData.eta}</span>
            {isLive && !showData.isOffline && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {t('eta_card.live', 'Live')}
              </span>
            )}
            {showData.isOffline && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-300">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                {t('eta_card.offline', 'Offline')}
              </span>
            )}
          </div>
        </div>

        <div className="min-w-[92px] text-left md:text-right">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">{t('eta_card.bus', 'Bus')}</p>
          <p className="text-2xl font-black leading-none text-rose-400">{showData.busNumber || '-'}</p>
          {showData.lastUpdate && (
            <p className="mt-2 text-[11px] text-slate-400">{t('eta_card.last_update', 'Updated')}: {new Date(showData.lastUpdate).toLocaleTimeString()}</p>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#1f2026]/70 p-3.5">
          <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
            <Navigation className="h-4 w-4 text-rose-400" />
            {t('eta_card.next_stop', 'Next Stop')}
          </p>
          <p className="break-words text-sm font-semibold text-white md:text-base">{showData.nextStop || '-'}</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#1f2026]/70 p-3.5">
          <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
            <MapPin className="h-4 w-4 text-rose-400" />
            {t('eta_card.location', 'Location')}
          </p>
          <p className="break-words text-sm font-semibold text-white md:text-base">{showData.location || '-'}</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#1f2026]/70 p-3.5">
          <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
            <Activity className="h-4 w-4 text-rose-400" />
            {t('eta_card.status', 'Status')}
          </p>
          <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusBadgeClass}`}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {formatStatusLabel(showData.status)}
          </span>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#1f2026]/70 p-3.5">
          <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
            <User className="h-4 w-4 text-rose-400" />
            {t('eta_card.driver', 'Driver')}
          </p>
          <p className="break-words text-sm font-semibold text-white md:text-base">{showData.driverName || t('eta_card.na', 'N/A')}</p>
        </div>
      </div>

      <div className="mt-3 rounded-2xl border border-white/10 bg-[#1f2026]/70 p-3.5">
        <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
          <Gauge className="h-4 w-4 text-rose-400" />
          {t('eta_card.avg_speed', 'Avg Speed')}
        </p>
        <div className="flex items-center justify-between gap-2">
          <p className="text-base font-bold text-white">{showData.avgSpeed || '-'}</p>
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-500/30 bg-slate-500/15 px-2.5 py-1 text-[11px] font-semibold text-slate-300">
            <Check className="h-3.5 w-3.5" />
            {showData.isOffline ? t('eta_card.cached', 'Cached') : t('eta_card.tracking', 'Tracking')}
          </span>
        </div>
      </div>
    </div>
  );
};

export default EtaCard;
