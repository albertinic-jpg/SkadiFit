import React, { createContext, useContext, useState } from 'react';

type ThemeMode = 'dark' | 'light';

interface ThemeColors {
  background: string;
  card: string;
  cardBorder: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  tabBar: string;
  inputBg: string;
}

const darkColors: ThemeColors = {
  background: '#0A0A0A',
  card: '#161616',
  cardBorder: '#262626',
  text: '#FFFFFF',
  textMuted: '#9E9E9E',
  primary: '#FF6B00',
  primaryText: '#FFFFFF',
  tabBar: '#111111',
  inputBg: '#1F1F1F',
};

const lightColors: ThemeColors = {
  background: '#F5F5F7',
  card: '#FFFFFF',
  cardBorder: '#E5E5E5',
  text: '#111111',
  textMuted: '#666666',
  primary: '#FF6B00',
  primaryText: '#FFFFFF',
  tabBar: '#FFFFFF',
  inputBg: '#EFEFEF',
};

interface ThemeContextData {
  mode: ThemeMode;
  colors: ThemeColors;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextData>({} as ThemeContextData);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>('dark');

  const toggleTheme = () => {
    setMode((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <ThemeContext.Provider
      value={{
        mode,
        colors: mode === 'dark' ? darkColors : lightColors,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}