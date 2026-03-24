import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{js,ts,jsx,tsx,mdx}', './components/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        ink: '#111827',
        cream: '#fef9f1',
        sand: '#f6e4c7',
        moss: '#125b50',
        ember: '#8f2d1c'
      }
    }
  },
  plugins: []
};

export default config;
