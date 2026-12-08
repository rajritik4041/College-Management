import { create } from 'zustand';

interface ThemeState {
  isDark: boolean;
  toggleTheme: () => void;
  setDark: (val: boolean) => void;
}

export const useThemeStore = create<ThemeState>(set => ({
  isDark: false,
  toggleTheme: () => set(state => ({ isDark: !state.isDark })),
  setDark: val => set({ isDark: val }),
}));
