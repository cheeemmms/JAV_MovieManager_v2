import { create } from "zustand"
import { localStore } from "@/lib/storage"

export type Theme = "dark" | "light" | "system"

interface ThemeState {
  theme: Theme
  setTheme: (theme: Theme) => void
}

const THEME_KEY = "jav-manager-theme"

function getSystemTheme(): "dark" | "light" {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

function resolveTheme(theme: Theme): "dark" | "light" {
  return theme === "system" ? getSystemTheme() : theme
}

function applyTheme(resolved: "dark" | "light") {
  document.documentElement.classList.toggle("dark", resolved === "dark")
}

const savedTheme = (localStore.get(THEME_KEY) as Theme) || "system"
applyTheme(resolveTheme(savedTheme))

export const useThemeStore = create<ThemeState>((set) => ({
  theme: savedTheme,
  setTheme: (theme) => {
    applyTheme(resolveTheme(theme))
    localStore.set(THEME_KEY, theme)
    set({ theme })
  },
}))

if (typeof window !== "undefined") {
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (useThemeStore.getState().theme === "system") {
      applyTheme(getSystemTheme())
    }
  })
}
