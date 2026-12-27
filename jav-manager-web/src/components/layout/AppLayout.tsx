/* eslint-disable react-refresh/only-export-components */
import { useState, createContext, useContext } from "react"
import { Outlet } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { Navbar } from "./Navbar"
import { FilterPanel } from "@/components/filter/FilterPanel"
import { ActiveFiltersBar } from "@/components/filter/ActiveFiltersBar"
import { SearchBar } from "@/components/filter/SearchBar"
import { DiagnosticsDialog } from "@/components/diagnostics/DiagnosticsDialog"
import { cn } from "@/lib/utils"

interface LayoutContextType {
  openFilter: () => void
  openSearch: () => void
  openDiagnostics: () => void
}

const LayoutContext = createContext<LayoutContextType>({
  openFilter: () => {},
  openSearch: () => {},
  openDiagnostics: () => {},
})

export function useLayout() {
  return useContext(LayoutContext)
}

export function AppLayout() {
  const [filterOpen, setFilterOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false)
  const queryClient = useQueryClient()

  const handleFilterClose = () => {
    setFilterOpen(false)
    queryClient.invalidateQueries({ queryKey: ["movies", "grid"] })
  }

  return (
    <LayoutContext.Provider
      value={{
        openFilter: () => setFilterOpen(true),
        openSearch: () => setSearchOpen(true),
        openDiagnostics: () => setDiagnosticsOpen(true),
      }}
    >
      <div className="flex min-h-screen bg-background text-foreground">
        <div className="flex-1 flex flex-col">
          <Navbar />
          <ActiveFiltersBar />
          <main className="flex-1">
            <Outlet />
          </main>
        </div>
      </div>

      {filterOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center pointer-events-auto">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-xl transition-opacity duration-200"
            style={{ opacity: 1 }}
            onClick={handleFilterClose}
          />
          <div className={cn(
            "relative w-full md:max-w-md max-h-[85vh] flex flex-col rounded-t-[calc(var(--radius)*1.5)] bg-background shadow-2xl overflow-hidden",
            "translate-y-0 transition-transform duration-300 ease-out"
          )}>
            <FilterPanel onClose={handleFilterClose} />
          </div>
        </div>
      )}

      <SearchBar externalOpen={searchOpen} onExternalOpenChange={setSearchOpen} />
      <DiagnosticsDialog open={diagnosticsOpen} onOpenChange={setDiagnosticsOpen} />
    </LayoutContext.Provider>
  )
}
