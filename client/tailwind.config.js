/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        water: {
          50: '#eff9fc',
          100: '#d7f0f7',
          200: '#b3e0ef',
          300: '#7ecae3',
          400: '#42aad0',
          500: '#218cb5',
          600: '#167096',
          700: '#0d5c75',
          800: '#0f4c61',
          900: '#114052',
          950: '#072836',
        },
      },
      fontFamily: {
        sans: [
          '"Noto Sans Devanagari"',
          '"Plus Jakarta Sans"',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
