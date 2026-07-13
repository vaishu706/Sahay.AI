/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#2563EB',
        medical: '#10B981',
        amber: '#F59E0B',
        danger: '#EF4444',
        canvas: '#F8FAFC',
      },
      boxShadow: {
        soft: '0 12px 35px rgba(15, 23, 42, 0.08)',
      },
    },
  },
  plugins: [],
};
