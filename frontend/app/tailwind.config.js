/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        "ss-bg": "#080b12",
        "ss-panel": "#141b28",
        "ss-muted": "#9aa8bf",
        "ss-cyan": "#22d3ee",
        "ss-violet": "#818cf8",
        "ss-amber": "#f59e0b",
        "ss-rose": "#fb7185"
      },
      boxShadow: {
        glow: "0 10px 40px rgba(34, 211, 238, 0.2)"
      },
      keyframes: {
        "pulse-ring": {
          "0%": { transform: "scale(0.78)", opacity: "1" },
          "100%": { transform: "scale(1.9)", opacity: "0" }
        },
        "spin-slow": {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" }
        },
        "confetti-fall": {
          "100%": { transform: "translateY(850px) rotate(460deg)", opacity: "0" }
        }
      },
      animation: {
        "pulse-ring": "pulse-ring 2.5s infinite",
        "spin-slow": "spin-slow 1.25s linear infinite",
        "confetti-fall": "confetti-fall linear forwards"
      }
    }
  },
  plugins: []
};
