// Tailwind 3 se aplica desde PostCSS: la integración @astrojs/tailwind no admite Astro 6 ni posteriores.
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
