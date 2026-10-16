/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#494268',
        muted: '#6A6384',
        line: '#E9D3EE',
        paper: '#FFFEFA',
        cream: '#F4EDDD',
        sand: '#CFC6B2',
        bg: '#FFFBFE',
        pink: { DEFAULT: '#E14578', dark: '#A82A59', soft: '#F8C6D8', pale: '#F7E4FA', mid: '#F2A3BE' },
        good: { DEFAULT: '#3F9D62', tint: '#E4F4E8', ink: '#1E5A33' },
        watch: { DEFAULT: '#D9A441', tint: '#FBF1D6', ink: '#5C4410' },
        concern: { DEFAULT: '#D6493F', tint: '#FBE6E3', ink: '#8A2A22' },
      },
      fontFamily: {
        body: ["'Comic Sans MS'", "'Comic Neue'", 'cursive', 'sans-serif'],
        hand: ["'Patrick Hand'", 'cursive'],
      },
    },
  },
  plugins: [],
}
