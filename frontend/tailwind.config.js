/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: "var(--color-brand-primary)",
          "primary-hover": "var(--color-brand-primary-hover)",
          accent: "var(--color-brand-accent)",
        },
        surface: {
          canvas: "var(--color-surface-canvas)",
          card: "var(--color-surface-card)",
          border: "var(--color-surface-border)",
        },
        ink: {
          primary: "var(--color-ink-primary)",
          muted: "var(--color-ink-muted)",
        },
        alert: {
          normal: "var(--color-alert-normal)",
          waspada: "var(--color-alert-waspada)",
          siaga: "var(--color-alert-siaga)",
          awas: "var(--color-alert-awas)",
          drill: "var(--color-mode-drill)",
        },
      },
      fontFamily: {
        heading: ["'Plus Jakarta Sans'", "sans-serif"],
        body: ["'Inter'", "sans-serif"],
        mono: ["'JetBrains Mono'", "monospace"],
      },
      borderRadius: {
        civic: "12px",
      },
    },
  },
  plugins: [],
};
