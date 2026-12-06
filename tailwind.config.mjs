import typography from '@tailwindcss/typography';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  theme: {
    extend: {
      colors: {
        // Mantenemos la familia "teal" como nombre de clase para no romper el código existente,
        // pero los valores son los nuevos verdes oscuros armonizados con TransGest.
        teal: {
          50: '#F0F4F2',
          100: '#D9E5DF',
          200: '#B3CABF',
          300: '#8DAFA0',
          400: '#5C8A78',
          500: '#3F7361',
          600: '#2D6A4F',
          700: '#1A4035',
          800: '#13322B',
          900: '#0F2A22',
          950: '#091913',
        },
        amber: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          200: '#FDE68A',
          300: '#FCD34D',
          400: '#FBBF24',
          500: '#F59E0B',
          600: '#D97706',
          700: '#B45309',
          800: '#92400E',
          900: '#78350F',
        },
        // Rediseño 12/2026: grises verdosos (sin azul) a juego con el verde de marca.
        slate: {
          50: '#F7F9F8',
          100: '#EDF2EF',
          200: '#DBE3DF',
          300: '#C3CFC9',
          400: '#93A29B',
          500: '#6B7A73',
          600: '#56625C',
          700: '#3C4743',
          800: '#23302B',
          900: '#0F1A16',
          950: '#08100D',
        },
      },
      fontFamily: {
        sans: ['Onest Variable', 'Onest', 'Inter Variable', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      fontSize: {
        'display-xl': ['4.5rem', { lineHeight: '1.05', letterSpacing: '-0.03em' }],
        'display-lg': ['3.75rem', { lineHeight: '1.1', letterSpacing: '-0.03em' }],
        'display-md': ['3rem', { lineHeight: '1.15', letterSpacing: '-0.025em' }],
        'display-sm': ['2.25rem', { lineHeight: '1.2', letterSpacing: '-0.02em' }],
      },
      maxWidth: {
        'container': '1200px',
        'prose': '680px',
      },
      animation: {
        'fade-up': 'fade-up 0.6s ease-out',
        'fade-in': 'fade-in 0.4s ease-out',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
    },
  },
  plugins: [typography],
};
