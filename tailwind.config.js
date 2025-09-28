/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/web/**/*.{js,ts,jsx,tsx}",
    "./src/web/index.html",
  ],
  theme: {
    extend: {
      keyframes: {
        'slide-up': {
          from: {
            opacity: '0',
            transform: 'translateY(10px)',
          },
          to: {
            opacity: '1',
            transform: 'translateY(0)',
          },
        },
        'pulse-subtle': {
          '0%, 100%': {
            opacity: '1',
          },
          '50%': {
            opacity: '0.85',
          },
        },
      },
      animation: {
        'slide-up': 'slide-up 0.2s ease-out',
        'pulse-subtle': 'pulse-subtle 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
}