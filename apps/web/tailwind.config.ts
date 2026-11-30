import type { Config } from 'tailwindcss';

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontSize: {
        xs: ['0.875rem', { lineHeight: '1.375rem' }],
        sm: ['1rem', { lineHeight: '1.5rem' }],
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', 'SFMono-Regular', 'Consolas', 'monospace'],
      },
      colors: {
        brand: 'rgb(var(--brand-rgb) / <alpha-value>)',
        success: 'rgb(var(--success-rgb) / <alpha-value>)',
        slate: {
          50: '#f3f7fd',
          100: '#eaf1fb',
          200: '#d7e3f2',
          300: '#b6c9e0',
          400: '#829bb9',
          500: 'rgb(var(--neutral-500-rgb) / <alpha-value>)',
          600: '#496383',
          700: '#334d6d',
          800: '#203a59',
          900: '#10243e',
          950: '#050c18',
        },
        zinc: {
          50: '#f4f8ff',
          100: '#edf5ff',
          200: '#d9e7f9',
          300: '#bdcfe7',
          400: '#98aecb',
          500: '#6d88ab',
          600: '#496588',
          700: '#2c4668',
          800: '#142a45',
          900: '#0c192c',
          950: '#050c18',
        },
        lumos: {
          bg: '#0c0d12',
          card: '#13141c',
          cardHover: '#181a24',
          subtle: '#1d1f2c',
          border: 'rgba(255, 255, 255, 0.08)',
          borderSubtle: 'rgba(255, 255, 255, 0.05)',
        },
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        subtle: '0 2px 8px -2px rgba(0, 0, 0, 0.25)',
      },
    },
  },
  plugins: [],
} satisfies Config;
