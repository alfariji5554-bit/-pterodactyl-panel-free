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
          bg: "#090A10",
          bg2: "#11131C",
          surface: "#191B28",
          elevated: "#222433",
          border: "#414253",
          text: "#F4F4F7",
          muted: "#A4A6B8",
          accent: "#9560ED",
          success: "#24C77A",
          danger: "#E64B58",
          warn: "#E6B64B",
          // aliases used by older pages
          card: "#191B28",
          accent2: "#24C77A",
        },
      },
      boxShadow: {
        neo: "3px 3px 0 0 #000",
        "neo-sm": "2px 2px 0 0 #000",
        "neo-lg": "5px 5px 0 0 #000",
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
