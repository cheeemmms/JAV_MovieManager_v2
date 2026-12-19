import { create } from "zustand"

interface PlayerState {
  currentImdbId: string | null
  setCurrent: (imdbId: string | null) => void
}

export const usePlayerStore = create<PlayerState>((set) => ({
  currentImdbId: null,
  setCurrent: (imdbId) => set({ currentImdbId: imdbId }),
}))
