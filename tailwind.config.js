/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#ffffff',
        surface: '#1F2937',
        'surface-2': '#111827',
        'surface-3': '#374151',
        accent: '#3B82F6',
        'accent-hover': '#2563EB',
        border: '#374151',
        'text-muted': '#9CA3AF',
      },
    },
  },
  plugins: [],
};
