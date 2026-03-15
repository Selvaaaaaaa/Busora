import React from 'react';
import api from '../../lib/api';
import { useTranslation } from 'react-i18next';

const API = import.meta.env.VITE_API_BASE_URL;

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
    <div className="flex w-full max-w-md min-w-0 flex-col gap-3 rounded-2xl border border-dark-border bg-dark-card px-4 py-4 md:px-5 md:py-3">
      <div className="mb-1 flex w-full flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center bg-dark-secondary text-[#E2231A] rounded-full w-8 h-8 text-lg font-bold">
            <svg xmlns='http://www.w3.org/2000/svg' className='w-5 h-5 flex-shrink-0' fill='none' viewBox='0 0 24 24' stroke='currentColor'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M12 8v4l3 3' /></svg>
          </span>
          <span className="break-words text-lg font-extrabold tracking-tight text-white">{showData.eta}</span>
          {isLive && !showData.isOffline && (
            <span className="flex items-center ml-2">
              <span className="inline-block w-2 h-2 rounded-full bg-green-500 animate-pulse mr-1" title="Live"></span>
              <span className="text-xs text-emerald-400 font-semibold">{t('eta_card.live', 'Live')}</span>
            </span>
          )}
          {showData.isOffline && (
            <span className="flex items-center ml-2">
              <span className="inline-block w-2 h-2 rounded-full bg-yellow-500 mr-1" title="Offline"></span>
              <span className="text-xs text-amber-400 font-semibold">{t('eta_card.offline', 'Offline')}</span>
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-col items-start md:items-end">
          <span className="block text-xs text-[#6B6B6B] font-medium uppercase tracking-wider mb-1">{t('eta_card.bus', 'Bus')}</span>
          <span className="break-words text-base font-bold text-[#E2231A]">{showData.busNumber}</span>
          {showData.lastUpdate && (
            <span className="text-[10px] text-[#6B6B6B] mt-1">{t('eta_card.last_update', 'Updated')}: {new Date(showData.lastUpdate).toLocaleTimeString()}</span>
          )}
        </div>
      </div>
      <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col items-start rounded-xl bg-dark-secondary/20 p-3">
          <span className="block text-xs text-[#6B6B6B] font-medium uppercase tracking-wider mb-1">
            <svg xmlns='http://www.w3.org/2000/svg' className='w-4 h-4 text-[#E2231A] flex-shrink-0' fill='none' viewBox='0 0 24 24' stroke='currentColor'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M17 17l-5-5m0 0l-5-5m5 5V3' /></svg>
            {t('eta_card.next_stop', 'Next Stop')}
          </span>
          <span className="break-words text-sm font-semibold text-white md:text-base">{showData.nextStop || '-'}</span>
        </div>
        <div className="flex min-w-0 flex-col items-start rounded-xl bg-dark-secondary/20 p-3">
          <span className="block text-xs text-[#6B6B6B] font-medium uppercase tracking-wider mb-1">
            <svg xmlns='http://www.w3.org/2000/svg' className='w-4 h-4 text-[#E2231A] flex-shrink-0' fill='none' viewBox='0 0 24 24' stroke='currentColor'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M17.657 16.657A8 8 0 1112 4v4l4 2-4 2v4a8 8 0 005.657-1.343z' /></svg>
            {t('eta_card.location', 'Location')}
          </span>
          <span className="break-words text-sm font-semibold text-white md:text-base">{showData.location || '-'}</span>
        </div>
      </div>
      <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col items-start rounded-xl bg-dark-secondary/20 p-3">
          <span className="block text-xs text-[#6B6B6B] font-medium uppercase tracking-wider mb-1">
            <svg xmlns='http://www.w3.org/2000/svg' className='w-4 h-4 text-[#E2231A] flex-shrink-0' fill='none' viewBox='0 0 24 24' stroke='currentColor'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M13 16h-1v-4h-1m4 4h-1v-4h-1' /></svg>
            {t('eta_card.status', 'Status')}
          </span>
          <span className="break-words text-sm font-semibold text-white md:text-base">{showData.status}</span>
        </div>
        <div className="flex min-w-0 flex-col items-start rounded-xl bg-dark-secondary/20 p-3">
          <span className="block text-xs text-[#6B6B6B] font-medium uppercase tracking-wider mb-1">
            <svg xmlns='http://www.w3.org/2000/svg' className='w-4 h-4 text-[#E2231A] flex-shrink-0' fill='none' viewBox='0 0 24 24' stroke='currentColor'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M5 13l4 4L19 7' /></svg>
            {t('eta_card.driver', 'Driver')}
          </span>
          <span className="break-words text-sm font-semibold text-white md:text-base">{showData.driverName}</span>
        </div>
      </div>
      <div className="grid w-full grid-cols-1 gap-3">
        <div className="flex min-w-0 flex-col items-start rounded-xl bg-dark-secondary/20 p-3 md:items-center md:text-center">
          <span className="text-[#6B6B6B] text-xs flex items-center gap-1">
            <svg xmlns='http://www.w3.org/2000/svg' className='w-4 h-4 text-[#E2231A] flex-shrink-0' fill='none' viewBox='0 0 24 24' stroke='currentColor'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M13 16h-1v-4h-1m4 4h-1v-4h-1' /></svg>
            {t('eta_card.avg_speed', 'Avg Speed')}
          </span>
          <span className="break-words text-sm font-semibold text-white md:text-base">{showData.avgSpeed}</span>
        </div>
      </div>
    </div>
  );
};

export default EtaCard;
