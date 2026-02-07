// Centralized config for API URLs and global constants

const envApiUrl = import.meta.env.VITE_API_URL as string | undefined;
const defaultApiUrl = 'http://127.0.0.1:8000/api';

console.log('VITE CHECK =>', envApiUrl || defaultApiUrl);

export const API_BASE_URL = (envApiUrl && envApiUrl.trim()) ? envApiUrl : defaultApiUrl;

export const ADMIN_EMAIL = "selvaa71017@gmail.com";
export const EMAIL_SUBJECT_WELCOME = "Welcome to YatraOne Public Transport!";
// Add more as needed
