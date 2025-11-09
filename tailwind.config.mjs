import typography from '@tailwindcss/typography';

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--pg-body)', 'Source Sans 3', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        heading: ['var(--pg-heading)', 'Montserrat', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      typography: (theme) => ({
        DEFAULT: {
          css: {
            color: theme('colors.neutral.800'),
            h1: { fontFamily: theme('fontFamily.heading').join(','), fontWeight: '700', letterSpacing: '0.005em' },
            h2: { fontFamily: theme('fontFamily.heading').join(','), fontWeight: '600' },
            h3: { fontFamily: theme('fontFamily.heading').join(','), fontWeight: '600' },
            strong: { fontWeight: '600' },
            'code::before': { content: '""' }, 'code::after': { content: '""' },
          },
        },
      }),
    },
  },
  plugins: [typography()],
};
