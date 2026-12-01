/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        forest: {
          900: '#0F2E24',
          800: '#164234',
          700: '#1E5947',
        },
        teal: {
          600: '#0D9488',
          500: '#14B8A6',
          100: '#CCFBF1',
        },
        atmo: {
          50: '#F4F8F7',
          100: '#E8F1F2',
          500: '#2563EB',
          600: '#1D4ED8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
