/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F8FAFC",
        sidebar: "#FFFFFF",
        surface: "#FFFFFF",
        line: "#E8ECF2",
        ink: {
          primary: "#172033",
          secondary: "#778196",
          muted: "#98A2B3",
        },
        accent: {
          DEFAULT: "#6855D9",
          hover: "#5A47C9",
          soft: "#F1EEFC",
          blue: "#4F8DF7",
        },
        success: "#16A36A",
        danger: "#DC4C5A",
        warning: "#D99024",
      },
      fontFamily: {
        sans: ["Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
      },
    },
  },
  plugins: [],
};
