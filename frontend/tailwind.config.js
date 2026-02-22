/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        dark: {
          DEFAULT: '#0D0D0D',
          card: '#1A1A1A',
          secondary: '#242424',
          border: '#2E2E2E',
        },
        redbus: '#E2231A',
      },
    },
  },
  plugins: [],
};
