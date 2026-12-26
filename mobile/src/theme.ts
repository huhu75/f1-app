/**
 * Design du site (src/app, Tailwind 4) transposé pour React Native. Le site est la
 * référence : on reprend ici ses valeurs exactes, on n'en invente pas.
 */

/** Teintes Tailwind utilisées par le site, par nom puis par nuance. */
export const tw = {
  slate: { 50: "#f8fafc", 100: "#f1f5f9", 200: "#e2e8f0", 300: "#cad5e2", 400: "#90a1b9", 500: "#62748e", 600: "#45556c", 700: "#314158", 800: "#1d293d", 900: "#0f172b", 950: "#020618" },
  indigo: { 50: "#eef2ff", 100: "#e0e7ff", 200: "#c6d2ff", 500: "#615fff", 600: "#4f39f6", 700: "#432dd7", 950: "#1e1a4d" },
  blue: { 50: "#eff6ff", 100: "#dbeafe", 200: "#bedbff", 500: "#2b7fff", 600: "#155dfc", 700: "#1447e6", 900: "#1c398e", 950: "#162456" },
  amber: { 50: "#fffbeb", 100: "#fef3c6", 200: "#fee685", 300: "#ffd230", 400: "#ffb900", 500: "#fe9a00", 600: "#e17100", 700: "#bb4d00", 800: "#973c00", 900: "#7b3306", 950: "#461901" },
  yellow: { 50: "#fefce8", 400: "#fdc700", 500: "#f0b100" },
  emerald: { 50: "#ecfdf5", 100: "#d0fae5", 200: "#a4f4cf", 500: "#00bc7d", 600: "#009966", 700: "#007a55", 900: "#004f3b" },
  rose: { 50: "#fff1f2", 100: "#ffe4e6", 200: "#ffccd3", 400: "#ff637e", 500: "#ff2056", 600: "#ec003f" },
} as const;

/** Bleu F1 Friends. */
export const brand = "#2b62e3";
export const white = "#ffffff";

/** `bg-slate-50/50` → `fade(tw.slate[50], 0.5)`. */
export const fade = (hex: string, opacity: number): string =>
  hex + Math.round(opacity * 255).toString(16).padStart(2, "0");

/** `rounded-md` à `rounded-3xl`. */
export const radius = { md: 6, lg: 8, xl: 12, "2xl": 16, "3xl": 24, full: 999 } as const;

/** `shadow-sm`, `shadow-lg shadow-blue-200`… ; à passer à `boxShadow`. */
export const shadow = {
  xs: "0 1px 2px 0 rgba(0,0,0,0.05)",
  sm: "0 1px 3px 0 rgba(0,0,0,0.1), 0 1px 2px -1px rgba(0,0,0,0.1)",
  smOf: (color: string) => `0 1px 3px 0 ${color}, 0 1px 2px -1px ${color}`,
  lgOf: (color: string) => `0 10px 15px -3px ${color}, 0 4px 6px -4px ${color}`,
  xl: "0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)",
  xlOf: (color: string) => `0 20px 25px -5px ${color}, 0 8px 10px -6px ${color}`,
} as const;

/** Dégradés dorés des champions ; à passer à `backgroundImage`. */
export const gradient = {
  gold: `linear-gradient(to bottom right, ${tw.amber[400]}, ${tw.yellow[500]})`,
  goldBadge: `linear-gradient(to right, ${tw.amber[400]}, ${tw.yellow[400]})`,
  champion: `linear-gradient(to bottom right, ${tw.amber[50]}, ${tw.yellow[50]}, ${white})`,
} as const;

/** Couleurs d'un badge à partir de ses classes du site : « bg-blue-50 text-blue-600 border-blue-200 ». */
export function badgeColors(classes: string): { bg: string; text: string; border: string } {
  const pick = (prefix: string, fallback: string): string => {
    const [, name, shade] = classes.match(new RegExp(`\\b${prefix}-([a-z]+)-(\\d+)`)) ?? [];
    return (tw as Record<string, Record<string, string>>)[name]?.[shade] ?? fallback;
  };
  return { bg: pick("bg", tw.slate[50]), text: pick("text", tw.slate[600]), border: pick("border", tw.slate[200]) };
}
