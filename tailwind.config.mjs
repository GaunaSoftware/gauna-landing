import typography from '@tailwindcss/typography';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  theme: {
    extend: {
      colors: {
        // Paleta propia de Gauna (27/12/2026). Ninguna página usa los nombres ni los tonos de fábrica
        // de Tailwind: «bosque» es el verde de marca, «ambar» el acento, «tinta» los grises verdosos,
        // y «error» es solo para los avisos de los formularios.
        bosque: {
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
        ambar: {
          50: '#FBF6EA',
          100: '#F4E6C9',
          200: '#EBD3A0',
          300: '#F1C56F',
          400: '#DDA94A',
          500: '#C8891F',
          600: '#A86F14',
          700: '#7A5310',
          800: '#5F410D',
          900: '#45300B',
        },
        tinta: {
          50: '#F7F9F8',
          100: '#EDF2EF',
          200: '#DBE3DF',
          300: '#C3CFC9',
          400: '#93A29B',
          500: '#5F6E67',
          600: '#56625C',
          700: '#3C4743',
          800: '#23302B',
          900: '#0F1A16',
          950: '#08100D',
        },
        // Fondo oscuro de sección: verde hondo, no casi negro.
        'bosque-hondo': '#072E25',
        error: { fondo: '#FBEFEC', borde: '#E6BFB6', texto: '#7C2418' },
      },
      fontFamily: {
        sans: ['Onest Variable', 'Onest', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'display-xl': ['4.5rem', { lineHeight: '1.05', letterSpacing: '-0.022em' }],
        'display-lg': ['3.75rem', { lineHeight: '1.1', letterSpacing: '-0.02em' }],
        'display-md': ['3rem', { lineHeight: '1.15', letterSpacing: '-0.016em' }],
        'display-sm': ['2.25rem', { lineHeight: '1.2', letterSpacing: '-0.012em' }],
      },
      // Texto de los artículos (prose-tinta) con la paleta propia.
      typography: ({ theme }) => ({
        tinta: {
          css: {
            '--tw-prose-body': theme('colors.tinta.700'),
            '--tw-prose-headings': theme('colors.tinta.900'),
            '--tw-prose-lead': theme('colors.tinta.600'),
            '--tw-prose-links': theme('colors.bosque.700'),
            '--tw-prose-bold': theme('colors.tinta.900'),
            '--tw-prose-counters': theme('colors.tinta.600'),
            '--tw-prose-bullets': theme('colors.tinta.300'),
            '--tw-prose-hr': theme('colors.tinta.200'),
            '--tw-prose-quotes': theme('colors.tinta.900'),
            '--tw-prose-quote-borders': theme('colors.tinta.200'),
            '--tw-prose-captions': theme('colors.tinta.600'),
            '--tw-prose-code': theme('colors.tinta.900'),
            '--tw-prose-pre-code': theme('colors.tinta.200'),
            '--tw-prose-pre-bg': theme('colors.tinta.800'),
            '--tw-prose-th-borders': theme('colors.tinta.300'),
            '--tw-prose-td-borders': theme('colors.tinta.200'),
          },
        },
      }),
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
