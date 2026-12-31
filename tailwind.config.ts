import type { Config } from "tailwindcss";

export default {
  darkMode: "class",
  content: ["./src/**/!(*.test).{js,jsx,ts,tsx}", "./index.html"],
  theme: {
    extend: {
      colors: {
        canvas: "rgb(var(--canvas-rgb) / <alpha-value>)",
        ink: {
          DEFAULT: "rgb(var(--ink-rgb) / <alpha-value>)",
          fixed: "rgb(var(--ink-fixed-rgb) / <alpha-value>)",
        },
        "on-ink": "rgb(var(--on-ink-rgb) / <alpha-value>)",
        accent: "rgb(var(--accent-rgb) / <alpha-value>)",
        "on-accent": "rgb(var(--on-accent-rgb) / <alpha-value>)",
        surface: "rgb(var(--surface-rgb) / <alpha-value>)",
        track: "rgb(var(--track-rgb) / <alpha-value>)",
        border: {
          subtle: "rgb(var(--border-subtle-rgb) / <alpha-value>)",
        },
        text: {
          primary: "rgb(var(--text-primary-rgb) / <alpha-value>)",
          secondary: "rgb(var(--text-secondary-rgb) / <alpha-value>)",
          muted: "rgb(var(--text-muted-rgb) / <alpha-value>)",
        },
        brand: "rgb(var(--brand-rgb) / <alpha-value>)",
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', '"Bricolage Grotesque fallback"', "system-ui", "sans-serif"],
        sans: [
          '"Figtree"',
          '"Figtree fallback"',
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "Roboto",
          "sans-serif",
        ],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          '"Liberation Mono"',
          '"Courier New"',
          "monospace",
        ],
      },
    },
    colors: {
      transparent: "transparent",
      current: "currentColor",
    },
  },
  plugins: [],
} satisfies Config;
