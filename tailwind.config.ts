import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        panel: {
          bg: "#0b0b0f",
          card: "#12121a",
          border: "#2a2a35",
          accent: "#3b82f6",
          accent2: "#22c55e",
          danger: "#ef4444",
          warn: "#eab308",
          text: "#f4f4f5",
          muted: "#a1a1aa",
        },
      },
      boxShadow: {
        neo: "4px 4px 0 0 #000",
        "neo-sm": "2px 2px 0 0 #000",
        "neo-lg": "6px 6px 0 0 #000",
      },
      borderWidth: {
        3: "3px",
      },
      fontFamily: {
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
        display: ["system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
