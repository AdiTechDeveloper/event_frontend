// Look of an event's public pages (registration, ticket, attendee login and pass).
// The backend sends event.theme, this file turns it into CSS variables.
// Tailwind v4 reads every colour and font from CSS variables, so setting them
// on a wrapper re-colours everything inside it.

export const FONTS = [
  'Archivo',
  'Inter',
  'Outfit',
  'Manrope',
  'Poppins',
  'Montserrat',
  'DM Sans',
  'Space Grotesk',
  'Playfair Display',
  'Cormorant Garamond',
  'Big Shoulders Display',
];

export const PRESETS = {
  default: {
    label: 'Soft pastel',
    primary: '#7258DD',
    background: '#F7F7FB',
    text: '#1B1E30',
    muted: '#5D6480',
    heading_font: 'Outfit',
    body_font: 'Manrope',
    heading_uppercase: false,
  },
  trident: {
    label: 'TRIDENT 2.0',
    primary: '#C8102E',
    background: '#F2F0E6',
    text: '#111111',
    muted: '#5C5A57',
    heading_font: 'Archivo',
    body_font: 'Inter',
    heading_uppercase: true,
  },
};

const HEX = /^#[0-9a-f]{6}$/i;

/** Fills every missing value from the preset, like the backend does. */
export function resolveTheme(saved) {
  const theme = saved && typeof saved === 'object' ? saved : {};
  const preset = PRESETS[theme.preset] ? theme.preset : 'default';
  const base = PRESETS[preset];

  const pick = (key) => (HEX.test(theme[key] || '') ? theme[key] : base[key]);
  const font = (key) => (FONTS.includes(theme[key]) ? theme[key] : base[key]);

  return {
    preset,
    primary: pick('primary'),
    background: pick('background'),
    text: pick('text'),
    muted: pick('muted'),
    heading_font: font('heading_font'),
    body_font: font('body_font'),
    heading_uppercase: typeof theme.heading_uppercase === 'boolean' ? theme.heading_uppercase : base.heading_uppercase,
    partner_label: theme.partner_label || '',
    footer_text: theme.footer_text || '',
  };
}

function toRgb(hex) {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function toHex([r, g, b]) {
  return `#${[r, g, b].map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;
}

/** amount 0 = first colour, 1 = second colour */
export function mix(first, second, amount) {
  const a = toRgb(first);
  const b = toRgb(second);
  return toHex(a.map((part, index) => part + (b[index] - part) * amount));
}

/** Heavy display fonts look right at 800, the others at 600 */
const HEAVY_FONTS = ['Archivo', 'Big Shoulders Display', 'Montserrat', 'Poppins'];

/** CSS variables for the wrapper element. */
export function themeVars(input) {
  const theme = resolveTheme(input);
  const { primary, background, text, muted } = theme;
  const white = '#ffffff';
  const black = '#000000';

  const brand = {
    50: mix(primary, white, 0.93),
    100: mix(primary, white, 0.86),
    200: mix(primary, white, 0.7),
    300: mix(primary, white, 0.5),
    400: mix(primary, white, 0.25),
    500: primary,
    600: mix(primary, black, 0.1),
    700: mix(primary, black, 0.25),
  };

  const ink = {
    50: mix(text, background, 0.94),
    100: mix(text, background, 0.86),
    200: mix(text, background, 0.74),
    300: mix(muted, background, 0.45),
    400: mix(muted, background, 0.15),
    500: muted,
    600: mix(muted, text, 0.35),
    700: mix(muted, text, 0.6),
    800: mix(muted, text, 0.82),
    900: text,
    950: mix(text, black, 0.3),
  };

  const vars = {
    '--color-canvas': background,
    '--color-mist': mix(background, primary, 0.06),
    '--font-sans': `"${theme.body_font}", ui-sans-serif, system-ui, sans-serif`,
    '--font-display': `"${theme.heading_font}", "${theme.body_font}", ui-sans-serif, system-ui, sans-serif`,
    '--heading-weight': HEAVY_FONTS.includes(theme.heading_font) ? '800' : '600',
  };

  Object.entries(brand).forEach(([step, value]) => {
    vars[`--color-brand-${step}`] = value;
  });
  Object.entries(ink).forEach(([step, value]) => {
    vars[`--color-ink-${step}`] = value;
  });

  // The pastel gradients use pink and sky too, they follow the event colour here
  vars['--color-pink-50'] = brand[50];
  vars['--color-pink-100'] = brand[100];
  vars['--color-pink-300'] = brand[300];
  vars['--color-pink-400'] = brand[400];
  vars['--color-sky-300'] = brand[300];

  return vars;
}

const loaded = new Set(['Outfit', 'Manrope']);

/** Adds the Google Fonts stylesheet for the theme's fonts, once per font. */
export function loadThemeFonts(input) {
  const theme = resolveTheme(input);
  const missing = [theme.heading_font, theme.body_font].filter((font) => !loaded.has(font));
  if (missing.length === 0) return;

  const families = missing
    .map((font) => `family=${encodeURIComponent(font).replace(/%20/g, '+')}:wght@400;500;600;700;800;900`)
    .join('&');

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?${families}&display=swap`;
  document.head.appendChild(link);
  missing.forEach((font) => loaded.add(font));
}
