# CLAUDE.md

This file provides guidance to Claude Code when working with this repository.

## Communication Rules

- **Address the Administrator**: Every response must begin with "Administrator" as the form of address.
- **Ask before deciding**: When encountering uncertain code design decisions or architectural trade-offs, you must first ask the Administrator before proceeding — do not make assumptions.
- **No compatibility code**: Do not write backwards-compatibility shims, polyfills, or code that supports deprecated patterns unless the Administrator explicitly requests it.
- **Scope limitation**: Only modify code within the exact scope requested by the Administrator. Do not modify unrelated files or add features not explicitly asked for.
- **No new APIs**: Do not introduce new backend API endpoints, frontend routes, or database schema changes without the Administrator's explicit approval.
- **Frontend focus**: Current phase prioritizes frontend optimization. Do not touch backend or database code unless explicitly requested.

## Project

JAV MovieManager v2 — local media manager for JAV content. Monorepo: `jav-manager-api/` (.NET 9 + EF Core 9 + SQLite), `jav-manager-web/` (React 19 + TypeScript + Vite + Tailwind CSS v4 + shadcn/ui), `jav-manager-tray/` (WPF tray app).

## Development Commands

```bash
# Backend
cd jav-manager-api && dotnet run          # API on http://localhost:5000
dotnet ef migrations add <Name>           # EF Core migration

# Frontend
cd jav-manager-web && npm run dev         # Vite on http://localhost:5173
npm run build                             # TypeScript check + production build
```

## Key Conventions

- **API_BASE**: Always import from `@/lib/constants`, never hardcode.
- **Movie PK**: `ImdbId` (string, e.g. "ABCD-123"), not numeric.
- **Database**: Use EF Core migrations for schema changes. `EnsureCreated()` is for initial creation only.
- **State**: UI state in Zustand stores, server data in TanStack Query — do not mix.
- **No tests exist yet**: MVP phase, no test infrastructure.
- **Path alias**: `@/` → `src/`.

## Architecture Notes

- **Ports**: API on 5000, frontend dev on 5173 (proxies to 5000). Production: API serves static files from wwwroot.
- **Backend**: Controllers → Services → EF Core → SQLite. Key services: `MovieService` (bulk upsert + filter), `FileScannerService` (NFO scan), `ScrapeService` (minnano-av.com, 1s rate limit), `PreviewThumbnailService` (FFmpeg sprite sheet), `XmlProcessor` (NFO parser, singleton).
- **Frontend**: Zustand stores (`filterStore`, `themeStore`, `playerStore`), TanStack Query hooks in `services/`, shadcn/ui in `components/ui/`, ArtPlayer 5.4 in `components/player/`.
- **Movie import flow**: NFO scan → XmlProcessor → MovieService upsert → poster/fanart from sibling files. IMDb ID regex: `[A-Z]{4}-\d{3,}`.
- **Remote Access**: Disabled by default (`RemoteAccess.Enabled=false`). When enabled: HTTPS:5000 + HTTP:5001(media for Android Chrome cert compat) + Token auth (`X-Auth-Token` header + `?token=` query param dual-channel). Media URLs must use `getMediaUrl()`.

## Memory Bank (Lazy-Loading)

Design docs are in `memory-bank/`. **Do NOT read all files upfront** — only read the specific file when it matches your task. Each file is self-contained.

| When you need to... | Read this file |
|---|---|
| Understand DB schema, API endpoints, directory structure | `memory-bank/architecture.md` |
| Check library versions, find what dependencies exist | `memory-bank/tech-stack.md` |
| See current bugs / pending issues | `memory-bank/issues.md` |
| Know how to plan and write new feature specs | `memory-bank/Maintenance/plans.md` |
| Look up project history, past decisions, tricky bugs | `memory-bank/Maintenance/changelog.md` |

**General rule**: If your task is straightforward (fix a bug, add a small feature), start coding directly — the codebase is self-documenting. Only consult memory-bank files when you need architectural context, version info, or historical precedent.
