import { API_BASE_URL as API } from '../config';
const AUTH = import.meta.env.VITE_SAME_ORIGIN_AUTH ? '/api/auth' : `${API}/auth`;

// Timetable API
export const timetableAPI = {
  /**
   * Upload timetable PDF (admin only). Always uploads as bus_timetable.pdf.
   * @param file File object (PDF)
   */
  uploadTimetable: async (file: File): Promise<any> => {
    const formData = new FormData();
    // The backend expects the file field to be named 'file'
    formData.append('file', file, 'bus_timetable.pdf');
    const response = await api.post(`${API}/timetable/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  /**
   * Get timetable PDF download/view URL. Returns the backend endpoint URL for the PDF.
   * You can use this URL in an <a> or <iframe>.
   */
  getTimetableUrl: (): string => {
    // This returns the backend endpoint, which redirects to Firebase Storage
    return `${API}/timetable/bus_timetable.pdf`;
  },
};
/**
 * Reverse Geocode API (calls backend proxy)
 */
export const reverseGeocodeAPI = {
  /**
   * Get address for given latitude and longitude.
   */
  getAddress: async (lat: number, lon: number) => {
    try {
      const res = await api.get(`${API}/reverse-geocode?lat=${lat}&lon=${lon}`);
      return res.data;
    } catch {
      return { display_name: `${lat}, ${lon}`, address: {} };
    }
  },
};

import axios from 'axios';
import { toast } from 'react-hot-toast';
import { User, Feedback, Notification, AdminAnalytics } from '../types';
import { MSG_SESSION_EXPIRED } from '../constants';
import { isTokenExpired, getCookie } from './utils';


// JWT utils moved to utils.ts


let isRefreshing = false;
let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (isRefreshing && refreshPromise) return refreshPromise;
  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      // Read CSRF token from cookie
      const csrfToken = getCookie('csrf_token');
      const res = await axios.post(
        `${AUTH}/refresh-token`,
        {},
        {
          headers: {
            'Content-Type': 'application/json',
            ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
          },
          withCredentials: true,
        }
      );
      const { access_token } = res.data;
      localStorage.setItem('access_token', access_token);
      isRefreshing = false;
      refreshPromise = null;
      return access_token;
    } catch (err) {
      isRefreshing = false;
      refreshPromise = null;
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('user');
      const error = err as any;
      const msg = error.response?.data?.detail || error.response?.data?.message || error.message || MSG_SESSION_EXPIRED;
      toast.error(msg);
      return null;
    }
  })();
  return refreshPromise;
}


// Axios instance with interceptors
const api = axios.create({
  baseURL: API,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});



// Request interceptor: add token, refresh if expired
api.interceptors.request.use(async (config) => {
  let token = localStorage.getItem('access_token');
  if (token && isTokenExpired(token)) {
    token = await refreshAccessToken();
  }
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});



// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const newToken = await refreshAccessToken();
      if (newToken) {
        originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
        return api(originalRequest);
      }
      // If refresh fails, handled in refreshAccessToken
    }
    return Promise.reject(error);
  }
);

const API_METRICS_ENABLED = import.meta.env.VITE_TRACKING_DEBUG === 'true';
const DEBUG_METRICS_INTERVAL_MS = 30000;

type ApiMetricsStore = {
  counters: Record<string, number>;
  timingsMs: Record<string, number>;
};

function getApiMetricsStore(): ApiMetricsStore {
  const root = window as any;
  if (!root.__busoraApiMetrics) {
    root.__busoraApiMetrics = { counters: {}, timingsMs: {} };
  }
  return root.__busoraApiMetrics as ApiMetricsStore;
}

function metricInc(name: string, amount = 1): void {
  const store = getApiMetricsStore();
  store.counters[name] = (store.counters[name] || 0) + amount;
}

function metricTiming(name: string, ms: number): void {
  const store = getApiMetricsStore();
  store.timingsMs[name] = ms;
}

function maybeLogMetricsSnapshot(): void {
  if (!API_METRICS_ENABLED) return;
  const store = getApiMetricsStore();
  const requestCount = store.counters['api.requests.total'] || 0;
  if (requestCount > 0 && requestCount % 25 === 0) {
    console.debug('[API metrics]', store);
  }
}

if (typeof window !== 'undefined' && API_METRICS_ENABLED) {
  const root = window as any;
  if (!root.__busoraMetricsTimerStarted) {
    root.__busoraMetricsTimerStarted = true;
    window.setInterval(() => {
      console.debug('[API metrics periodic]', getApiMetricsStore());
    }, DEBUG_METRICS_INTERVAL_MS);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withBackoff<T>(operation: () => Promise<T>, tag: string, maxAttempts = 4): Promise<T> {
  let attempt = 0;
  while (attempt < maxAttempts) {
    attempt += 1;
    metricInc('api.requests.total');
    metricInc(`api.requests.${tag}`);
    maybeLogMetricsSnapshot();

    const started = performance.now();
    try {
      const result = await operation();
      metricTiming(`api.timing.${tag}`, performance.now() - started);
      return result;
    } catch (error: any) {
      metricTiming(`api.timing.${tag}`, performance.now() - started);
      const status = error?.response?.status;
      const retriable = [429, 500, 502, 503, 504].includes(Number(status));
      if (!retriable || attempt >= maxAttempts) {
        throw error;
      }

      const retryAfterHeader = Number(error?.response?.headers?.['retry-after']);
      const retryAfterMs = Number.isFinite(retryAfterHeader) && retryAfterHeader > 0
        ? retryAfterHeader * 1000
        : 0;
      const baseDelay = Math.min(8000, 500 * Math.pow(2, attempt - 1));
      const jitter = Math.floor(Math.random() * 200);
      const delayMs = Math.max(baseDelay + jitter, retryAfterMs);

      metricInc('api.retries.total');
      metricInc(`api.retries.${tag}`);
      if (API_METRICS_ENABLED) {
        console.debug('[API retry backoff]', { tag, attempt, status, delayMs });
      }
      await sleep(delayMs);
    }
  }

  throw new Error('Unreachable retry state');
}

function extractListItems<T = any>(data: unknown): T[] {
  if (Array.isArray(data)) {
    return data as T[];
  }
  if (data && typeof data === 'object') {
    const maybeItems = (data as any).items;
    if (Array.isArray(maybeItems)) {
      return maybeItems as T[];
    }
  }
  return [];
}


export const userSettingsAPI = {
  sendDeleteAccountOtp: async (userId: string) => {
    const res = await api.post(`${API}/users/${userId}/delete-account/send-otp`);
    return res.data;
  },
  saveSettings: async (userId: string, settings: any) => {
    const res = await api.post(`${API}/users/${userId}/settings`, settings);
    return res.data;
  },
  loadSettings: async (userId: string) => {
    const res = await api.get(`${API}/users/${userId}/settings`);
    return res.data;
  },
  saveProfile: async (userId: string, profile: { firstName: string; lastName: string; email: string; language: string }) => {
    const res = await api.patch(`${API}/users/${userId}/profile`, profile);
    return res.data;
  },
  resetPassword: async (userId: string, currentPassword: string, newPassword: string) => {
    const res = await api.post(`${API}/users/${userId}/reset-password`, { currentPassword, newPassword });
    return res.data;
  },
  // Toggle 2FA
  toggle2FA: async (userId: string, enabled: boolean) => {
    const res = await api.post(`${API}/users/${userId}/2fa`, { enabled });
    return res.data;
  },
  // Update profile photo
  updateProfilePhoto: async (userId: string, photoUrl: string) => {
    const res = await api.patch(`${API}/users/${userId}/profile-photo`, { photoUrl });
    return res.data;
  },
  // Update phone number
  updatePhone: async (userId: string, phone: string) => {
    const res = await api.patch(`${API}/users/${userId}/phone`, { phone });
    return res.data;
  },
  // Update address/details
  updateDetails: async (userId: string, details: any) => {
    const res = await api.patch(`${API}/users/${userId}/details`, details);
    return res.data;
  },
  // Update notification preferences
  updateNotificationPreferences: async (userId: string, prefs: any) => {
    const res = await api.patch(`${API}/users/${userId}/notification-preferences`, prefs);
    return res.data;
  },
  // Get activity log
  getActivityLog: async (userId: string) => {
    const res = await api.get(`${API}/users/${userId}/activity-log`);
    return res.data;
  },
  // Delete account (with OTPs)
  deleteAccount: async (userId: string, emailOtp: string, currentPassword: string) => {
    const res = await api.post(`${API}/users/${userId}/delete-account`, { emailOtp, currentPassword });
    return res.data;
  },
  // Delete account (with current password)
  deleteAccountWithPassword: async (userId: string, currentPassword: string) => {
    const res = await api.post(`${API}/users/${userId}/delete-account/password`, { currentPassword });
    return res.data;
  },
};
// User SOS/Incident API
export const sosAPI = {
  sendSOS: async (data: { user_id: string; message?: string }) => {
    const res = await api.post(`${API}/sos`, data);
    return res.data;
  },
  sendIncident: async (formData: FormData) => {
    const res = await api.post(`${API}/incident`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
    return res.data;
  },
};
// User Dashboard Analytics API
export const userDashboardAnalyticsAPI = {
  getAnalytics: async () => {
    // Get user from localStorage (assumes user object is stored after login)
    const userStr = localStorage.getItem('user');
    if (!userStr) throw new Error('User not logged in');
    let user: any = null;
    try {
      user = JSON.parse(userStr);
    } catch {
      throw new Error('User not logged in');
    }
    const userId = user?.id;
    if (!userId) throw new Error('User not logged in');
    const res = await api.get(`${API}/user-dashboard-analytics?user_id=${encodeURIComponent(userId)}`);
    return res.data;
  },
};
// Get all bus locations from realtime database
let busLocationsCache: { ts: number; limit: number; key: string; data: any[] } | null = null;
const busLocationsInflight = new Map<string, Promise<any[]>>();
const singleBusInflight = new Map<string, Promise<any | null>>();
const BUS_LOCATIONS_TTL_MS = 4000;
const BUS_LOCATIONS_MIN_INTERVAL_MS = 1500;
let lastBusLocationsFetchMs = 0;

export const busLocationAPI = {
  getAllLocations: async (options?: { forceRefresh?: boolean; maxResults?: number; busIds?: string[] }) => {
    const forceRefresh = Boolean(options?.forceRefresh);
    const maxResults = Math.max(1, Math.min(200, Number(options?.maxResults || 50)));
    const normalizedBusIds = (options?.busIds || []).map((id) => String(id || '').trim()).filter(Boolean).sort();
    const busIdsParam = normalizedBusIds.join(',');
    const requestKey = `${maxResults}|${busIdsParam}`;
    const now = Date.now();

    if (!forceRefresh && busLocationsCache && busLocationsCache.limit === maxResults && busLocationsCache.key === requestKey) {
      if ((now - busLocationsCache.ts) < BUS_LOCATIONS_TTL_MS) {
        metricInc('bus_locations.cache.hit');
        return busLocationsCache.data;
      }
      if ((now - lastBusLocationsFetchMs) < BUS_LOCATIONS_MIN_INTERVAL_MS) {
        metricInc('bus_locations.rate_limited.return_cache');
        return busLocationsCache.data;
      }
    }

    const inflightKey = `all_${requestKey}`;
    if (busLocationsInflight.has(inflightKey)) {
      metricInc('bus_locations.inflight.shared');
      return busLocationsInflight.get(inflightKey)!;
    }

    metricInc('bus_locations.cache.miss');
    lastBusLocationsFetchMs = now;
    const request = withBackoff(
      async () => {
        const res = await api.get(`${API}/bus-locations-realtime`, {
          params: {
            limit: maxResults,
            bus_ids: busIdsParam || undefined,
          }
        });
        const data = extractListItems<any>(res.data);
        busLocationsCache = { ts: Date.now(), limit: maxResults, key: requestKey, data };
        return data;
      },
      'bus_locations.get_all',
      4
    ).finally(() => {
      busLocationsInflight.delete(inflightKey);
    });

    busLocationsInflight.set(inflightKey, request);
    return request;
  },
  getLocation: async (busId: string) => {
    const normalizedBusId = String(busId || '').trim();
    if (!normalizedBusId) {
      return null;
    }

    if (singleBusInflight.has(normalizedBusId)) {
      metricInc('bus_locations.single.inflight.shared');
      return singleBusInflight.get(normalizedBusId)!;
    }

    const request = withBackoff(
      async () => {
        const res = await api.get(`${API}/bus-locations-realtime/${encodeURIComponent(normalizedBusId)}`);
        return res.data;
      },
      'bus_locations.get_one',
      3
    ).catch(async (error: any) => {
      if (error?.response?.status === 404 && busLocationsCache?.data) {
        metricInc('bus_locations.single.fallback.cache_scan');
        const fromCache = busLocationsCache.data.find((entry: any) =>
          String(entry?.bus_id) === normalizedBusId ||
          String(entry?.id) === normalizedBusId
        );
        return fromCache || null;
      }
      throw error;
    }).finally(() => {
      singleBusInflight.delete(normalizedBusId);
    });

    singleBusInflight.set(normalizedBusId, request);
    return request;
  },
};


export const userAPI = {
  listUsers: async (): Promise<User[]> => {
    const users: User[] = [];
    const limit = 100;
    for (;;) {
      const { data } = await api.get<User[]>(API + '/users', { params: { skip: users.length, limit } });
      users.push(...data);
      if (data.length < limit) return users;
    }
  },
  getDrivers: async (): Promise<User[]> => (await userAPI.listUsers()).filter(user => user.role === 'driver'),
};

export const routeAPI = {
  getRoutes: async (options?: { forceRefresh?: boolean; maxResults?: number }): Promise<any[]> => {
    const cacheKey = 'busora_routes_cache_v1';
    const cacheTtlMs = 60 * 1000;
    const forceRefresh = Boolean(options?.forceRefresh);
    const maxResults = Math.max(1, Math.min(200, Number(options?.maxResults || 50)));
    const inflightKey = `${cacheKey}_${maxResults}`;
    const inflightStore = (window as any).__busoraRoutesInflight || ((window as any).__busoraRoutesInflight = {});

    if (!forceRefresh) {
      try {
        const raw = localStorage.getItem(`${cacheKey}_${maxResults}`);
        if (raw) {
          const parsed = JSON.parse(raw) as { ts?: number; data?: any[] };
          if (Array.isArray(parsed?.data) && typeof parsed?.ts === 'number' && (Date.now() - parsed.ts) < cacheTtlMs) {
            metricInc('routes.cache.hit');
            return parsed.data;
          }
        }
      } catch {
        // Ignore malformed cache payloads.
      }
    }

    if (inflightStore[inflightKey]) {
      metricInc('routes.inflight.shared');
      return inflightStore[inflightKey];
    }

    metricInc('routes.cache.miss');
    inflightStore[inflightKey] = withBackoff(
      async () => {
        const res = await api.get(`${API}/routes`, { params: { limit: maxResults } });
        const data = extractListItems<any>(res.data);
        try {
          localStorage.setItem(`${cacheKey}_${maxResults}`, JSON.stringify({ ts: Date.now(), data }));
        } catch {
          // Ignore storage write failures.
        }
        return data;
      },
      'routes.get_all',
      3
    ).finally(() => {
      delete inflightStore[inflightKey];
    });

    return inflightStore[inflightKey];
  },
  addRoute: async (route: any): Promise<any> => {
    const res = await api.post(`${API}/routes`, route);
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith('busora_routes_cache_v1_')) {
        localStorage.removeItem(key);
      }
    });
    return res.data;
  },
  deleteRoute: async (routeId: string): Promise<any> => {
    const res = await api.delete(`${API}/routes/${routeId}`);
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith('busora_routes_cache_v1_')) {
        localStorage.removeItem(key);
      }
    });
    return res.data;
  },
  updateRoute: async (routeId: string, route: any): Promise<any> => {
    const res = await api.patch(`${API}/routes/${routeId}`, route);
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith('busora_routes_cache_v1_')) {
        localStorage.removeItem(key);
      }
    });
    return res.data;
  },
};


export const authAPI = {
  /**
   * Login user and return tokens and user info.
   */
  login: async (email: string, password: string, code?: string): Promise<{ user: User; access_token: string }> => {
    const response = await axios.post(`${AUTH}/login`, {
      email, password, second_factor_code: code, cookie_session: true,
    }, { withCredentials: true, timeout: 10000 });
    return response.data;
  },

  /**
   * Register a new user.
   */
  register: async (userData: any): Promise<{ user: User; access_token: string }> => {
    const response = await axios.post(`${AUTH}/register`, { ...userData, cookie_session: true }, {
      withCredentials: true,
      timeout: 30000,
    });
    return response.data;
  },

  /**
   * Send OTP for registration or password reset.
   */
  sendOtp: async (email: string, purpose: 'register' | 'forgot_password'): Promise<boolean> => {
    try {
      await axios.post(`${AUTH}/send-otp`, { email, purpose });
      return true;  // <-- important
    } catch (error: any) {
      console.error("OTP API ERROR:", error);
      throw error;
    }
  },


  /**
   * Verify OTP for registration or password reset.
   */
  verifyOtp: async (email: string, otp: string, purpose: 'register' | 'forgot_password'): Promise<{ success: boolean; message: string; registration_proof?: string }> => {
    const res = await axios.post(`${AUTH}/verify-otp`, { email, otp, purpose });


    if (!res.data.success) {
      throw new Error(res.data.message);
    }

    return res.data;
  },

  /**
   * Reset password using OTP.
   */
  resetPassword: async (email: string, otp: string, new_password: string): Promise<any> => {
    return await axios.post(`${AUTH}/reset-password`, { email, otp, new_password });
  },

  /**
   * Revoke the refresh session on the server.
   */
  logout: async (): Promise<void> => {
    const csrf = getCookie('csrf_token');
    await axios.post(`${AUTH}/logout`, {}, {
      withCredentials: true,
      timeout: 10000,
      headers: csrf ? { 'X-CSRF-Token': csrf } : {},
    });
  },

  refreshToken: refreshAccessToken,
};

type BusRecord = {
  id?: string;
  busNumber?: unknown;
  number?: unknown;
  [key: string]: unknown;
};

const busCache = new Map<string, any>();
const busesListCache = new Map<string, { ts: number; data: any[] }>();
const busesListInflight = new Map<string, Promise<any[]>>();
const BUSES_LIST_TTL_MS = 20 * 1000;

function normalizeBusRecord<T extends BusRecord>(bus: T): T & { busNumber: string; number: string } {
  const busNumber = [bus?.busNumber, bus?.number]
    .map((value) => (typeof value === 'string' ? value.trim() : String(value || '').trim()))
    .find(Boolean) || '';

  return {
    ...bus,
    busNumber,
    number: busNumber,
  };
}

function cacheBusRecord<T extends BusRecord>(bus: T): T & { busNumber: string; number: string } {
  const normalized = normalizeBusRecord(bus);
  if (normalized.id) {
    busCache.set(String(normalized.id), normalized);
  }
  return normalized;
}

// Bus API
export const busAPI = {
  getAdminBuses: async () => (await api.get(API + '/admin/buses')).data,
  getBuses: async (options?: { forceRefresh?: boolean; maxResults?: number; status?: string; routeId?: string }): Promise<any[]> => {
    const forceRefresh = Boolean(options?.forceRefresh);
    const maxResults = Math.max(1, Math.min(200, Number(options?.maxResults || 50)));
    const status = options?.status?.trim() || '';
    const routeId = options?.routeId?.trim() || '';
    const cacheKey = `${maxResults}|${status}|${routeId}`;

    if (!forceRefresh) {
      const cached = busesListCache.get(cacheKey);
      if (cached && Date.now() - cached.ts < BUSES_LIST_TTL_MS) {
        metricInc('buses.cache.hit');
        return cached.data;
      }
    }

    if (busesListInflight.has(cacheKey)) {
      metricInc('buses.inflight.shared');
      return busesListInflight.get(cacheKey)!;
    }

    metricInc('buses.cache.miss');
    const request = withBackoff(
      async () => {
        const res = await api.get(`${API}/buses`, {
          params: {
            limit: maxResults,
            status: status || undefined,
            route_id: routeId || undefined,
          },
        });
        const buses = extractListItems<BusRecord>(res.data).map((bus: BusRecord) => cacheBusRecord(bus));
        busesListCache.set(cacheKey, { ts: Date.now(), data: buses });
        return buses;
      },
      'buses.get_all',
      3,
    ).finally(() => {
      busesListInflight.delete(cacheKey);
    });

    busesListInflight.set(cacheKey, request);
    return request;
  },
  getBus: async (id: string): Promise<any> => {
    const cached = busCache.get(String(id));
    if (cached) {
      return cached;
    }
    const res = await api.get(`${API}/buses/${id}`);
    return cacheBusRecord(res.data || { id });
  },
  addBus: async (bus: any): Promise<any> => {
    const res = await api.post(`${API}/buses`, bus);
    busesListCache.clear();
    return res.data;
  },
  updateBus: async (id: string, bus: any): Promise<any> => {
    const res = await api.patch(`${API}/buses/${id}`, bus);
    busesListCache.clear();
    busCache.delete(String(id));
    return res.data;
  },
  deleteBus: async (id: string): Promise<any> => {
    const res = await api.delete(`${API}/buses/${id}`);
    busesListCache.clear();
    busCache.delete(String(id));
    return res.data;
  },
  assignDriver: async (busId: string, driverId: string): Promise<any> => {
    const res = await api.post(`${API}/buses/${busId}/assign-driver`, null, { params: { driver_id: driverId } });
    busesListCache.clear();
    busCache.delete(String(busId));
    return res.data;
  },
  assignRoute: async (busId: string, routeId: string): Promise<any> => {
    const res = await api.post(`${API}/buses/${busId}/assign-route`, null, { params: { route_id: routeId } });
    return res.data;
  },
  assignRoutes: async (busId: string, routeIds: string[]): Promise<any> => {
    const res = await api.post(`${API}/buses/${busId}/assign-routes`, { route_ids: routeIds });
    busesListCache.clear();
    busCache.delete(String(busId));
    return res.data;
  },
  changeStatus: async (busId: string, status: string): Promise<any> => {
    const res = await api.post(`${API}/buses/${busId}/change-status`, null, { params: { status } });
    busesListCache.clear();
    busCache.delete(String(busId));
    return res.data;
  },
};

// Feedback API
import type { FeedbackForm } from '../types';

export const feedbackAPI = {
  submitFeedback: async (feedback: FeedbackForm) => {
    const response = await api.post(`${API}/feedback`, feedback);
    return response.data;
  },

  getFeedback: async (userId?: string): Promise<Feedback[]> => {
    // If userId is provided, filter by user; else return all (admin)
    const response = await api.get(`${API}/feedback`, userId ? { params: { user_id: userId } } : undefined);
    return response.data;
  },

  updateFeedbackStatus: async (id: string, status: string) => {
    const response = await api.patch(`${API}/feedback/${id}/status`, { status });
    return response.data;
  },

  deleteFeedback: async (id: string) => {
    const response = await api.delete(`${API}/feedback/${id}`);
    return response.data;
  },
};

// Lost & Found API
export const lostFoundAPI = {
  // Report a lost/found item (user)
  reportItem: async (item: Omit<import('../types').LostFoundItem, 'id' | 'dateReported'>): Promise<import('../types').LostFoundItem> => {
    const response = await api.post(`${API}/lostfound`, item);
    return response.data;
  },

  // Get all lost/found items (admin)
  getItems: async (): Promise<import('../types').LostFoundItem[]> => {
    const response = await api.get(`${API}/lostfound`);
    return response.data;
  },

  // Update item status (admin)
  updateItemStatus: async (id: string, status: 'open' | 'matched' | 'returned' | 'closed'): Promise<import('../types').LostFoundItem> => {
    const response = await api.patch(`${API}/lostfound/${id}/status`, { status });
    return response.data;
  },

  // Delete item (admin)
  deleteItem: async (id: string): Promise<void> => {
    await api.delete(`${API}/lostfound/${id}`);
  },
};

// Notifications API
export const notificationAPI = {
  // Fetch notifications from Firebase Realtime DB REST API (read-only, for fallback/testing)
  // For real-time, use useRealtimeNotifications hook
  getNotifications: async (userType: string, userId: string): Promise<Notification[]> => {
    // This is a fallback for SSR or admin tools; for UI, use the real-time hook
    const url = `${API}/notifications/list`;
    const res = await api.post(url, { user_type: userType, user_id: userId });
    return res.data.notifications || [];
  },

  send: async (userType: string, userId: string, notification: Partial<Notification>) => {
    const url = `${API}/notifications/send`;
    const res = await api.post(url, { user_type: userType, user_id: userId, notification });
    return res.data;
  },

  markAsRead: async (userType: string, userId: string, notificationId: string): Promise<void> => {
    const url = `${API}/notifications/mark-read`;
    await api.post(url, { user_type: userType, user_id: userId, notification_id: notificationId });
  },

  markAllAsRead: async (userType: string, userId: string): Promise<void> => {
    const url = `${API}/notifications/mark-all-read`;
    await api.post(url, { user_type: userType, user_id: userId });
  },

  // Delete a notification (new)
  deleteNotification: async (userType: string, userId: string, notificationId: string): Promise<void> => {
    // Adjust the endpoint as per your backend
    const url = `${API}/notifications/delete`;
    await api.post(url, { user_type: userType, user_id: userId, notification_id: notificationId });
  },
};

// Admin API
export const adminAPI = {
  getAnalytics: async (): Promise<AdminAnalytics> => {
    const response = await api.get(`${API}/analytics`);
    return response.data;
  },

  getUsers: async (): Promise<User[]> => {
    await new Promise(resolve => setTimeout(resolve, 800));
    return [];
  },

  updateUserStatus: async (): Promise<void> => {
    await new Promise(resolve => setTimeout(resolve, 600));
  },
};

// SOS and Incident Reports API
export const adminSOSAPI = {
  getSOSReports: async () => {
    const res = await api.get(`${API}/sos-reports`);
    return res.data;
  },
  updateSOSReport: async (id: string, status: string) => {
    const res = await api.patch(`${API}/sos-reports/${id}?status=${encodeURIComponent(status)}`);
    return res.data;
  },
  deleteSOSReport: async (id: string) => {
    const res = await api.delete(`${API}/sos-reports/${id}`);
    return res.data;
  },
  getIncidentReports: async () => {
    const res = await api.get(`${API}/incident-reports`);
    return res.data;
  },
  updateIncidentReport: async (id: string, status: string) => {
    const res = await api.patch(`${API}/incident-reports/${id}?status=${encodeURIComponent(status)}`);
    return res.data;
  },
  deleteIncidentReport: async (id: string) => {
    const res = await api.delete(`${API}/incident-reports/${id}`);
    return res.data;
  },
};

export default api;
