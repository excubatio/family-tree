/** @type {import('tailwindcss').Config} */
import defaultTheme from 'tailwindcss/defaultTheme';

/**
 * Warm archival palette, light and dark. Colors are defined as CSS variables
 * (RGB triplets) in src/assets/css/main.css, so `darkMode: "class"` swaps the
 * whole palette without touching utility classes. The site defaults to the
 * device's preferred color scheme (composables/useTheme.js + a pre-paint
 * script in index.html); a header toggle overrides it per browser. Fonts are
 * system stacks only — no external font loading (PRIVACY.md).
 */
function variableColor(name, shades) {
  const out = {};
  for (const shade of shades) {
    out[shade] = `rgb(var(--c-${name}-${shade}) / <alpha-value>)`;
  }
  return out;
}

export default {
  content: ['./index.html', './src/**/*.{vue,js}'],
  darkMode: 'class',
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
        paper: variableColor('paper', ['50', '100', '200', '300']),
        ink: variableColor('ink', ['500', '700', '900']),
        moss: variableColor('moss', ['100', '200', '600', '700', '800']),
        rust: variableColor('rust', ['100', '700', '800']),
        gold: variableColor('gold', ['100', '200', '800']),
        sage: variableColor('sage', ['100', '200', '800']),
      },
      boxShadow: {
        card: '0 1px 2px rgb(42 37 29 / 0.06), 0 4px 12px rgb(42 37 29 / 0.05)',
        'card-dark': '0 1px 2px rgb(0 0 0 / 0.4), 0 4px 14px rgb(0 0 0 / 0.35)',
      },
    },
  },
  plugins: [],
};
