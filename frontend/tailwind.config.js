/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        cropsa: {
          50: '#f0fdf7',
          100: '#dbfbe9',
          200: '#b8f6d4',
          300: '#7fedb6',
          400: '#3edd92',
          500: '#1EB180', // Official Cropsa Brand Emerald
          600: '#0fa871',
          700: '#046544', // Official Cropsa Deep Forest
          800: '#085038',
          900: '#072519', // Official Cropsa Obsidian Dark
          950: '#03140d',
        }
      }
    },
  },
  plugins: [],
}
