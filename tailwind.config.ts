import type { Config } from "tailwindcss";

/**
 * "Floodlit" design system — a broadcast-grade matchday palette.
 * The severity ramp (ok→warn→high→crit) is the ONLY colour that encodes data
 * state; every text/severity pair is >= 4.5:1 on the ink base (WCAG AA).
 */
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#0A0F16", panel: "#111A28", panel2: "#0E1622", line: "#1E2A3C" },
        brand: { DEFAULT: "#22D3EE", 2: "#38BDF8" },
        sev: { ok: "#34D399", warn: "#FBBF24", high: "#FB923C", crit: "#FB3B53" },
        ftext: "#E8EEF6",
        fmuted: "#8A9BB4",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-display)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
