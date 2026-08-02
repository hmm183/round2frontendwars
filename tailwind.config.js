/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Dark luxury control room palette
        background: '#060a14',
        surface: '#0d1526',
        'surface-2': '#121e35',
        'surface-3': '#1a2a45',
        border: '#1e3a5f',
        'border-bright': '#2a4f7c',
        // Accent colors
        blue: {
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
          glow: '#00aaff',
        },
        cyan: {
          400: '#22d3ee',
          500: '#06b6d4',
          glow: '#00e5ff',
        },
        emerald: {
          400: '#34d399',
          500: '#10b981',
          glow: '#00ff88',
        },
        amber: {
          400: '#fbbf24',
          500: '#f59e0b',
          glow: '#ffaa00',
        },
        red: {
          400: '#f87171',
          500: '#ef4444',
          glow: '#ff4444',
        },
        violet: {
          400: '#a78bfa',
          500: '#8b5cf6',
        },
        // Status colors
        status: {
          active: '#10b981',
          warning: '#f59e0b',
          critical: '#ef4444',
          info: '#0ea5e9',
          neutral: '#64748b',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['IBM Plex Mono', 'Fira Code', 'monospace'],
      },
      backgroundImage: {
        'grid-pattern': "linear-gradient(rgba(30, 58, 95, 0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(30, 58, 95, 0.3) 1px, transparent 1px)",
        'radial-glow': 'radial-gradient(ellipse at center, rgba(14, 165, 233, 0.1) 0%, transparent 70%)',
      },
      backgroundSize: {
        'grid': '40px 40px',
      },
      boxShadow: {
        'glow-blue': '0 0 20px rgba(0, 170, 255, 0.3)',
        'glow-cyan': '0 0 20px rgba(0, 229, 255, 0.3)',
        'glow-green': '0 0 20px rgba(0, 255, 136, 0.2)',
        'glow-red': '0 0 20px rgba(255, 68, 68, 0.3)',
        'glow-amber': '0 0 20px rgba(255, 170, 0, 0.3)',
        'panel': '0 4px 24px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'blink': 'blink 1s step-end infinite',
        'scan': 'scan 2s linear infinite',
        'float': 'float 6s ease-in-out infinite',
      },
      keyframes: {
        blink: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0' },
        },
        scan: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100vh)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
      },
    },
  },
  plugins: [],
}
