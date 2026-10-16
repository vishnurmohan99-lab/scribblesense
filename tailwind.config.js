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
      keyframes: {
        'screen-in': { '0%': { opacity: '0', transform: 'translateY(18px) scale(.985)' }, '100%': { opacity: '1', transform: 'none' } },
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(22px)' }, '100%': { opacity: '1', transform: 'none' } },
        pop: { '0%': { opacity: '0', transform: 'scale(.7)' }, '60%': { opacity: '1', transform: 'scale(1.06)' }, '100%': { transform: 'scale(1)' } },
        bob: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
        ring: { '0%': { boxShadow: '0 0 0 0 rgba(225,69,120,.55)' }, '100%': { boxShadow: '0 0 0 18px rgba(225,69,120,0)' } },
        wiggle: { '0%,100%': { transform: 'rotate(-4deg)' }, '50%': { transform: 'rotate(4deg)' } },
        cheer: { '0%': { opacity: '0', transform: 'translateY(30px) scale(.8)' }, '15%,80%': { opacity: '1', transform: 'none' }, '100%': { opacity: '0', transform: 'translateY(-10px)' } },
      },
      animation: {
        'screen-in': 'screen-in .45s cubic-bezier(.2,.8,.2,1) both',
        'fade-up': 'fade-up .55s cubic-bezier(.2,.8,.2,1) both',
        pop: 'pop .5s cubic-bezier(.3,1.4,.5,1) both',
        bob: 'bob 3.2s ease-in-out infinite',
        ring: 'ring 1.4s ease-out infinite',
        wiggle: 'wiggle .7s ease-in-out infinite',
        cheer: 'cheer 2.4s ease-out both',
      },
      fontFamily: {
        body: ["'Comic Sans MS'", "'Comic Neue'", 'cursive', 'sans-serif'],
        hand: ["'Patrick Hand'", 'cursive'],
      },
    },
  },
  plugins: [],
}
