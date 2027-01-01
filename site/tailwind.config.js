/** @type {import('tailwindcss').Config} */
import defaultTheme from 'tailwindcss/defaultTheme';

/**
 * Warm archival palette: paper tones for background and cards, ink for text,
 * moss green for primary actions and links, rust for uncertainty labels, and
 * gold/sage to badge the two family trees. Fonts are system stacks only —
 * no external font loading (PRIVACY.md: nothing phones home).
 */
export default {
  content: ['./index.html', './src/**/*.{vue,js}'],
  theme: {
    extend: {
      fontFamily: {
        serif: [
          '"Iowan Old Style"',
          '"Palatino Linotype"',
          'Palatino',
          'Georgia',
          '"Times New Roman"',
          ...defaultTheme.fontFamily.serif,
        ],
      },
      colors: {
        paper: {
          50: '#faf7ef',
          100: '#f3ecdc',
          200: '#e7dcc3',
          300: '#d8c9a6',
        },
        ink: {
          500: '#6b6353',
          700: '#453e33',
          900: '#2a251d',
        },
        moss: {
          100: '#e6ecd8',
          200: '#cdd8b8',
          600: '#4c6b35',
          700: '#3f5a2c',
          800: '#334823',
        },
        rust: {
          100: '#f3e2d7',
          700: '#93401f',
          800: '#7c3518',
        },
        gold: {
          100: '#f0e4bd',
          200: '#e5d29a',
          800: '#7a5f16',
        },
        sage: {
          100: '#e2e6d4',
          200: '#c8d1b1',
          800: '#55603c',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgb(42 37 29 / 0.06), 0 4px 12px rgb(42 37 29 / 0.05)',
      },
    },
  },
  plugins: [],
};
