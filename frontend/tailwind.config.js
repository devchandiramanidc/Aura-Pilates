/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        aura: {
          50: '#f8f7f4',
          100: '#f0ede6',
          200: '#e2ddd3',
          300: '#c9c0b1',
          400: '#a69882',
          500: '#8b7b65',
          600: '#6d5f4d',
          700: '#564b3d',
          800: '#3d352b',
          900: '#2a241d',
        },
        sage: {
          50: '#f2f5f0',
          100: '#e0e8da',
          200: '#c5d4b8',
          300: '#a3bc8f',
          400: '#7fa068',
          500: '#5f8347',
          600: '#4a6837',
          700: '#3b522d',
          800: '#324427',
          900: '#2b3a22',
        },
      },
      fontFamily: {
        sans: [
          'Plus Jakarta Sans',
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        serif: [
          'Cormorant Garamond',
          'Georgia',
          'Cambria',
          'Times New Roman',
          'serif',
        ],
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgba(42, 36, 29, 0.05)',
        soft: '0 8px 30px -12px rgba(42, 36, 29, 0.12)',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'scale(0.98)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'bounce-short': {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '60%': { opacity: '1', transform: 'translateY(-3px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.2s ease-out forwards',
        'slide-up': 'slide-up 0.25s ease-out forwards',
        'bounce-short': 'bounce-short 0.35s ease-out forwards',
      },
    },
  },
  plugins: [],
};
