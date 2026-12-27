import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { fetchJson } from "./api"
import { toast } from "sonner"
import type { Movie } from "@/types/movie"

export function useMovie(imdbId: string) {
  return useQuery({
    queryKey: ["movies", imdbId],
    queryFn: () => fetchJson<Movie>(`/movies/${encodeURIComponent(imdbId)}`),
    enabled: !!imdbId,
  })
}

export function useToggleFavorite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (imdbId: string) =>
      fetchJson<{ favorite: boolean }>(`/movies/favorite/${encodeURIComponent(imdbId)}`, { method: "POST" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["movies"] })
    },
  })
}

export function useDeleteMovie() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (imdbId: string) =>
      fetchJson<{ deleted: string; recycled: string[] }>(`/movies/${encodeURIComponent(imdbId)}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["movies"] })
      qc.invalidateQueries({ queryKey: ["actors"] })
      qc.invalidateQueries({ queryKey: ["stats"] })
    },
  })
}

export function useOpenFolder() {
  return useMutation({
    mutationFn: (imdbId: string) =>
      fetchJson<{ opened: string; healed?: boolean }>(`/movies/${encodeURIComponent(imdbId)}/open-folder`, { method: "POST" }),
    onSuccess: (data) => {
      toast.success(data.healed ? "已自动重新定位并在文件管理器中打开" : "已在文件管理器中打开")
    },
  })
}
