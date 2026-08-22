import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Detect iOS / iPadOS (including iPadOS 13+ desktop mode,
 * which reports as MacIntel with multi-touch).
 */
export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false
  const ua = navigator.userAgent
  if (/iP(hone|od|ad)/.test(ua)) return true
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1
}
