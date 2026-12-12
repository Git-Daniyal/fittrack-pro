/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0D1712',
        surface: '#14231B',
        surfaceElevated: '#1A2C22',
        emeraldPrimary: '#2E9D63',
        emeraldBright: '#34D399',
        warmWhite: '#F4F7F5',
        sageMuted: '#9BB3A4',
        borderGreen: '#233B2E',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '18px',
      },
    },
  },
  plugins: [],
};
