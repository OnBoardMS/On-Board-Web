import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "rgb(var(--bg) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        brand: {
          cream: "#edeae1",
          blue: "#425474",
          dark: "#19212f",
        },
        blue: {
          400: "#5A8DBF",
          500: "#346595",
          600: "#254B70",
          900: "#0D1B33",
        },
        // Panel administrativo (estilo "cartelas"): fondo, superficies, líneas y estados
        panel: {
          bg: "#0b101b",
          surface: "#111827",
          raised: "#172033",
          hover: "#1c2740",
          line: "rgba(237, 234, 225, 0.10)",
          line2: "rgba(237, 234, 225, 0.18)",
          muted: "#97a2b4",
          dim: "#66718a",
        },
        state: {
          danger: "#f0806f",
          warn: "#e5b85c",
          ok: "#74c29a",
        },
      },
      boxShadow: {
        card: "0 0 0 1px rgba(237, 234, 225, 0.10), 0 24px 44px -32px rgba(0, 0, 0, 1)",
        "card-hover": "0 0 0 1px rgba(90, 141, 191, 0.55), 0 28px 48px -28px rgba(0, 0, 0, 1)",
        pop: "0 0 0 1px rgba(237, 234, 225, 0.14), 0 24px 48px -16px rgba(0, 0, 0, 0.9)",
        cta: "inset 0 1px 0 rgba(255, 255, 255, 0.15), 0 10px 24px -12px rgba(52, 101, 149, 1)",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      maxWidth: { "8xl": "88rem" },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(18px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": { "0%": { opacity: "0" }, "100%": { opacity: "1" } },
        "pulse-glow": { "0%, 100%": { opacity: "0.55" }, "50%": { opacity: "1" } },
        "pop-in": { "0%": { opacity: "0", transform: "translateY(-4px) scale(0.97)" }, "100%": { opacity: "1", transform: "translateY(0) scale(1)" } },
      },
      animation: {
        "fade-up": "fade-up 0.9s cubic-bezier(0.16,1,0.3,1) both",
        "fade-in": "fade-in 1.2s ease both",
        "pulse-glow": "pulse-glow 5s ease-in-out infinite",
        "pop-in": "pop-in 160ms cubic-bezier(0.16,1,0.3,1) both",
      },
    },
  },
  plugins: [],
};

export default config;