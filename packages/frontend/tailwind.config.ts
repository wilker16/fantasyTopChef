import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Brand orange — kept identical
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
        // Override gray with warm stone-like values so every gray-* class
        // throughout the existing codebase becomes warmer automatically.
        gray: {
          50:  '#f8f6f3',
          100: '#f1ede7',
          200: '#e5ddd3',
          300: '#d1c7bc',
          400: '#b0a193',
          500: '#8a7d6f',
          600: '#6b6057',
          700: '#504840',
          800: '#342e29',
          900: '#1c1916',
          950: '#100e0b',
        },
        // Ink — for the dark navbar and accents
        ink: {
          DEFAULT: '#1c1916',
          soft:    '#4a4038',
          muted:   '#7a6f62',
          faint:   '#b0a093',
        },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans:    ['DM Sans', 'system-ui', 'sans-serif'],
        mono:    ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      letterSpacing: {
        display: '-0.04em',
        snug:    '-0.02em',
      },
      boxShadow: {
        card:       '0 1px 3px rgba(0,0,0,0.04), 0 4px 20px rgba(0,0,0,0.06)',
        'card-hover':'0 2px 8px rgba(0,0,0,0.08), 0 16px 40px rgba(0,0,0,0.10)',
        'brand-glow':'0 0 0 3px rgba(241,114,38,0.20)',
      },
    },
  },
  plugins: [],
} satisfies Config;
