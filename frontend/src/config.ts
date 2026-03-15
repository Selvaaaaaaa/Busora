// Centralized config for API URLs and global constants

const API = import.meta.env.VITE_API_BASE_URL as string | undefined;
const WS = import.meta.env.VITE_WS_BASE_URL as string | undefined;
const ACTIVE_THRESHOLD = import.meta.env.VITE_BUS_ACTIVE_THRESHOLD_MS as string | undefined;
const FIREBASE_DB_URL = import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined;
const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
const GOOGLE_MAP_ID_VALUE = import.meta.env.VITE_GOOGLE_MAP_ID as string | undefined;

export const API_BASE_URL = API ? API.trim().replace(/\/$/, '') : '';
export const WS_BASE_URL = WS?.trim()
	? WS.trim().replace(/\/$/, '')
	: API_BASE_URL
		? API_BASE_URL.replace(/\/api\/?$/, '').replace(/^http/, 'ws')
		: '';
export const BUS_ACTIVE_THRESHOLD_MS = (() => {
	const parsed = Number(ACTIVE_THRESHOLD);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : 60_000;
})();

// Use regional RTDB URL by default to avoid cross-region warning when env var is missing.
export const FIREBASE_DATABASE_URL = FIREBASE_DB_URL?.trim() || 'https://bustracking-46da8-default-rtdb.asia-southeast1.firebasedatabase.app/';
export const GOOGLE_MAPS_API_KEY = GOOGLE_MAPS_KEY?.trim() || '';
export const GOOGLE_MAP_ID = GOOGLE_MAP_ID_VALUE?.trim() || '';

export const ADMIN_EMAIL = "selvaa71017@gmail.com";
export const EMAIL_SUBJECT_WELCOME = "Welcome to Busora Public Transport!";
// Add more as needed
