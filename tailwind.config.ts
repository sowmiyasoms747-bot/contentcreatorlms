import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#103B73', deep: '#0A2A6B', start: '#103B93' },
        primary: { DEFAULT: '#1650D8', hover: '#1243B8', soft: '#E9F0FF' },
        ink: '#0D1B3E',
        muted: '#53627F',
        bg: '#F4F7FB',
        line: '#E1E7F2',
        surface: '#FFFFFF',
        success: { DEFAULT: '#0F7B4F', soft: '#E5F6EE' },
        warning: { DEFAULT: '#8A5300', soft: '#FFF3DC' },
        error: { DEFAULT: '#C0262D', soft: '#FDECEC' },
        info: { DEFAULT: '#1650D8', soft: '#E9F0FF' },
        neutral: { DEFAULT: '#4A5874', soft: '#EEF1F6' },
        accent: '#F39C12',
        resource: { DEFAULT: '#5B3DB8', soft: '#EFEAFB' },
      },
      fontFamily: {
        heading: ['Lexend', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: { ctl: '10px', card: '14px' },
      maxWidth: { content: '1240px' },
      transitionDuration: { 150: '150ms', 200: '200ms', 250: '250ms' },
      boxShadow: { card: '0 1px 2px rgba(13,27,62,0.04)', pop: '0 12px 32px rgba(13,27,62,0.14)' },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'modal-in': { from: { opacity: '0', transform: 'translate(-50%, -48%) scale(0.98)' }, to: { opacity: '1', transform: 'translate(-50%, -50%) scale(1)' } },
        'drawer-right': { from: { transform: 'translateX(100%)' }, to: { transform: 'translateX(0)' } },
        'drawer-left': { from: { transform: 'translateX(-100%)' }, to: { transform: 'translateX(0)' } },
        'page-in': { from: { opacity: '0', transform: 'translateY(4px)' }, to: { opacity: '1', transform: 'none' } },
      },
      animation: {
        'fade-in': 'fade-in 150ms ease-out',
        'modal-in': 'modal-in 200ms ease-out',
        'drawer-right': 'drawer-right 250ms ease-out',
        'drawer-left': 'drawer-left 250ms ease-out',
        'page-in': 'page-in 200ms ease-out',
        in: 'fade-in 150ms ease-out',
      },
    },
  },
  plugins: [],
} satisfies Config;
