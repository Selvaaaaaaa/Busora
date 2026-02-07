// Centralized config for API URLs and global constants

const API = import.meta.env.VITE_API_BASE_URL as string | undefined;

export const API_BASE_URL = API ? API.trim().replace(/\/$/, '') : '';

export const ADMIN_EMAIL = "selvaa71017@gmail.com";
export const EMAIL_SUBJECT_WELCOME = "Welcome to YatraOne Public Transport!";
// Add more as needed
