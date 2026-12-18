# Lumen Project Memory & Architecture Guide

Use this guide as the authoritative file index to locate features quickly before editing.

## 1. File & Feature Map

### Core App, Routing & UI
- **Main App & Screens**: [App.tsx](file:///f:/Lumen/src/App.tsx) — `HomeScreen`, `DetailScreen`, `WatchScreen`, `SearchScreen`, `ProfilesScreen`, `LoginScreen`, `LordScreen`, `ContinueWatchingRail`, `buildMovieSmartServerCandidates`, `renderWatchServerOptions`.
- **Styles & Themes**: [App.css](file:///f:/Lumen/src/App.css), [index.css](file:///f:/Lumen/src/index.css), [SplashScreen.css](file:///f:/Lumen/src/SplashScreen.css).
- **Entry, Splash & Error Handling**: [main.tsx](file:///f:/Lumen/src/main.tsx), [SplashScreen.tsx](file:///f:/Lumen/src/SplashScreen.tsx), [HeroTrailerPreview.tsx](file:///f:/Lumen/src/HeroTrailerPreview.tsx), [ErrorBoundary.tsx](file:///f:/Lumen/src/ErrorBoundary.tsx), [seo.ts](file:///f:/Lumen/src/seo.ts).

### Streaming Providers & Media Catalogs
- **Providers & Stream URLs**: [tmdb.ts](file:///f:/Lumen/src/tmdb.ts) — `StreamProvider`, `isStreamProvider`, `streamProviderOptions`, `buildStreamUrl`, per-provider URL builders (`BingeAPI`, `VidSrc.sh`, `Vidora`, `VidBolt`, `EmbedHeaven`, `Rivestream`, `VidRift`, `CineSrc`, `VidCore`, `AutoEmbed`, `VSEmbed`, `VidSrc Buzz`, `EmbedWave`, `PrimeSrc`, `EmbedMaster`, `NHD Stream`, `Yenime`, `2Embed`, `ClickHost`, `VidNest`, `MegaPlay`, `MegaVid`, etc.), plus TMDB rails/seasons/episodes.
- **Catalog & Metadata Clients**: [omdb.ts](file:///f:/Lumen/src/omdb.ts), [anilist.ts](file:///f:/Lumen/src/anilist.ts), [anikoto.ts](file:///f:/Lumen/src/anikoto.ts), [kinocheck.ts](file:///f:/Lumen/src/kinocheck.ts), [movieglu.ts](file:///f:/Lumen/src/movieglu.ts), [posters.ts](file:///f:/Lumen/src/posters.ts).
- **Watch Recommender**: [WatchRecommender.tsx](file:///f:/Lumen/src/watch-recommender/WatchRecommender.tsx), [useWatchRecommender.ts](file:///f:/Lumen/src/watch-recommender/useWatchRecommender.ts), [logic.ts](file:///f:/Lumen/src/watch-recommender/logic.ts), [adapter.ts](file:///f:/Lumen/src/watch-recommender/adapter.ts), [types.ts](file:///f:/Lumen/src/watch-recommender/types.ts).

### Downloads & Smart Video Downloader
- **Client Downloads UI & Store**: [downloads.ts](file:///f:/Lumen/src/downloads.ts), [DownloadsScreen.tsx](file:///f:/Lumen/src/DownloadsScreen.tsx), [DownloadEmbedModal.tsx](file:///f:/Lumen/src/DownloadEmbedModal.tsx), [DownloadOptionsModal.tsx](file:///f:/Lumen/src/DownloadOptionsModal.tsx).
- **Backend Download / Stream Resolvers**: [smart-download-core.ts](file:///f:/Lumen/api/_lib/smart-download-core.ts), [vidsrc-dl-core.ts](file:///f:/Lumen/api/_lib/vidsrc-dl-core.ts), [stream-resolver-core.ts](file:///f:/Lumen/api/_lib/stream-resolver-core.ts), [stream-proxy-core.ts](file:///f:/Lumen/api/_lib/stream-proxy-core.ts).

### Accounts, Profiles, Devices & Watch History
- **Client APIs**: [accounts-api.ts](file:///f:/Lumen/src/accounts-api.ts), [profiles-api.ts](file:///f:/Lumen/src/profiles-api.ts), [devices-api.ts](file:///f:/Lumen/src/devices-api.ts), [watch-history-api.ts](file:///f:/Lumen/src/watch-history-api.ts), [watch-party.ts](file:///f:/Lumen/src/watch-party.ts).
- **Server & Supabase Cores**: [supabase-core.ts](file:///f:/Lumen/api/_lib/supabase-core.ts), [accounts-core.ts](file:///f:/Lumen/api/_lib/accounts-core.ts), [auth-token.ts](file:///f:/Lumen/api/_lib/auth-token.ts), [devices-core.ts](file:///f:/Lumen/api/_lib/devices-core.ts), [watch-party-core.ts](file:///f:/Lumen/api/_lib/watch-party-core.ts).

### Adult / Lord Section, Live TV, Manga & VPN
- **Client Modules**: [adultembed-api.ts](file:///f:/Lumen/src/adultembed-api.ts), [jav-api.ts](file:///f:/Lumen/src/jav-api.ts), [phub4-api.ts](file:///f:/Lumen/src/phub4-api.ts), [livetv.ts](file:///f:/Lumen/src/livetv.ts), [manga.ts](file:///f:/Lumen/src/manga.ts), [MangaScreen.tsx](file:///f:/Lumen/src/MangaScreen.tsx), [HlsPlayer.tsx](file:///f:/Lumen/src/HlsPlayer.tsx), [vpn-api.ts](file:///f:/Lumen/src/vpn-api.ts), [VpnModal.tsx](file:///f:/Lumen/src/VpnModal.tsx).
- **Backend Cores**: [adultembed-core.ts](file:///f:/Lumen/api/_lib/adultembed-core.ts), [hentaiocean-core.ts](file:///f:/Lumen/api/_lib/hentaiocean-core.ts), [phub4-core.ts](file:///f:/Lumen/api/_lib/phub4-core.ts), [livetv-core.ts](file:///f:/Lumen/api/_lib/livetv-core.ts), [mangahook-core.ts](file:///f:/Lumen/api/_lib/mangahook-core.ts), [ipapi-core.ts](file:///f:/Lumen/api/_lib/ipapi-core.ts), [vpn-control-core.ts](file:///f:/Lumen/api/_lib/vpn-control-core.ts).

### Serverless Routing & Dev Proxy
- **Production Serverless Hub**: [hub.ts](file:///f:/Lumen/api/hub.ts)
- **Vercel Rewrites & CSP Headers**: [vercel.json](file:///f:/Lumen/vercel.json)
- **Local Dev Server & API Proxies**: [vite.config.ts](file:///f:/Lumen/vite.config.ts)

---

## 2. Adding a New Streaming Server (Quick Checklist)
1. In [tmdb.ts](file:///f:/Lumen/src/tmdb.ts): add the server ID to `StreamProvider`, `isStreamProvider`, `streamProviderOptions`, add its URL builder, and wire it into `buildStreamUrl`.
2. In [App.tsx](file:///f:/Lumen/src/App.tsx): add the server ID to `isStreamProvider`, `animeProviderIds` and/or `mainstreamProviders` (plus `ANIME_ONLY_PROVIDER_IDS` and `buildMovieSmartServerCandidates` if anime-capable), `activeProviderId` filtering, and `renderWatchServerOptions`.
3. Add unit tests in [cinesrc.test.ts](file:///f:/Lumen/src/cinesrc.test.ts) (or a dedicated test file) and verify with `cmd.exe /c npm test` and `cmd.exe /c "npm run build"`.

---

## 3. Execution Constraints
- Always run terminal test commands with `cmd.exe /c npm test`.
- Mainstream movies must remain isolated from the Lord adult profile (`isLordAdultMovie` separation).
- External API calls in adult sections must have short `AbortController` timeouts (1500–2500ms), map-based memory caching, and instant fallback rendering.
- For PHub 2 (`xvidapi`), always keep `pagesize=24`.
- Keep [hub.ts](file:///f:/Lumen/api/hub.ts) and [vite.config.ts](file:///f:/Lumen/vite.config.ts) in sync when changing `/api/*` proxy or persistence behavior.
