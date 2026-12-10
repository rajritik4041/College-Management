import { createContext, useContext } from 'react';

export interface LayoutContextValue {
  isAuthenticated: boolean;
  isSidebarPinned: boolean;
  sidebarWidth: number;
  isTabScreen: boolean;
  openDrawer: () => void;
}

const DEFAULT_LAYOUT: LayoutContextValue = {
  isAuthenticated: false,
  isSidebarPinned: false,
  sidebarWidth: 0,
  isTabScreen: false,
  openDrawer: () => {},
};

export const LayoutContext = createContext<LayoutContextValue>(DEFAULT_LAYOUT);

export const ContainerWidthContext = createContext<number | null>(null);

export const useLayoutContext = (): LayoutContextValue => useContext(LayoutContext);
