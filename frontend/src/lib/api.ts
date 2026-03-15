const API = import.meta.env.VITE_API_BASE_URL;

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
        `${API}/auth/refresh-token`,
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
  deleteAccount: async (userId: string, emailOtp: string, twofaOtp: string) => {
    const res = await api.post(`${API}/users/${userId}/delete-account`, { emailOtp, twofaOtp });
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
export const busLocationAPI = {
  getAllLocations: async () => {
    const res = await api.get(`${API}/bus-locations-realtime`);
    return res.data;
  },
  getLocation: async (busId: string) => {
    try {
      const res = await api.get(`${API}/bus-locations-realtime/${encodeURIComponent(busId)}`);
      return res.data;
    } catch {
      const all = await busLocationAPI.getAllLocations();
      return (all || []).find((entry: any) =>
        String(entry?.bus_id) === String(busId) ||
        String(entry?.id) === String(busId) ||
        String(entry?.busId) === String(busId) ||
        String(entry?.busNumber) === String(busId)
      ) || null;
    }
  },
};


export const userAPI = {
  getDrivers: async (): Promise<User[]> => {
    const res = await api.get(`${API}/users`);
    return (res.data || []).filter((u: any) => u.role === 'driver');
  },
};

export const routeAPI = {
  getRoutes: async (): Promise<any[]> => {
    const res = await api.get(`${API}/routes`);
    return res.data;
  },
  addRoute: async (route: any): Promise<any> => {
    const res = await api.post(`${API}/routes`, route);
    return res.data;
  },
  deleteRoute: async (routeId: string): Promise<any> => {
    const res = await api.delete(`${API}/routes/${routeId}`);
    return res.data;
  },
  updateRoute: async (routeId: string, route: any): Promise<any> => {
    const res = await api.patch(`${API}/routes/${routeId}`, route);
    return res.data;
  },
};


export const authAPI = {
  /**
   * Login user and return tokens and user info.
   */
  login: async (email: string, password: string): Promise<{ user: User; access_token: string; refresh_token: string }> => {
    const response = await api.post(`${API}/auth/login`, { email, password });
    return response.data;
  },

  /**
   * Register a new user.
   */
  register: async (userData: any): Promise<{ user: User; access_token: string; refresh_token: string }> => {
    const response = await api.post(`${API}/auth/register`, userData, {
      timeout: 30000,
    });
    return response.data;
  },

  /**
   * Send OTP for registration or password reset.
   */
  sendOtp: async (email: string, purpose: 'register' | 'forgot_password'): Promise<boolean> => {
    try {
      await api.post(`${API}/auth/send-otp`, { email, purpose });
      return true;  // <-- important
    } catch (error: any) {
      console.error("OTP API ERROR:", error);
      throw error;
    }
  },


  /**
   * Verify OTP for registration or password reset.
   */
  verifyOtp: async (email: string, otp: string, purpose: 'register' | 'forgot_password'): Promise<any> => {
    const res = await api.post(`${API}/auth/verify-otp`, { email, otp, purpose });


    if (!res.data.success) {
      throw new Error(res.data.message);
    }

    return res.data;
  },

  /**
   * Reset password using OTP.
   */
  resetPassword: async (email: string, otp: string, new_password: string): Promise<any> => {
    return await api.post(`${API}/auth/reset-password`, { email, otp, new_password });
  },

  /**
   * Logout user and clear local storage.
   */
  logout: async (): Promise<void> => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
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
  getBuses: async (): Promise<any[]> => {
    const res = await api.get(`${API}/buses`);
    return (res.data || []).map((bus: BusRecord) => cacheBusRecord(bus));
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
    return res.data;
  },
  updateBus: async (id: string, bus: any): Promise<any> => {
    const res = await api.patch(`${API}/buses/${id}`, bus);
    return res.data;
  },
  deleteBus: async (id: string): Promise<any> => {
    const res = await api.delete(`${API}/buses/${id}`);
    return res.data;
  },
  assignDriver: async (busId: string, driverId: string): Promise<any> => {
    const res = await api.post(`${API}/buses/${busId}/assign-driver`, null, { params: { driver_id: driverId } });
    return res.data;
  },
  assignRoute: async (busId: string, routeId: string): Promise<any> => {
    const res = await api.post(`${API}/buses/${busId}/assign-route`, null, { params: { route_id: routeId } });
    return res.data;
  },
  assignRoutes: async (busId: string, routeIds: string[]): Promise<any> => {
    const res = await api.post(`${API}/buses/${busId}/assign-routes`, { route_ids: routeIds });
    return res.data;
  },
  changeStatus: async (busId: string, status: string): Promise<any> => {
    const res = await api.post(`${API}/buses/${busId}/change-status`, null, { params: { status } });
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