/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#080A10",
        sidebar: "#0D1018",
        surface: "#10141D",
        line: "#222633",
        ink: {
          primary: "#F5F5F7",
          secondary: "#9299A8",
          muted: "#636A79",
        },
        accent: {
          DEFAULT: "#8875FF",
          hover: "#7A66F5",
          subtle: "#19162D",
        },
        success: "#35B879",
        danger: "#E45B65",
        warning: "#D99B43",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
    },
  },
  plugins: [],
};
