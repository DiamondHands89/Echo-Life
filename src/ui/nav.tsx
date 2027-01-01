// Minimal stack navigator: the game is mostly one home screen plus menus,
// so a tiny in-app stack keeps dependencies (and Expo Go compatibility) simple.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BackHandler } from 'react-native';

export type Route =
  | { name: 'home' }
  | { name: 'occupation' }
  | { name: 'education' }
  | { name: 'jobs' }
  | { name: 'luxury' }
  | { name: 'premium' }
  | { name: 'assets' }
  | { name: 'shop'; kind: 'house' | 'car' | 'item' }
  | { name: 'relationships' }
  | { name: 'person'; id: string }
  | { name: 'activities' }
  | { name: 'crime' }
  | { name: 'social' }
  | { name: 'pets' }
  | { name: 'hobbies' }
  | { name: 'profile' }
  | { name: 'familyTree' }
  | { name: 'world' }
  | { name: 'politics' }
  | { name: 'military' }
  | { name: 'royal' }
  | { name: 'investments' }
  | { name: 'will' }
  | { name: 'substances' }
  | { name: 'identity' }
  | { name: 'fertility' }
  | { name: 'godMode' }
  | { name: 'trophies' }
  | { name: 'appearance' };

interface Nav {
  route: Route;
  depth: number;
  push: (r: Route) => void;
  pop: () => void;
  reset: () => void;
}

const NavCtx = createContext<Nav | null>(null);

export function NavProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }]);
  const push = useCallback((r: Route) => setStack((s) => [...s, r]), []);
  const pop = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);
  const reset = useCallback(() => setStack([{ name: 'home' }]), []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) {
        pop();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, pop]);

  const value = useMemo(() => ({ route: stack[stack.length - 1], depth: stack.length, push, pop, reset }), [stack, push, pop, reset]);
  return <NavCtx.Provider value={value}>{children}</NavCtx.Provider>;
}

export function useNav(): Nav {
  const n = useContext(NavCtx);
  if (!n) throw new Error('useNav outside NavProvider');
  return n;
}
