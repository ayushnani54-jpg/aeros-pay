"use client";

import React, { createContext, useContext, useEffect } from "react";

type Theme = "light" | "dark" | "system";

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: "light" | "dark";
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: "system",
  resolvedTheme: "light",
  setTheme: () => {},
});

export function ThemeProvider({
  children,
}: {
  children: React.ReactNode;
  initialTheme?: Theme;
}) {
  // Dark theme is turned off; enforce crisp light theme across all clients.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("dark");
    root.removeAttribute("data-theme");
    try {
      localStorage.setItem("aeros-theme", "light");
    } catch {}
  }, []);

  const setTheme = () => {};

  return (
    <ThemeContext.Provider value={{ theme: "light", resolvedTheme: "light", setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
