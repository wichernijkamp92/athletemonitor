/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#0B1B24",
        panel: "#10333A",
        lime: "#C7F23D",
        subtext: "#7E9296",
        fg: "#EEF3F1",
      },
    },
  },
  plugins: [],
};
