import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        army: {
          50: "#f2f7f4",
          100: "#dfece4",
          200: "#c0d9ca",
          300: "#95bda6",
          400: "#659b7e",
          500: "#447e60",
          600: "#32644b",
          700: "#27503c",
          800: "#1f4030",
          900: "#183326",
          950: "#0d1d15",
        },
        brass: {
          400: "#dfb847",
          500: "#c59b27",
          600: "#a67e1c",
        },
      },
    },
  },
  plugins: [],
};

export default config;
