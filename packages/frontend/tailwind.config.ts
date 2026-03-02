import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fef7ee',
          100: '#fdedd8',
          200: '#fbd7af',
          300: '#f8ba7d',
          400: '#f49449',
          500: '#f17226',
          600: '#e25615',
          700: '#bb3f13',
          800: '#953318',
          900: '#792c16',
          950: '#421408',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
