/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          bg: '#F4F6F8',        // Very Light Grey secondary bg
          panel: '#FFFFFF',     // White panels
          card: '#FFFFFF',      // White cards
          border: '#D6D6D6',    // Thin border
          header: '#003B70',    // Indian Oil Navy Blue
          text: '#222222',      // Dark Charcoal
          textSec: '#555555',   // Secondary text
        },
        accent: {
          ioclOrange: '#F58220', // Official Indian Oil Orange
          ioclNavy: '#003B70',
          ioclSteel: '#555555',
          blue: '#005691',      // PSU style blue
          neonBlue: '#005691',
          cyan: '#F58220',      // Map legacy cyan selectors to IOCL Orange
          amber: '#ED6C02',     // Operational warning amber
          red: '#D32F2F',       // Operational hazard red
          green: '#2E7D32',     // Operational nominal green
        }
      },
      boxShadow: {
        'glow-blue': 'none',
        'glow-cyan': 'none',
        'glow-red': 'none',
        'glow-amber': 'none',
        'inner-glow': 'none',
        'subtle': '0 1px 3px rgba(0, 0, 0, 0.05)',
      },
      fontFamily: {
        sans: ['"Segoe UI"', '"IBM Plex Sans"', 'Arial', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      }
    },
  },
  plugins: [],
}
