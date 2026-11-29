import { useColorScheme } from 'react-native';

const light = {
  bg: '#F4F1EC',
  card: '#FFFFFF',
  cardAlt: '#F9F7F3',
  text: '#1D1B20',
  sub: '#6B6670',
  border: '#E4DED5',
  accent: '#6C4DE6',
  accentText: '#FFFFFF',
  accentSoft: '#ECE6FF',
  success: '#2E9E6A',
  warn: '#D9922B',
  danger: '#D2464B',
  gold: '#C99A2E',
  overlay: 'rgba(20,16,30,0.55)',
};

const dark: typeof light = {
  bg: '#121016',
  card: '#1C1A22',
  cardAlt: '#24212B',
  text: '#F2EFF6',
  sub: '#A29CAB',
  border: '#2F2B37',
  accent: '#8E74FF',
  accentText: '#FFFFFF',
  accentSoft: '#2A2440',
  success: '#45C189',
  warn: '#E8A94A',
  danger: '#F06A6F',
  gold: '#E3B94B',
  overlay: 'rgba(0,0,0,0.65)',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export function statColor(t: Theme, v: number): string {
  if (v >= 65) return t.success;
  if (v >= 35) return t.warn;
  return t.danger;
}
