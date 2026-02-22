/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        dark: {
          DEFAULT: '#0b0f14',
          card: '#121826',
          secondary: '#1a2233',
          border: '#2a3346',
        },
        redbus: '#E2231A',
      },
    },
  },
  plugins: [],
};
