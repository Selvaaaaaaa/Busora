// Centralized config for API URLs and global constants

const API = import.meta.env.VITE_API_BASE_URL as string | undefined;
const FIREBASE_DB_URL = import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined;

export const API_BASE_URL = API ? API.trim().replace(/\/$/, '') : '';
export const WS_BASE_URL = API_BASE_URL
	? API_BASE_URL.replace(/\/api\/?$/, '').replace(/^http/, 'ws')
	: '';

// Use regional RTDB URL by default to avoid cross-region warning when env var is missing.
export const FIREBASE_DATABASE_URL = FIREBASE_DB_URL?.trim() || 'https://bustracking-46da8-default-rtdb.asia-southeast1.firebasedatabase.app/';

export const ADMIN_EMAIL = "selvaa71017@gmail.com";
export const EMAIL_SUBJECT_WELCOME = "Welcome to Busora Public Transport!";
// Add more as needed
