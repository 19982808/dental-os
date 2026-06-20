/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f7ff',
          100: '#e0effe',
          200: '#baddfd',
          300: '#7ec5fb',
          400: '#3aa8f8',
          500: '#1090ea',
          600: '#0472c9',
          700: '#055aa2',
          800: '#094d86',
          900: '#0d406f',
          950: '#09284a',
        },
        dental: {
          teal: '#0891b2',
          mint: '#d1fae5',
          cream: '#fefce8',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
