import { useEffect, useMemo, useRef, useState } from "react";
import { Search, House, Compass, Library, ListMusic, Heart, Clock3, Settings, BookOpen, Play, Pause, SkipBack, SkipForward, Volume2, MoreHorizontal, Plus, ChevronRight, Radio, Sparkles, Disc3, Music2, X, ShieldCheck, Headphones, Sun, Moon, Shuffle, Repeat, Repeat1, SlidersHorizontal, Minimize2, ChevronUp, ChevronDown, XCircle, ArrowLeft, ArrowRight, Bell, AppWindow, Timer, Gauge, Upload, Download, Pencil, Copy, Check, PanelLeftClose, PanelLeftOpen, RadioTower } from "lucide-react";

type Track = { id?: string; title: string; artist: string; album: string; albumId?: string; artistId?: string; time: string; cover: string; durationMs?: number };
type LocalPlaylist = { id:string; title:string; tracks:Track[]; createdAt:number };
const demoTracks: Track[] = [
  { title: "Midnight City", artist: "M83", album: "Hurry Up, We're Dreaming", time: "4:03", cover: "cover-a" },
  { title: "The Less I Know The Better", artist: "Tame Impala", album: "Currents", time: "3:36", cover: "cover-b" },
  { title: "Intro", artist: "The xx", album: "xx", time: "2:07", cover: "cover-c" },
  { title: "A Moment Apart", artist: "ODESZA", album: "A Moment Apart", time: "3:54", cover: "cover-d" },
  { title: "Sunset Lover", artist: "Petit Biscuit", album: "Presence", time: "3:57", cover: "cover-e" }
];
const mainNav = [{ label: "Слушать", icon: House }, { label: "Обзор", icon: Compass }, { label: "Радио", icon: Radio }];
const libraryNav = [{ label: "История", icon: Clock3 }, { label: "Избранное", icon: Heart }, { label: "Исполнители", icon: Headphones }, { label: "Альбомы", icon: Disc3 }, { label: "Песни", icon: Music2 }, { label: "Плейлисты", icon: ListMusic }];
const trackKey = (track: Track) => track.id || `${track.title}::${track.artist}::${track.album}`;
const sanitizeTrack = (value: any): Track | null => {
  if (!value || typeof value !== "object" || typeof value.title !== "string" || typeof value.artist !== "string") return null;
  const title = value.title.trim().slice(0, 300);
  const artist = value.artist.trim().slice(0, 300);
  if (!title || !artist) return null;
  return {
    id: typeof value.id === "string" || typeof value.id === "number" ? String(value.id).slice(0, 200) : undefined,
    title, artist,
    album: typeof value.album === "string" ? value.album.slice(0, 300) : "",
    albumId: typeof value.albumId === "string" ? value.albumId.slice(0, 200) : undefined,
    artistId: typeof value.artistId === "string" ? value.artistId.slice(0, 200) : undefined,
    time: typeof value.time === "string" ? value.time.slice(0, 12) : "--:--",
    cover: typeof value.cover === "string" ? value.cover.slice(0, 2000) : "",
    durationMs: Number.isFinite(value.durationMs) && value.durationMs >= 0 ? value.durationMs : undefined
  };
};
const readStoredTracks = (key: string, limit: number): Track[] => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value.map(sanitizeTrack).filter((track): track is Track => track !== null).slice(0, limit) : [];
  } catch { return []; }
};
const readSavedQueue = (): { tracks: Track[]; current: number } | null => {
  try {
    const saved = JSON.parse(localStorage.getItem("lumen-queue") || "null");
    if (!Array.isArray(saved?.tracks)) return null;
    const tracks = saved.tracks.map(sanitizeTrack).filter((track: Track | null): track is Track => track !== null && Boolean(track.id)).slice(0, 500);
    if (!tracks.length) return null;
    const current = Number.isInteger(saved.current) ? Math.max(0, Math.min(saved.current, tracks.length - 1)) : 0;
    return { tracks, current };
  } catch { return null; }
};
type SavedSession = { queue: Track[]; current: number; trackId: string; position: number; volume: number; shuffle: boolean; repeatMode: "off" | "all" | "one" };
const readSavedSession = (): SavedSession | null => {
  try {
    const saved = JSON.parse(localStorage.getItem("lumen-session") || "null");
    if (!Array.isArray(saved?.queue)) return null;
    const queue = saved.queue.map(sanitizeTrack).filter((track: Track | null): track is Track => track !== null && Boolean(track.id)).slice(0, 500);
    if (!queue.length) return null;
    const current = Number.isInteger(saved.current) ? Math.max(0, Math.min(saved.current, queue.length - 1)) : 0;
    const volume = Number.isFinite(saved.volume) ? Math.max(0, Math.min(100, saved.volume)) : 68;
    const repeatMode = saved.repeatMode === "all" || saved.repeatMode === "one" ? saved.repeatMode : "off";
    return { queue, current, trackId: typeof saved.trackId === "string" ? saved.trackId : queue[current]?.id || "", position: Number.isFinite(saved.position) ? Math.max(0, saved.position) : 0, volume, shuffle: Boolean(saved.shuffle), repeatMode };
  } catch { return null; }
};


type SavedPreferences = {
  active: string;
  theme: "light" | "dark";
  albumSort: "title" | "artist" | "count";
  artistSort: "name" | "count";
  playlistSort: "name" | "count";
  librarySort: "added" | "title" | "artist" | "album";
  showQueue: boolean;
  trackNotifications: boolean;
  closeToTray: boolean;
  launchAtLogin: boolean;
};
const readSavedPreferences = (): SavedPreferences => {
  const defaults: SavedPreferences = { active: "Слушать", theme: "light", albumSort: "title", artistSort: "name", playlistSort: "name", librarySort: "added", showQueue: true, trackNotifications: true, closeToTray: true, launchAtLogin: false };
  try {
    const saved = JSON.parse(localStorage.getItem("lumen-preferences") || "null");
    if (!saved || typeof saved !== "object") {
      const legacyTheme = localStorage.getItem("lumen-theme");
      return { ...defaults, theme: legacyTheme === "dark" ? "dark" : "light" };
    }
    const pages = ["Слушать", "Обзор", "Радио", "История", "Избранное", "Исполнители", "Альбомы", "Песни", "Плейлисты", "Настройки"];
    return {
      active: pages.includes(saved.active) ? saved.active : defaults.active,
      theme: saved.theme === "dark" ? "dark" : "light",
      albumSort: ["title", "artist", "count"].includes(saved.albumSort) ? saved.albumSort : defaults.albumSort,
      artistSort: ["name", "count"].includes(saved.artistSort) ? saved.artistSort : defaults.artistSort,
      playlistSort: ["name", "count"].includes(saved.playlistSort) ? saved.playlistSort : defaults.playlistSort,
      librarySort: ["added", "title", "artist", "album"].includes(saved.librarySort) ? saved.librarySort : defaults.librarySort,
      showQueue: typeof saved.showQueue === "boolean" ? saved.showQueue : defaults.showQueue,
      trackNotifications: typeof saved.trackNotifications === "boolean" ? saved.trackNotifications : defaults.trackNotifications,
      closeToTray: typeof saved.closeToTray === "boolean" ? saved.closeToTray : defaults.closeToTray,
      launchAtLogin: typeof saved.launchAtLogin === "boolean" ? saved.launchAtLogin : defaults.launchAtLogin
    };
  } catch { return defaults; }
};

const mixes = [
  { name: "Избранное", detail: "Треки, которые тебе нравятся", cover: "mix-love" },
  { name: "Ночной город", detail: "Электроника • 42 трека", cover: "mix-night" },
  { name: "Новая энергия", detail: "Инди и альтернативная музыка", cover: "mix-energy" },
  { name: "Тихий фокус", detail: "Музыка для концентрации", cover: "mix-focus" }
];

export default function App() {
  const initialPreferences = useMemo(() => readSavedPreferences(), []);
  const [active, setActive] = useState(() => initialPreferences.active);
  const [navigationStack, setNavigationStack] = useState<string[]>(() => [initialPreferences.active]);
  const [navigationIndex, setNavigationIndex] = useState(0);
  const skipNavigationRecordRef = useRef(false);
  useEffect(() => {
    if (skipNavigationRecordRef.current) {
      skipNavigationRecordRef.current = false;
      return;
    }
    setNavigationStack(previous => {
      if (previous[navigationIndex] === active) return previous;
      const next = previous.slice(0, navigationIndex + 1);
      next.push(active);
      const trimmed = next.slice(-40);
      setNavigationIndex(trimmed.length - 1);
      return trimmed;
    });
  }, [active]);
  const navigateBack = () => {
    if (navigationIndex <= 0) return;
    const nextIndex = navigationIndex - 1;
    skipNavigationRecordRef.current = true;
    setNavigationIndex(nextIndex);
    setEntity(null);
    setActive(navigationStack[nextIndex]);
  };
  const navigateForward = () => {
    if (navigationIndex >= navigationStack.length - 1) return;
    const nextIndex = navigationIndex + 1;
    skipNavigationRecordRef.current = true;
    setNavigationIndex(nextIndex);
    setEntity(null);
    setActive(navigationStack[nextIndex]);
  };
  const [playing, setPlaying] = useState(false);
  const [playbackLoading, setPlaybackLoading] = useState(false);
  const [playbackError, setPlaybackError] = useState("");
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const playRequestRef = useRef(0);
  const libraryRequestRef = useRef(0);
  const searchRequestRef = useRef(0);
  const entityRequestRef = useRef(0);
  const initialSession = useMemo(() => readSavedSession(), []);
  const initialQueue = useMemo(() => initialSession ? { tracks: initialSession.queue, current: initialSession.current } : readSavedQueue(), [initialSession]);
  const queueRef = useRef<Track[]>(initialQueue?.tracks || demoTracks);
  const currentRef = useRef(initialQueue?.current || 0);
  const resumePositionRef = useRef<{trackId:string;position:number}|null>(initialSession?.trackId && initialSession.position > 1 ? {trackId:initialSession.trackId,position:initialSession.position} : null);
  const playingTrackIdRef = useRef<string | null>(null);
  const lastSessionSaveRef = useRef(0);
  const repeatRef = useRef<"off" | "all" | "one">("off");
  const shuffleRef = useRef(false);
  const [current, setCurrent] = useState(initialQueue?.current || 0);
  const [showNowPlaying, setShowNowPlaying] = useState(false);
  const [showQueue, setShowQueue] = useState(() => initialPreferences.showQueue);
  const [showLyrics, setShowLyrics] = useState(false);
  const [lyricsText, setLyricsText] = useState("");
  const [lyricsFormat, setLyricsFormat] = useState<"LRC" | "TEXT" | "">("");
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsError, setLyricsError] = useState("");
  const parsedLyrics = useMemo(() => lyricsText.split(/\r?\n/).map((line) => {
    const match = line.match(/^\[(\d{2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/);
    if (!match) return { time: null as number | null, text: line.trim() };
    const fraction = match[3] ? Number("0." + match[3]) : 0;
    return { time: Number(match[1]) * 60 + Number(match[2]) + fraction, text: match[4].trim() };
  }).filter((line) => line.text), [lyricsText]);
  const activeLyricsIndex = useMemo(() => {
    let active = -1;
    parsedLyrics.forEach((line, index) => {
      if (line.time !== null && line.time <= currentTime) active = index;
    });
    return active;
  }, [parsedLyrics, currentTime]);
  useEffect(() => {
    if (!showLyrics || activeLyricsIndex < 0) return;
    const activeLine = document.querySelector(".lyrics-content .lyrics-line.active");
    activeLine?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [showLyrics, activeLyricsIndex]);


  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem("lumen-sidebar-collapsed") === "true");
  const [myWaveLoading, setMyWaveLoading] = useState(false);
  const [myWaveSettings, setMyWaveSettings] = useState({ moodEnergy: "all", diversity: "default", language: "any" });
  const [myWaveReady, setMyWaveReady] = useState(false);
  const myWaveModeRef = useRef(false);
  const myWaveBatchRef = useRef("");
  const [draggedQueueIndex, setDraggedQueueIndex] = useState<number | null>(null);
  const [shuffle, setShuffle] = useState(() => initialSession?.shuffle ?? false);
  const [repeatMode, setRepeatMode] = useState<"off" | "all" | "one">(() => initialSession?.repeatMode ?? "off");
  const [query, setQuery] = useState("");
  const [recentSearches, setRecentSearches] = useState<string[]>(() => { try { const saved = JSON.parse(localStorage.getItem("lumen-search-history") || "[]"); return Array.isArray(saved) ? saved.filter((item): item is string => typeof item === "string").slice(0, 8) : []; } catch { return []; } });
  const [searchCategory, setSearchCategory] = useState<"all"|"tracks"|"albums"|"artists">("all");
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [searchArtists, setSearchArtists] = useState<Array<{id:string;name:string;cover:string}>>([]);
  const [searchAlbums, setSearchAlbums] = useState<Array<{id:string;title:string;artist:string;cover:string}>>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [showConnect, setShowConnect] = useState(false);
  const [token, setToken] = useState("");
  const [connected, setConnected] = useState(false);
  const [accountLogin, setAccountLogin] = useState("");
  const [message, setMessage] = useState("");
  const [volume, setVolume] = useState(() => initialSession?.volume ?? 68);
  const [playbackRate, setPlaybackRate] = useState<number>(() => { const saved=Number(localStorage.getItem("lumen-playback-rate")); return [0.75,1,1.25,1.5,2].includes(saved)?saved:1; });
  const [sleepTimerEndsAt, setSleepTimerEndsAt] = useState<number|null>(null);
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState(0);
  const sleepAtTrackEndRef = useRef(false);
  const [sleepRemaining, setSleepRemaining] = useState(0);
  const lastAudibleVolumeRef = useRef(68);
  const [libraryFilter, setLibraryFilter] = useState("");
  const [selectedLibraryKeys, setSelectedLibraryKeys] = useState<string[]>([]);
  const [selectedCollectionKeys, setSelectedCollectionKeys] = useState<string[]>([]);
  const [bulkPlaylistTracks, setBulkPlaylistTracks] = useState<Track[]>([]);
  const [historyFilter, setHistoryFilter] = useState("");
  const [favoriteFilter, setFavoriteFilter] = useState("");
  const [catalogFilter, setCatalogFilter] = useState("");
  const [albumSort, setAlbumSort] = useState<"title"|"artist"|"count">(() => initialPreferences.albumSort);
  const [artistSort, setArtistSort] = useState<"name"|"count">(() => initialPreferences.artistSort);
  const [playlistFilter, setPlaylistFilter] = useState("");
  const [playlistSort, setPlaylistSort] = useState<"name"|"count">(() => initialPreferences.playlistSort);
  const [librarySort, setLibrarySort] = useState<"added"|"title"|"artist"|"album">(() => initialPreferences.librarySort);
  const [theme, setTheme] = useState<"light" | "dark">(() => initialPreferences.theme);
  const [trackNotifications, setTrackNotifications] = useState(() => initialPreferences.trackNotifications);
  const [closeToTray, setCloseToTray] = useState(() => initialPreferences.closeToTray);
  const [launchAtLogin, setLaunchAtLogin] = useState(() => initialPreferences.launchAtLogin);
  const [liked, setLiked] = useState<string[]>(() => { try { const value = JSON.parse(localStorage.getItem("lumen-favorites") || "[]"); return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string" && id.length > 0))].slice(0, 5000) : []; } catch { return []; } });
  const [libraryTracks, setLibraryTracks] = useState<Track[]>(demoTracks);
  const [tracks, setTracks] = useState<Track[]>(initialQueue?.tracks || demoTracks);
  const [recentTracks, setRecentTracks] = useState<Track[]>(() => readStoredTracks("lumen-history", 50));
  const [playlists, setPlaylists] = useState<Array<{id:string;title:string;trackCount:number;cover:string}>>([]);
  const [localPlaylists,setLocalPlaylists] = useState<LocalPlaylist[]>(() => { try { const value=JSON.parse(localStorage.getItem("lumen-local-playlists")||"[]"); if(!Array.isArray(value))return []; return value.filter((p:any)=>p&&typeof p.id==="string"&&typeof p.title==="string"&&Array.isArray(p.tracks)).slice(0,100).map((p:any)=>({id:p.id.slice(0,200),title:p.title.trim().slice(0,60)||"Без названия",createdAt:Number.isFinite(p.createdAt)?p.createdAt:Date.now(),tracks:p.tracks.map(sanitizeTrack).filter((track:Track|null):track is Track=>track!==null).slice(0,500)})); } catch { return []; } });
  const [showPlaylistModal,setShowPlaylistModal]=useState(false);
  const [playlistDraft,setPlaylistDraft]=useState("");
  const [editingPlaylistId,setEditingPlaylistId]=useState<string|null>(null);
  const [playlistSeedTracks,setPlaylistSeedTracks]=useState<Track[]>([]);
  const playlistImportInputRef=useRef<HTMLInputElement|null>(null);
  const [trackToAdd,setTrackToAdd]=useState<Track|null>(null);
  const [showAddTrackModal,setShowAddTrackModal]=useState(false);
  const [showBulkPlaylistModal,setShowBulkPlaylistModal]=useState(false);
  const [entity, setEntity] = useState<{kind:"playlist"|"album"|"artist";id:string;title:string;subtitle:string;cover:string;tracks:Track[];local?:boolean}|null>(null);
  const [entityLoading, setEntityLoading] = useState(false);
  const [entityTrackFilter, setEntityTrackFilter] = useState("");
  const [entityTrackSort, setEntityTrackSort] = useState<"default"|"title"|"artist">("default");
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryLoaded, setLibraryLoaded] = useState(false);
  const loadLibrary = async () => {
    if (!window.lumen) return;
    const requestId = ++libraryRequestRef.current;
    setLibraryLoading(true);
    try {
      const result = await window.lumen.getLibrary();
      if (requestId !== libraryRequestRef.current) return;
      if (!result.ok) {
        setLibraryLoaded(false);
        setMessage(result.error || "Не удалось загрузить медиатеку.");
        return;
      }
      const loadedLibraryTracks = result.tracks || [];
      setLibraryTracks(loadedLibraryTracks);
      const restoredQueue = initialQueue;
      if (restoredQueue?.tracks.length) {
        setTracks(restoredQueue.tracks);
        queueRef.current = restoredQueue.tracks;
        setCurrent(restoredQueue.current);
        currentRef.current = restoredQueue.current;
      } else {
        setTracks(loadedLibraryTracks);
        queueRef.current = loadedLibraryTracks;
        setCurrent(0);
        currentRef.current = 0;
      }
      setPlaylists(result.playlists || []);
      setAccountLogin(result.account?.login || accountLogin);
      setConnected(true);
      setLibraryLoaded(true);
      if (result.warning) setMessage(result.warning);
    } catch (error) {
      if (requestId === libraryRequestRef.current) {
        console.error("[LUMEN library]", error);
        setLibraryLoaded(false);
        setMessage("Не удалось обновить медиатеку. Проверь подключение к интернету и попробуй ещё раз.");
      }
    } finally {
      if (requestId === libraryRequestRef.current) setLibraryLoading(false);
    }
  };
  useEffect(() => {
    window.lumen?.hasToken().then(async exists => {
      if (!exists) return;
      const result = await window.lumen?.validateToken();
      setConnected(Boolean(result?.ok));
      if (result?.ok && result.account?.login) {
        setAccountLogin(result.account.login);
        loadLibrary();
      }
      if (result && !result.ok) setMessage(result.error || "Токен нужно проверить.");
    }).catch(() => {});
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("lumen-theme", theme);
      localStorage.setItem("lumen-preferences", JSON.stringify({ version: 1, active, theme, albumSort, artistSort, playlistSort, librarySort, showQueue, trackNotifications, closeToTray, launchAtLogin }));
    } catch (error) { console.warn("[LUMEN preferences] Could not save preferences", error); }
  }, [active, theme, albumSort, artistSort, playlistSort, librarySort, showQueue, trackNotifications, closeToTray, launchAtLogin]);
  useEffect(() => {
    window.lumen?.setDesktopPreferences({ closeToTray, trackNotifications, launchAtLogin });
  }, [closeToTray, trackNotifications, launchAtLogin]);
  useEffect(() => { try { localStorage.setItem("lumen-history", JSON.stringify(recentTracks.slice(0, 50))); } catch {} }, [recentTracks]);
  useEffect(() => { try { localStorage.setItem("lumen-favorites", JSON.stringify(liked)); } catch {} }, [liked]);
  useEffect(() => {
    queueRef.current = tracks;
    currentRef.current = current;
    const persist = () => {
      const safeQueue = tracks.filter(track => track && typeof track.id === "string" && track.id.length > 0).slice(0, 500);
      const safeCurrent = Math.min(current, Math.max(0, safeQueue.length - 1));
      const active = safeQueue[safeCurrent];
      const position = playingTrackIdRef.current === active?.id
        ? audioRef.current?.currentTime || 0
        : initialSession?.trackId === active?.id ? initialSession?.position ?? 0 : 0;
      try {
        localStorage.setItem("lumen-queue", JSON.stringify({ tracks: tracks.slice(0, 500), current: Math.min(current, Math.max(0, tracks.length - 1)) }));
        localStorage.setItem("lumen-session", JSON.stringify({ queue: safeQueue, current: safeCurrent, trackId: active?.id || "", position, volume, shuffle, repeatMode }));
      } catch {}
    };
    persist();
    window.addEventListener("pagehide", persist);
    return () => window.removeEventListener("pagehide", persist);
  }, [tracks, current, volume, shuffle, repeatMode]);

  useEffect(() => {
    try { localStorage.setItem("lumen-search-history", JSON.stringify(recentSearches.slice(0, 8))); } catch {}
  }, [recentSearches]);

  useEffect(()=>{try{localStorage.setItem("lumen-local-playlists",JSON.stringify(localPlaylists));}catch{}},[localPlaylists]);
  const runRecentSearch = (term: string) => {
    setQuery(term);
    setEntity(null);
    setActive("Поиск");
    searchInputRef.current?.focus();
  };
  const clearSearchHistory = () => setRecentSearches([]);

  useEffect(() => {
    const requestId = ++searchRequestRef.current;
    const searchTerm = query.trim();
    if (searchTerm.length < 2) {
      setSearchResults([]);
      setSearchArtists([]);
      setSearchAlbums([]);
      setSearchLoading(false);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!window.lumen) {
        setSearchLoading(false);
        return;
      }
      setSearchLoading(true);
      try {
        const result = await window.lumen.searchMusic(searchTerm);
        if (cancelled || requestId !== searchRequestRef.current) return;
        if (result.ok) {
          setRecentSearches(previous => [searchTerm, ...previous.filter(item => item.toLocaleLowerCase() !== searchTerm.toLocaleLowerCase())].slice(0, 8));
          setSearchResults(result.tracks || []);
          setSearchArtists(result.artists || []);
          setSearchAlbums(result.albums || []);
        } else {
          setSearchResults([]);
          setSearchArtists([]);
          setSearchAlbums([]);
          setMessage(result.error || "Поиск временно недоступен.");
        }
      } catch (error) {
        if (!cancelled && requestId === searchRequestRef.current) {
          console.error("[LUMEN search]", error);
          setSearchResults([]);
          setSearchArtists([]);
          setSearchAlbums([]);
          setMessage("Не удалось выполнить поиск. Проверь подключение и попробуй ещё раз.");
        }
      } finally {
        if (!cancelled && requestId === searchRequestRef.current) setSearchLoading(false);
      }
    }, 350);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query]);
  const startMyWave = async () => {
    if (!window.lumen) { setMessage("Радио доступно в установленной версии LUMEN."); return; }
    setMyWaveLoading(true);
    setPlaybackError("");
    try {
      const result = await window.lumen.getMyWave();
      if (!result.ok || !result.tracks?.length) {
        setMessage(result.error || "Яндекс не вернул треки для Моей волны.");
        return;
      }
      myWaveModeRef.current = true;
      myWaveBatchRef.current = result.batchId || "";
      setMyWaveReady(true);
      commitQueue(result.tracks, 0);
      setActive("Радио");
      await window.lumen.radioFeedback({ event: "radioStarted", batchId: result.batchId || "" });
      await playTrack(0, result.tracks[0], result.tracks);
    } catch (error) {
      console.error("[LUMEN My Wave]", error);
      setMessage("Не удалось запустить Мою волну. Проверь подключение Яндекс Музыки.");
    } finally { setMyWaveLoading(false); }
  };
  const updateMyWaveSettings = async (next: typeof myWaveSettings) => {
    setMyWaveSettings(next);
    try {
      const result = await window.lumen?.setMyWaveSettings(next);
      if (!result?.ok) setMessage(result?.error || "Не удалось сохранить настройки волны.");
      else setMessage("Настройки Моей волны обновлены. Перезапусти волну, чтобы применить их.");
    } catch { setMessage("Не удалось сохранить настройки Моей волны."); }
  };
  const playTrack = async (index: number, trackOverride?: Track, queueOverride?: Track[]) => {
    const requestId = ++playRequestRef.current;
    const queue = queueOverride || tracks;
    const track = trackOverride || queue[index];
    if (!track) return;
    queueRef.current = queue;
    currentRef.current = index;
    if (!track.id) {
      setPlaybackLoading(false);
      setPlaybackError("Этот демонстрационный трек нельзя воспроизвести. Обнови медиатеку Яндекс Музыки.");
      setPlaying(false);
      playingTrackIdRef.current = null;
      return;
    }
    if (queueOverride) setTracks(queue);
    setCurrent(index);
    setCurrentTime(0);
    setDuration(0);
    setPlaybackLoading(true);
    setPlaybackError("");
    let result: Awaited<ReturnType<NonNullable<typeof window.lumen>["getStreamUrl"]>> | undefined;
    try {
      result = await window.lumen?.getStreamUrl(track.id);
    } catch (error) {
      if (requestId !== playRequestRef.current) return;
      console.error("[LUMEN stream]", error);
      setPlaybackLoading(false);
      setPlaying(false);
      playingTrackIdRef.current = null;
      setPlaybackError("Не удалось получить аудиопоток. Проверь подключение и попробуй ещё раз.");
      setMessage("Не удалось получить аудиопоток. Проверь подключение и попробуй ещё раз.");
      return;
    }
    if (requestId !== playRequestRef.current) return;
    setPlaybackLoading(false);
    if (!result?.ok || !result.url) {
      setPlaying(false);
      playingTrackIdRef.current = null;
      setPlaybackError(result?.error || "Не удалось получить аудиопоток.");
      setMessage(result?.error || "Не удалось получить аудиопоток.");
      return;
    }
    const audio = audioRef.current || new Audio();
    audioRef.current = audio;
    audio.playbackRate = playbackRate;
    const resumeAt = resumePositionRef.current?.trackId === track.id ? resumePositionRef.current.position : 0;
    resumePositionRef.current = null;
    if (resumeAt > 1) {
      const restorePosition = () => {
        if (requestId !== playRequestRef.current) return;
        try {
          const maxPosition = Number.isFinite(audio.duration) ? Math.max(0, audio.duration - 1) : resumeAt;
          audio.currentTime = Math.min(resumeAt, maxPosition);
          setCurrentTime(audio.currentTime);
        } catch {}
      };
      audio.addEventListener("loadedmetadata", restorePosition, { once: true });
    }
    playingTrackIdRef.current = track.id;
    audio.src = result.url;
    audio.volume = volume / 100;
    audio.onended = async () => {
      if (requestId !== playRequestRef.current) return;
      if (sleepAtTrackEndRef.current) {
        sleepAtTrackEndRef.current = false;
        setSleepTimerMinutes(0);
        setPlaying(false);
        setMessage("Таймер сна завершён. Трек доиграл до конца.");
        return;
      }
      const latestQueue = queueRef.current;
      const latestIndex = currentRef.current;
      if (myWaveModeRef.current) {
        const finishedTrack = latestQueue[latestIndex];
        if (finishedTrack?.id) void window.lumen?.radioFeedback({ event: "trackFinished", trackId: finishedTrack.id, batchId: myWaveBatchRef.current, totalPlayedSeconds: Math.max(0, Math.round(audio.duration || currentTime)) });
        if (latestIndex >= latestQueue.length - 1) {
          try {
            const more = await window.lumen?.getMyWave(finishedTrack?.id);
            if (requestId !== playRequestRef.current) return;
            if (more?.ok && more.tracks?.length) {
              myWaveBatchRef.current = more.batchId || myWaveBatchRef.current;
              const extended = [...latestQueue, ...more.tracks].slice(0, 500);
              commitQueue(extended, latestIndex);
              playTrack(latestIndex + 1, extended[latestIndex + 1], extended);
            } else setPlaying(false);
          } catch { setPlaying(false); setMessage("Не удалось продолжить Мою волну. Попробуй запустить её снова."); }
          return;
        }
        const waveNext = latestIndex + 1;
        playTrack(waveNext, latestQueue[waveNext], latestQueue);
        return;
      }
      if (repeatRef.current === "one") { audio.currentTime = 0; audio.play().catch(() => setPlaying(false)); return; }
      if (!latestQueue.length || latestIndex >= latestQueue.length - 1) {
        if (repeatRef.current === "all" && latestQueue.length) { playTrack(0, latestQueue[0], latestQueue); return; }
        setPlaying(false); return;
      }
      const next = shuffleRef.current && latestQueue.length > 1 ? (latestIndex + 1 + Math.floor(Math.random() * (latestQueue.length - 1))) % latestQueue.length : latestIndex + 1;
      playTrack(next, latestQueue[next], latestQueue);
    };
    audio.onerror = () => {
      if (requestId !== playRequestRef.current) return;
      setPlaying(false);
      setPlaybackLoading(false);
      playingTrackIdRef.current = null;
      setPlaybackError("Не удалось воспроизвести поток. Попробуй другой трек.");
    };
    try {
      await audio.play();
      if (requestId !== playRequestRef.current) return;
      setPlaying(true);
      if (myWaveModeRef.current) void window.lumen?.radioFeedback({ event: "trackStarted", trackId: track.id || "", batchId: myWaveBatchRef.current });
      if (trackNotifications) window.lumen?.notifyTrack({ title: track.title, artist: track.artist });
      setRecentTracks(old => [track, ...old.filter(item => item.id ? item.id !== track.id : !(item.title === track.title && item.artist === track.artist))].slice(0, 50));
    } catch (error) {
      if (requestId !== playRequestRef.current) return;
      console.error("[LUMEN playback]", error);
      setPlaying(false);
      setPlaybackError("Браузерный аудиодвижок не смог запустить этот поток.");
    }
  };
  const saveToken = async () => {
    if (!token.trim()) { setMessage("Вставь токен, чтобы продолжить."); return; }
    if (!window.lumen) { setMessage("Хранилище доступно в установленной Windows-версии."); return; }
    const result = await window.lumen.saveToken(token);
    setMessage(result.ok ? `Аккаунт подключён: ${result.account?.login || "Яндекс Музыка"}. Токен сохранён в защищённом хранилище.` : (result.error || "Не удалось проверить токен."));
    if (result.ok) { setConnected(true); setAccountLogin(result.account?.login || ""); setToken(""); await loadLibrary(); }
  };
  const openEntity = async (kind: "playlist"|"album"|"artist", id: string) => {
    const requestId = ++entityRequestRef.current;
    setEntityTrackFilter("");
    setEntityTrackSort("default");
    setEntityLoading(true);
    setEntity(null);
    setActive(kind === "playlist" ? "Плейлисты" : kind === "album" ? "Альбомы" : "Исполнители");
    try {
      const result = await window.lumen?.getCatalogEntity(kind, id);
      if (requestId !== entityRequestRef.current) return;
      if (!result?.ok) { setMessage(result?.error || "Не удалось открыть страницу."); return; }
      setEntity({kind, id, title:result.title || "Без названия", subtitle:result.subtitle || "", cover:result.cover || "", tracks:result.tracks || []});
    } catch (error) {
      if (requestId === entityRequestRef.current) {
        console.error("[LUMEN catalog]", error);
        setMessage("Не удалось открыть страницу. Проверь подключение и попробуй ещё раз.");
      }
    } finally {
      if (requestId === entityRequestRef.current) setEntityLoading(false);
    }
  };
  const albumCards = useMemo(() => { const map = new Map<string,{id:string;title:string;artist:string;cover:string;count:number}>(); libraryTracks.forEach(t => { if(t.albumId) { const item=map.get(t.albumId); if(item) item.count+=1; else map.set(t.albumId,{id:t.albumId,title:t.album,artist:t.artist,cover:t.cover,count:1}); } }); return Array.from(map.values()).sort((a,b)=>a.title.localeCompare(b.title,"ru")); }, [libraryTracks]);
  const featuredAlbums = useMemo(() => [...albumCards].sort((a,b)=>b.count-a.count || a.title.localeCompare(b.title,"ru")).slice(0,4), [albumCards]);
  const visibleAlbumCards = useMemo(() => albumCards.filter(item=>(item.title+" "+item.artist).toLowerCase().includes(catalogFilter.trim().toLowerCase())).sort((a,b) => albumSort === "artist" ? a.artist.localeCompare(b.artist,"ru") || a.title.localeCompare(b.title,"ru") : albumSort === "count" ? b.count-a.count || a.title.localeCompare(b.title,"ru") : a.title.localeCompare(b.title,"ru")),[albumCards,catalogFilter,albumSort]);
  const artistCards = useMemo(() => { const map = new Map<string,{id:string;name:string;cover:string;count:number}>(); libraryTracks.forEach(t => { if(t.artistId) { const item=map.get(t.artistId); if(item) item.count+=1; else map.set(t.artistId,{id:t.artistId,name:t.artist.split(",")[0],cover:t.cover,count:1}); } }); return Array.from(map.values()).sort((a,b)=>a.name.localeCompare(b.name,"ru")); }, [libraryTracks]);
  const visibleArtistCards = useMemo(() => artistCards.filter(item=>item.name.toLowerCase().includes(catalogFilter.trim().toLowerCase())).sort((a,b) => artistSort === "count" ? b.count-a.count || a.name.localeCompare(b.name,"ru") : a.name.localeCompare(b.name,"ru")),[artistCards,catalogFilter,artistSort]);
  const visiblePlaylists = useMemo(() => playlists.filter(item => item.title.toLowerCase().includes(playlistFilter.trim().toLowerCase())).sort((left,right) => playlistSort === "count" ? right.trackCount-left.trackCount : left.title.localeCompare(right.title,"ru")), [playlists,playlistFilter,playlistSort]);
  const visibleLocalPlaylists=useMemo(()=>localPlaylists.filter(p=>p.title.toLowerCase().includes(playlistFilter.trim().toLowerCase())).sort((a,b)=>playlistSort==="count"?b.tracks.length-a.tracks.length:a.title.localeCompare(b.title,"ru")),[localPlaylists,playlistFilter,playlistSort]);
  const visibleEntityTracks = useMemo(() => {
    if (!entity) return [];
    const needle = entityTrackFilter.trim().toLowerCase();
    return entity.tracks.map((track,index)=>({track,index})).filter(({track}) => !needle || `${track.title} ${track.artist} ${track.album}`.toLowerCase().includes(needle)).sort((left,right) => entityTrackSort === "title" ? left.track.title.localeCompare(right.track.title,"ru") : entityTrackSort === "artist" ? left.track.artist.localeCompare(right.track.artist,"ru") : left.index-right.index).map(item=>item.track);
  }, [entity,entityTrackFilter,entityTrackSort]);
  const saveLocalPlaylist=()=>{const title=playlistDraft.trim().slice(0,60);if(!title)return;if(editingPlaylistId){setLocalPlaylists(old=>old.map(p=>p.id===editingPlaylistId?{...p,title}:p));if(entity?.id===editingPlaylistId)setEntity(old=>old?{...old,title}:old);setMessage("Название плейлиста изменено.");setEditingPlaylistId(null);}else{if(localPlaylists.length>=100){setMessage("Достигнут лимит в 100 локальных плейлистов.");return;}const source=trackToAdd?[trackToAdd]:bulkPlaylistTracks.length?bulkPlaylistTracks:playlistSeedTracks;const seen=new Set<string>();const initialTracks=source.filter(track=>{const key=trackKey(track);if(seen.has(key))return false;seen.add(key);return true;}).slice(0,500);const p:LocalPlaylist={id:"local-"+Date.now()+"-"+Math.random().toString(36).slice(2,7),title,tracks:initialTracks,createdAt:Date.now()};setLocalPlaylists(old=>[p,...old].slice(0,100));setTrackToAdd(null);setBulkPlaylistTracks([]);setPlaylistSeedTracks([]);setShowAddTrackModal(false);setMessage("Создан плейлист «"+title+"» · "+initialTracks.length+" треков"+(source.length>initialTracks.length?". Повторы удалены или достигнут лимит в 500 треков.":"."));}setPlaylistDraft("");setShowPlaylistModal(false);};
  const beginCreatePlaylist=()=>{setEditingPlaylistId(null);setPlaylistDraft("");setShowPlaylistModal(true);};
  const saveQueueAsPlaylist=()=>{const queue=queueRef.current;if(!queue.length){setMessage("Очередь пуста — нечего сохранять.");return;}setTrackToAdd(null);setBulkPlaylistTracks([]);setPlaylistSeedTracks([...queue]);setEditingPlaylistId(null);setPlaylistDraft("Моя очередь");setShowPlaylistModal(true);};
  const beginRenamePlaylist=(p:LocalPlaylist)=>{setEditingPlaylistId(p.id);setPlaylistDraft(p.title);setShowPlaylistModal(true);};
  const duplicateLocalPlaylist=(p:LocalPlaylist)=>{if(localPlaylists.length>=100){setMessage("Достигнут лимит в 100 локальных плейлистов.");return;}const copy:LocalPlaylist={...p,id:"local-"+Date.now()+"-"+Math.random().toString(36).slice(2,7),title:(p.title+" — копия").slice(0,60),tracks:[...p.tracks],createdAt:Date.now()};setLocalPlaylists(old=>[copy,...old]);setMessage("Создана копия плейлиста «"+p.title+"».");};
  const addTrackToPlaylist=(track:Track,id:string)=>{const target=localPlaylists.find(p=>p.id===id);if(!target)return;const exists=target.tracks.some(item=>trackKey(item)===trackKey(track));if(exists){setMessage("Этот трек уже есть в плейлисте «"+target.title+"».");return;}if(target.tracks.length>=500){setMessage("Плейлист достиг лимита в 500 треков.");return;}const next=[...target.tracks,track];setLocalPlaylists(old=>old.map(p=>p.id===id?{...p,tracks:next}:p));if(entity?.id===id)setEntity(old=>old?{...old,tracks:next,subtitle:next.length+" треков · плейлист LUMEN"}:old);setShowAddTrackModal(false);setTrackToAdd(null);setMessage("Добавлено в «"+target.title+"»: "+track.title);};
  const bulkAddSelectedToPlaylist=(id:string)=>{const target=localPlaylists.find(p=>p.id===id);if(!target||!bulkPlaylistTracks.length)return;const existing=new Set(target.tracks.map(trackKey));const additions=bulkPlaylistTracks.filter(track=>!existing.has(trackKey(track)));if(!additions.length){setMessage("Все выбранные треки уже есть в «"+target.title+"».");setShowBulkPlaylistModal(false);setBulkPlaylistTracks([]);return;}const next=[...target.tracks,...additions].slice(0,500);setLocalPlaylists(old=>old.map(p=>p.id===id?{...p,tracks:next}:p));if(entity?.id===id)setEntity(old=>old?{...old,tracks:next,subtitle:next.length+" треков · плейлист LUMEN"}:old);setShowBulkPlaylistModal(false);setBulkPlaylistTracks([]);setMessage("В «"+target.title+"» добавлено треков: "+(next.length-target.tracks.length)+(additions.length>next.length-target.tracks.length?". Достигнут лимит в 500 треков.":""));};
  const openAddTrack=(track:Track)=>{setTrackToAdd(track);setShowAddTrackModal(true);};
  const openLocalPlaylist=(p:LocalPlaylist)=>{setEntity({kind:"playlist",id:p.id,title:p.title,subtitle:p.tracks.length+" треков · плейлист LUMEN",cover:p.tracks.find(t=>t.cover.startsWith("http"))?.cover||"",tracks:p.tracks,local:true});setActive("Плейлисты");setEntityTrackFilter("");setEntityTrackSort("default");};
  const deleteLocalPlaylist=(id:string)=>{setLocalPlaylists(old=>old.filter(p=>p.id!==id));if(entity?.id===id)setEntity(null);setMessage("Локальный плейлист удалён.");};
  const moveLocalPlaylistTrack=(track:Track,direction:-1|1)=>{if(!entity?.local)return;const from=entity.tracks.findIndex(item=>trackKey(item)===trackKey(track));const to=from+direction;if(from<0||to<0||to>=entity.tracks.length)return;const next=[...entity.tracks];[next[from],next[to]]=[next[to],next[from]];setLocalPlaylists(old=>old.map(p=>p.id===entity.id?{...p,tracks:next}:p));setEntity(old=>old?{...old,tracks:next}:old);};
  const exportLocalPlaylists=()=>{const payload={format:"lumen-playlists",version:1,exportedAt:new Date().toISOString(),playlists:localPlaylists};const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const anchor=document.createElement("a");anchor.href=url;anchor.download="lumen-playlists-backup.json";document.body.appendChild(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(url);setMessage("Резервная копия плейлистов подготовлена.");};
  const importLocalPlaylists=async(file:File)=>{try{if(file.size>10*1024*1024)throw new Error("large");const payload=JSON.parse(await file.text());if(payload?.format!=="lumen-playlists"||payload?.version!==1||!Array.isArray(payload.playlists))throw new Error("invalid");const imported=payload.playlists.slice(0,100).filter((p:any)=>p&&typeof p.title==="string"&&Array.isArray(p.tracks)).map((p:any,index:number)=>({id:"local-import-"+Date.now()+"-"+index+"-"+Math.random().toString(36).slice(2,5),title:p.title.trim().slice(0,60)||"Импортированный плейлист",createdAt:Number.isFinite(p.createdAt)?p.createdAt:Date.now(),tracks:p.tracks.slice(0,500).map(sanitizeTrack).filter((track:Track|null):track is Track=>track!==null)}));if(!imported.length)throw new Error("empty");const available=Math.max(0,100-localPlaylists.length);const accepted=imported.slice(0,available);setLocalPlaylists(old=>[...accepted,...old].slice(0,100));setMessage(accepted.length?"Импортировано плейлистов: "+accepted.length+".":"Достигнут лимит в 100 плейлистов.");}catch{setMessage("Не удалось импортировать файл. Нужна резервная копия LUMEN в формате JSON (до 10 МБ).");}};

  const commitQueue = (next: Track[], nextCurrent = currentRef.current) => {
    const safeQueue = next.slice(0, 500);
    const safeCurrent = safeQueue.length ? Math.max(0, Math.min(nextCurrent, safeQueue.length - 1)) : 0;
    queueRef.current = safeQueue;
    currentRef.current = safeCurrent;
    setTracks(safeQueue);
    setCurrent(safeCurrent);
  };
  const addCollectionToQueue = (collection: Track[]) => {
    if (!collection.length) return;
    const queue = queueRef.current;
    const added = Math.min(collection.length, Math.max(0, 500 - queue.length));
    if (added) commitQueue([...queue, ...collection.slice(0, added)]);
    setMessage(added ? `Добавлено в очередь: ${added} ${added === 1 ? "трек" : added < 5 ? "трека" : "треков"}${added < collection.length ? ". Достигнут лимит очереди в 500 треков." : ""}` : "Очередь достигла лимита в 500 треков.");
  };
  const entityArtistAlbums = useMemo(() => {
    if (entity?.kind !== "artist") return [];
    const albums = new Map<string,{id:string;title:string;cover:string;artist:string;count:number}>();
    libraryTracks.filter(track => track.albumId && (track.artistId === entity.id || track.artist.toLowerCase().includes(entity.title.toLowerCase()))).forEach(track => {
      const existing = albums.get(track.albumId!);
      if (existing) existing.count += 1;
      else albums.set(track.albumId!, {id:track.albumId!,title:track.album,cover:track.cover,artist:track.artist,count:1});
    });
    return Array.from(albums.values()).sort((left,right)=>left.title.localeCompare(right.title,"ru"));
  }, [entity,libraryTracks]);
  const filtered = useMemo(() => tracks.filter(t => (t.title + t.artist + t.album).toLowerCase().includes(query.toLowerCase())), [query]);
  const sortedLibraryTracks = useMemo(() => libraryTracks.map((track,index)=>({track,index})).filter(({track}) => (track.title+" "+track.artist+" "+track.album).toLowerCase().includes(libraryFilter.trim().toLowerCase())).sort((a,b) => librarySort === "added" ? a.index-b.index : String(a.track[librarySort]).localeCompare(String(b.track[librarySort]),"ru")), [libraryTracks,libraryFilter,librarySort]);
  const selectedLibraryTracks = useMemo(() => libraryTracks.filter(track => selectedLibraryKeys.includes(trackKey(track))), [libraryTracks,selectedLibraryKeys]);
  const allVisibleLibrarySelected = sortedLibraryTracks.length > 0 && sortedLibraryTracks.every(({track}) => selectedLibraryKeys.includes(trackKey(track)));
  useEffect(() => {
    const validKeys = new Set(libraryTracks.map(trackKey));
    setSelectedLibraryKeys(previous => previous.filter(key => validKeys.has(key)));
  }, [libraryTracks]);
  const favoriteTracks = useMemo(() => {
    const knownTracks = new Map<string, Track>();
    [...libraryTracks, ...recentTracks, ...tracks].forEach(track => knownTracks.set(trackKey(track), track));
    return Array.from(knownTracks.values()).filter(track => liked.includes(trackKey(track)));
  }, [libraryTracks, recentTracks, tracks, liked]);
  const smartMixTracks = useMemo(() => { const unique = new Map<string, Track>(); [...favoriteTracks, ...recentTracks, ...libraryTracks].forEach(track => { const key=trackKey(track); if(!unique.has(key)) unique.set(key,track); }); return Array.from(unique.values()).slice(0,8); }, [favoriteTracks,recentTracks,libraryTracks]);
  const visibleHistoryTracks = useMemo(() => recentTracks.filter(track => (track.title+" "+track.artist+" "+track.album).toLowerCase().includes(historyFilter.trim().toLowerCase())), [recentTracks,historyFilter]);
  const visibleFavoriteTracks = useMemo(() => favoriteTracks.filter(track => (track.title+" "+track.artist+" "+track.album).toLowerCase().includes(favoriteFilter.trim().toLowerCase())), [favoriteTracks,favoriteFilter]);
  const activeCollectionTracks = entity ? visibleEntityTracks : active === "История" ? visibleHistoryTracks : active === "Избранное" ? visibleFavoriteTracks : [];
  const selectedCollectionTracks = useMemo(() => activeCollectionTracks.filter(track => selectedCollectionKeys.includes(trackKey(track))), [activeCollectionTracks, selectedCollectionKeys]);
  const allVisibleCollectionSelected = activeCollectionTracks.length > 0 && activeCollectionTracks.every(track => selectedCollectionKeys.includes(trackKey(track)));
  useEffect(() => { setSelectedCollectionKeys([]); }, [active, entity?.id]);
  const activeTrack = tracks[current] || demoTracks[0];
  useEffect(() => {
    window.lumen?.updateTrayState({ title: activeTrack.title || "LUMEN", artist: activeTrack.artist || "", playing });
     window.lumen?.updateMiniPlayerState({ title: activeTrack.title || "LUMEN", artist: activeTrack.artist || "", cover: activeTrack.cover || "", playing, currentTime, duration });
  }, [activeTrack.id, activeTrack.title, activeTrack.artist, activeTrack.cover, playing, currentTime, duration]);
  useEffect(() => { if (audioRef.current) audioRef.current.volume = volume / 100; }, [volume]);
  useEffect(() => { repeatRef.current = repeatMode; }, [repeatMode]);
  useEffect(() => { shuffleRef.current = shuffle; }, [shuffle]);
  const toggleLike = (track: Track) => { const key = trackKey(track); setLiked(old => old.includes(key) ? old.filter(x => x !== key) : [...old, key]); };
  const toggleLibrarySelection = (track: Track) => { const key = trackKey(track); setSelectedLibraryKeys(old => old.includes(key) ? old.filter(item => item !== key) : [...old, key]); };
  const toggleVisibleLibrarySelection = () => {
    const visibleKeys = sortedLibraryTracks.map(({track}) => trackKey(track));
    setSelectedLibraryKeys(old => allVisibleLibrarySelected ? old.filter(key => !visibleKeys.includes(key)) : Array.from(new Set([...old, ...visibleKeys])));
  };
  const clearLibrarySelection = () => setSelectedLibraryKeys([]);
  const toggleCollectionSelection = (track:Track) => { const key=trackKey(track); setSelectedCollectionKeys(old=>old.includes(key)?old.filter(item=>item!==key):[...old,key]); };
  const toggleVisibleCollectionSelection = () => { const keys=activeCollectionTracks.map(trackKey); setSelectedCollectionKeys(old=>allVisibleCollectionSelected?old.filter(key=>!keys.includes(key)):Array.from(new Set([...old,...keys]))); };
  const openBulkPlaylistFor = (collection:Track[]) => { if(!collection.length)return; setBulkPlaylistTracks(collection); setShowBulkPlaylistModal(true); };
  const addSelectedLibraryToFavorites = () => {
    if (!selectedLibraryTracks.length) return;
    setLiked(old => Array.from(new Set([...old, ...selectedLibraryTracks.map(trackKey)])));
    setMessage(`Добавлено в избранное: ${selectedLibraryTracks.length} треков`);
  };
  const playCollectionTrack = (collection: Track[], index: number) => { setTracks(collection); queueRef.current = collection; currentRef.current = index; playTrack(index, collection[index], collection); };
  const playAdjacent = (direction: -1 | 1) => {
    const queue = queueRef.current;
    if (direction === 1 && myWaveModeRef.current) {
      const currentWaveTrack = queue[currentRef.current];
      if (currentWaveTrack?.id) void window.lumen?.radioFeedback({ event: "skip", trackId: currentWaveTrack.id, batchId: myWaveBatchRef.current, totalPlayedSeconds: Math.max(0, Math.round(audioRef.current?.currentTime || 0)) });
    }
    const index = currentRef.current;
    if (!queue.length) return;
    if (direction === -1 && audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    const next = direction === -1
      ? (index + queue.length - 1) % queue.length
      : shuffleRef.current && queue.length > 1
        ? (index + 1 + Math.floor(Math.random() * (queue.length - 1))) % queue.length
        : (index + 1) % queue.length;
    playTrack(next, queue[next], queue);
  };
  const moveQueueTrack = (from: number, to: number) => {
    const queue = queueRef.current;
    const activeIndex = currentRef.current;
    if (from <= activeIndex || to <= activeIndex || from >= queue.length || to >= queue.length || from === to) return;
    const next = [...queue];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    commitQueue(next, activeIndex);
  };
  const shuffleUpcoming = () => {
    const queue = queueRef.current;
    const activeIndex = currentRef.current;
    const upcoming = queue.slice(activeIndex + 1);
    if (upcoming.length < 2) { setMessage("В очереди недостаточно треков для перемешивания."); return; }
    for (let i = upcoming.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [upcoming[i], upcoming[j]] = [upcoming[j], upcoming[i]];
    }
    commitQueue([...queue.slice(0, activeIndex + 1), ...upcoming], activeIndex);
    setMessage("Следующие треки перемешаны.");
  };
  const reverseUpcoming = () => {
    const queue = queueRef.current;
    const activeIndex = currentRef.current;
    const upcoming = queue.slice(activeIndex + 1);
    if (upcoming.length < 2) { setMessage("Недостаточно треков, чтобы изменить порядок."); return; }
    commitQueue([...queue.slice(0, activeIndex + 1), ...upcoming.reverse()], activeIndex);
    setMessage("Порядок следующих треков обращён.");
  };
  const removeDuplicateUpcoming = () => {
    const queue = queueRef.current;
    const activeIndex = currentRef.current;
    const seen = new Set(queue.slice(0, activeIndex + 1).map(trackKey));
    const upcoming = queue.slice(activeIndex + 1);
    const unique = upcoming.filter(track => {
      const key = trackKey(track);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const removed = upcoming.length - unique.length;
    if (!removed) { setMessage("Повторов в следующих треках не найдено."); return; }
    commitQueue([...queue.slice(0, activeIndex + 1), ...unique], activeIndex);
    setMessage(`Удалено повторов из очереди: ${removed}.`);
  };
  const clearUpcoming = () => {
    const queue = queueRef.current;
    const activeIndex = currentRef.current;
    if (queue.length <= activeIndex + 1) { setMessage("После текущего трека очередь уже пуста."); return; }
    const removed = queue.length - activeIndex - 1;
    commitQueue(queue.slice(0, activeIndex + 1), activeIndex);
    setMessage(`Убрано следующих треков: ${removed}. Текущий трек сохранён.`);
  };
  const addToQueue = (track: Track) => {
    const queue = queueRef.current;
    if (queue.length >= 500) { setMessage("Очередь достигла лимита в 500 треков."); return; }
    commitQueue([...queue, track]);
    setMessage(`Добавлено в очередь: ${track.title}`);
  };
  const playNextInQueue = (track: Track) => {
    const queue = queueRef.current;
    if (queue.length >= 500) { setMessage("Очередь достигла лимита в 500 треков."); return; }
    const next = [...queue];
    next.splice(Math.min(currentRef.current + 1, next.length), 0, track);
    commitQueue(next);
    setMessage(`Следующим будет: ${track.title}`);
  };
  const clearQueue = () => {
    const active = queueRef.current[currentRef.current];
    const keepCurrent = active ? [active] : [];
    commitQueue(keepCurrent, 0);
    setMessage(keepCurrent.length ? "Очередь очищена. Текущий трек сохранён." : "Очередь очищена.");
  };
  const removeQueueTrack = (index: number) => {
    const queue = queueRef.current;
    if (index <= currentRef.current || index >= queue.length) return;
    commitQueue(queue.filter((_, itemIndex) => itemIndex !== index));
  };
  const togglePlayback = async () => {
    const audio = audioRef.current;
    if (playbackLoading) {
      playRequestRef.current += 1;
      setPlaybackLoading(false);
      setPlaying(false);
      if (audio && !audio.paused) audio.pause();
      return;
    }
    if (!audio || !audio.src) {
      await playTrack(current);
      return;
    }
    if (audio.paused) {
      const requestId = playRequestRef.current;
      try {
        await audio.play();
        if (requestId !== playRequestRef.current) return;
        setPlaying(true);
        setPlaybackError("");
      } catch {
        if (requestId === playRequestRef.current) {
          setPlaying(false);
          setPlaybackError("Не удалось продолжить воспроизведение.");
        }
      }
    } else {
      audio.pause();
      setPlaying(false);
    }
  };
  useEffect(() => {
    const unsubscribe = window.lumen?.onMediaCommand(command => {
      if (command === "toggle") togglePlayback();
      else if (command === "next") playAdjacent(1);
      else if (command === "previous") playAdjacent(-1);
      else if (command === "open-now-playing") setShowNowPlaying(true);
    });
    return () => unsubscribe?.();
  }, [togglePlayback, playAdjacent]);

  useEffect(() => {
    if (!showLyrics) return;
    let cancelled = false;
    setLyricsLoading(true);
    setLyricsError("");
    setLyricsText("");
    setLyricsFormat("");
    if (!activeTrack.id || !window.lumen?.getLyrics) {
      setLyricsLoading(false);
      setLyricsError("Текст доступен только для треков из подключённого каталога Яндекс Музыки.");
      return;
    }
    window.lumen.getLyrics(activeTrack.id).then(result => {
      if (cancelled) return;
      if (result.ok && result.lyrics) { setLyricsText(result.lyrics); setLyricsFormat(result.format || "TEXT"); }
      else setLyricsError(result.error || "Текст песни недоступен.");
    }).catch(() => {
      if (!cancelled) setLyricsError("Не удалось загрузить текст песни.");
    }).finally(() => {
      if (!cancelled) setLyricsLoading(false);
    });
    return () => { cancelled = true; };
  }, [showLyrics, activeTrack.id]);
  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.volume = volume / 100;
    if (volume > 0) lastAudibleVolumeRef.current = volume;
  }, [volume]);
  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackRate;
    localStorage.setItem("lumen-playback-rate", String(playbackRate));
  }, [playbackRate]);
  useEffect(() => {
    if (!sleepTimerEndsAt) { setSleepRemaining(0); return; }
    const update = () => {
      const remaining = Math.max(0, Math.ceil((sleepTimerEndsAt-Date.now())/1000));
      setSleepRemaining(remaining);
      if (remaining === 0) {
        if (audioRef.current) audioRef.current.pause();
        setPlaying(false);
        setSleepTimerEndsAt(null);
        setSleepTimerMinutes(0);
        setMessage("Таймер сна завершён. Воспроизведение остановлено.");
      }
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [sleepTimerEndsAt]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target?.isContentEditable;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "f") {
        event.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (event.altKey && event.key === "ArrowLeft") { event.preventDefault(); navigateBack(); return; }
      if (event.altKey && event.key === "ArrowRight") { event.preventDefault(); navigateForward(); return; }
      if (typing || event.altKey || (event.ctrlKey || event.metaKey)) return;
      if (event.code === "Space") { event.preventDefault(); togglePlayback(); }
      else if (event.key === "ArrowRight") { event.preventDefault(); playAdjacent(1); }
      else if (event.key === "ArrowLeft") { event.preventDefault(); playAdjacent(-1); }
      else if (event.key === "ArrowUp" || event.key === "+") { event.preventDefault(); setVolume(value => Math.min(100, value + 5)); }
      else if (event.key === "ArrowDown" || event.key === "-") { event.preventDefault(); setVolume(value => Math.max(0, value - 5)); }
      else if (event.key.toLowerCase() === "m") {
        event.preventDefault();
        setVolume(value => {
          if (value > 0) { lastAudibleVolumeRef.current = value; return 0; }
          return Math.max(5, lastAudibleVolumeRef.current);
        });
      }
      else if (event.key === "Escape") {
        if (showConnect) setShowConnect(false);
        else if (showNowPlaying) setShowNowPlaying(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showConnect, showNowPlaying, current, tracks, playing, playbackLoading, shuffle, repeatMode, navigationIndex, navigationStack]);
  const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds)) return "0:00";
    return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
  };
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const savePosition = () => {
      const queue = queueRef.current;
      const index = currentRef.current;
      const active = queue[index];
      if (!active?.id || playingTrackIdRef.current !== active.id) return;
      try {
        localStorage.setItem("lumen-session", JSON.stringify({
          queue: queue.slice(0, 500), current: index, trackId: active.id,
          position: audio.currentTime || 0, volume, shuffle, repeatMode
        }));
      } catch {}
    };
    const update = () => {
      setCurrentTime(audio.currentTime || 0);
      setDuration(audio.duration || 0);
      if (Date.now() - lastSessionSaveRef.current > 4000) {
        lastSessionSaveRef.current = Date.now();
        savePosition();
      }
    };
    audio.addEventListener("timeupdate", update);
    audio.addEventListener("loadedmetadata", update);
    audio.addEventListener("durationchange", update);
    audio.addEventListener("pause", savePosition);
    return () => {
      audio.removeEventListener("timeupdate", update);
      audio.removeEventListener("loadedmetadata", update);
      audio.removeEventListener("durationchange", update);
      audio.removeEventListener("pause", savePosition);
    };
  }, [playbackLoading, volume, shuffle, repeatMode]);

  return <div className={`app-shell theme-${theme} ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
    <aside className="sidebar">
      <div className="window-controls"><span>YOUR MUSIC SPACE</span></div>
      <button className="brand" onClick={() => setActive("Слушать")}><span className="brand-mark"><AudioMark/></span><span className="brand-name">LUMEN</span></button>
      <label className="search-box"><Search size={15}/><input ref={searchInputRef} value={query} onChange={e => { setQuery(e.target.value); setEntity(null); setActive(e.target.value ? "Поиск" : "Слушать"); }} onFocus={() => { if (query) setActive("Поиск"); }} placeholder="Поиск музыки, артистов, альбомов"/>{query && <button className="search-clear" onClick={() => { setQuery(""); setActive("Поиск"); searchInputRef.current?.focus(); }} aria-label="Очистить поиск"><X size={14}/></button>}<kbd>⌘ F</kbd></label>
      <div className="side-label">НАВИГАЦИЯ</div>
      <nav className="side-nav">{mainNav.map(item => <button key={item.label} className={active === item.label ? "active" : ""} onClick={() => { setEntity(null); setActive(item.label); }}><item.icon size={17}/><span>{item.label}</span></button>)}</nav>
      <div className="side-label library-label">МЕДИАТЕКА</div>
      <nav className="side-nav library-nav">{libraryNav.map(item => <button key={item.label} className={active === item.label ? "active" : ""} onClick={() => setActive(item.label)}><item.icon size={16}/><span>{item.label}</span></button>)}</nav>
      <div className="side-playlists-head"><span>ПЛЕЙЛИСТЫ</span><button onClick={()=>setShowPlaylistModal(true)} title="Создать плейлист"><Plus size={15}/></button></div>
      <div className="side-playlists">{localPlaylists.slice(0,4).map((p,i)=><button key={p.id} onClick={()=>openLocalPlaylist(p)}><span className={`mini-art mini-${["one","two","three"][i%3]}`}/><span>{p.title}</span></button>)}{playlists.slice(0,4).map((p,i)=><button key={p.id} onClick={()=>openEntity("playlist",p.id)}><span className={`mini-art mini-${["one","two","three"][i%3]}`} style={p.cover?{backgroundImage:`url(${p.cover})`}:undefined}/><span>{p.title}</span></button>)}</div>
      <div className="sidebar-bottom"><div className="account-status"><span className={`status-dot ${connected ? "connected" : ""}`}/><div><b>{connected ? (accountLogin || "Яндекс подключён") : "Яндекс Музыка"}</b><span>{connected ? "Токен сохранён" : "Подключи аккаунт"}</span></div></div><button className="settings-link" onClick={() => { setEntity(null); setActive("Настройки"); }}><Settings size={16}/> Аккаунт и настройки</button></div>
    </aside>

    <main className="main-panel">
      <header className="toolbar"><div className="toolbar-navigation"><button className="toolbar-nav-button" onClick={navigateBack} disabled={navigationIndex <= 0} title="Назад (Alt + ←)" aria-label="Назад"><ArrowLeft size={17}/></button><button className="toolbar-nav-button" onClick={navigateForward} disabled={navigationIndex >= navigationStack.length - 1} title="Вперёд (Alt + →)" aria-label="Вперёд"><ArrowRight size={17}/></button></div><div className="toolbar-center"><span className="toolbar-title">LUMEN</span><span className="toolbar-separator">/</span><span>{active}</span></div><div className="toolbar-actions"><button className="sidebar-collapse-toggle" onClick={() => setSidebarCollapsed(value => { localStorage.setItem("lumen-sidebar-collapsed", String(!value)); return !value; })} title={sidebarCollapsed ? "Показать боковую панель" : "Скрыть боковую панель"} aria-label={sidebarCollapsed ? "Показать боковую панель" : "Скрыть боковую панель"}>{sidebarCollapsed ? <PanelLeftOpen size={17}/> : <PanelLeftClose size={17}/>}</button><button className="theme-toggle" onClick={() => setTheme(theme === "light" ? "dark" : "light")} title={theme === "light" ? "Тёмная тема" : "Светлая тема"}>{theme === "light" ? <Moon size={16}/> : <Sun size={16}/>}</button><button className="account-button" onClick={() => { setEntity(null); setActive("Настройки"); }}><span className="account-avatar">L</span><ChevronRight size={13}/></button></div></header>
      <div className="content-scroll">
        {!entity && <section className="page-intro"><div><div className="eyebrow">ТВОЯ МУЗЫКА — ТВОЙ МИР</div><h1>{active}</h1><p>Музыка для каждого момента.</p></div><div className="intro-actions"><button className="round-tool"><SlidersHorizontal size={17}/></button><button className="round-tool"><MoreHorizontal size={18}/></button></div></section>}
{active === "Радио" ? <section className="my-wave-page">
 <div className="my-wave-hero">
  <div className="my-wave-hero-copy"><div className="eyebrow">ПЕРСОНАЛЬНОЕ РАДИО ЯНДЕКС МУЗЫКИ</div><h2>Моя волна</h2><p>Бесконечный поток музыки, который подстраивается под твой вкус и реакции.</p><button className="my-wave-start" onClick={startMyWave} disabled={myWaveLoading || !connected}>{myWaveLoading ? <span className="wave-spinner"/> : <Play size={16} fill="currentColor"/>}{myWaveLoading ? "Подбираем музыку…" : myWaveReady ? "Продолжить волну" : "Запустить Мою волну"}</button></div>
  <div className="my-wave-visual"><div className="wave-orbit wave-orbit-one"/><div className="wave-orbit wave-orbit-two"/><RadioTower size={72}/><div className="wave-bars"><i/><i/><i/><i/><i/><i/><i/></div></div>
 </div>
 <div className="my-wave-settings">
  <div className="my-wave-settings-heading"><div><div className="eyebrow">ПЕРСОНАЛИЗАЦИЯ</div><h2>Настройки волны</h2><p>Выбери характер музыки — Яндекс учтёт это при подборе следующих треков.</p></div><button className="my-wave-reset" onClick={()=>updateMyWaveSettings({moodEnergy:"all",diversity:"default",language:"any"})}>Сбросить</button></div>
  <div className="my-wave-settings-grid">
   <label><span>Настроение и энергия</span><select value={myWaveSettings.moodEnergy} onChange={e=>updateMyWaveSettings({...myWaveSettings,moodEnergy:e.target.value})}><option value="all">Любое</option><option value="fun">Весёлое</option><option value="active">Энергичное</option><option value="calm">Спокойное</option><option value="sad">Грустное</option></select></label>
   <label><span>Разнообразие</span><select value={myWaveSettings.diversity} onChange={e=>updateMyWaveSettings({...myWaveSettings,diversity:e.target.value})}><option value="default">Баланс</option><option value="favorite">Любимое</option><option value="popular">Популярное</option><option value="discover">Незнакомое</option></select></label>
   <label><span>Язык</span><select value={myWaveSettings.language} onChange={e=>updateMyWaveSettings({...myWaveSettings,language:e.target.value})}><option value="any">Любой</option><option value="russian">Русский</option><option value="not-russian">Не русский</option></select></label>
  </div>
  <p className="my-wave-hint">Оценивай треки лайком и пропускай неподходящие — рекомендации будут точнее.</p>
 </div>
 {myWaveReady && <div className="my-wave-now"><div className="section-title-row"><div><div className="eyebrow">ТЕКУЩАЯ ВОЛНА</div><h2>Подобрано для тебя</h2></div><button className="see-all" onClick={startMyWave}>Обновить волну <ChevronRight size={14}/></button></div><div className="my-wave-track-list">{tracks.slice(current,Math.min(tracks.length,current+8)).map((track,index)=><button key={trackKey(track)+"-"+index} onClick={()=>playTrack(current+index,track,tracks)}><span className="my-wave-track-art" style={track.cover.startsWith("http")?{backgroundImage:`url(${track.cover})`}:undefined}><Music2 size={16}/></span><span className="my-wave-track-meta"><b>{track.title}</b><small>{track.artist}</small></span><Play size={15}/></button>)}</div></div>}
 </section> : active === "Поиск" && query.trim().length < 2 ? <section className="search-page search-discovery">
 <div className="section-title-row"><div><div className="eyebrow">ПОИСК</div><h2>Найди свою музыку</h2><p>Ищи песни, альбомы и исполнителей в каталоге Яндекс Музыки.</p></div></div>
 {recentSearches.length > 0 && <div className="recent-searches"><div className="recent-searches-heading"><h3>Недавние запросы</h3><button onClick={clearSearchHistory}>Очистить историю</button></div><div className="recent-search-chips">{recentSearches.map(term=><button key={term} onClick={()=>runRecentSearch(term)}><Clock3 size={14}/><span>{term}</span></button>)}</div></div>}
 </section> : active === "Поиск" && query.trim().length >= 2 ? <section className="search-page">
<div className="section-title-row"><div><div className="eyebrow">ЯНДЕКС МУЗЫКА</div><h2>Результаты поиска</h2><p>{searchLoading ? "Ищем музыку…" : `По запросу «${query}»`}</p></div></div>
{!searchLoading && <div className="search-result-toolbar">
 <div className="search-category-tabs">
  <button className={searchCategory==="all"?"active":""} onClick={()=>setSearchCategory("all")}>Всё <span>{searchResults.length+searchAlbums.length+searchArtists.length}</span></button>
  <button className={searchCategory==="tracks"?"active":""} onClick={()=>setSearchCategory("tracks")}>Песни <span>{searchResults.length}</span></button>
  <button className={searchCategory==="albums"?"active":""} onClick={()=>setSearchCategory("albums")}>Альбомы <span>{searchAlbums.length}</span></button>
  <button className={searchCategory==="artists"?"active":""} onClick={()=>setSearchCategory("artists")}>Исполнители <span>{searchArtists.length}</span></button>
 </div>
 {searchResults.length>0 && (searchCategory==="all" || searchCategory==="tracks") && <div className="search-bulk-actions"><button onClick={()=>playCollectionTrack(searchResults,0)}><Play size={14} fill="currentColor"/> Слушать песни</button><button onClick={()=>addCollectionToQueue(searchResults)}><Plus size={14}/> В очередь</button></div>}
</div>}
{searchLoading && <div className="search-loading"><span className="player-spinner"/> Ищем треки, альбомы и исполнителей</div>}
{!searchLoading && (searchCategory==="all" || searchCategory==="artists") && searchArtists.length > 0 && <><div className="section-title-row search-subhead"><h3>Исполнители</h3><span>{searchArtists.length}</span></div><div className="search-entity-grid">{searchArtists.map(artist => <button className="search-entity" key={artist.id} onClick={() => openEntity("artist", artist.id)}><span className="search-entity-art" style={artist.cover ? {backgroundImage:`url(${artist.cover})`} : undefined}/><b>{artist.name}</b><small>Исполнитель</small></button>)}</div></>}
{!searchLoading && (searchCategory==="all" || searchCategory==="albums") && searchAlbums.length > 0 && <><div className="section-title-row search-subhead"><h3>Альбомы</h3><span>{searchAlbums.length}</span></div><div className="search-entity-grid albums">{searchAlbums.map(album => <button className="search-entity" key={album.id} onClick={() => openEntity("album", album.id)}><span className="search-entity-art album" style={album.cover ? {backgroundImage:`url(${album.cover})`} : undefined}/><b>{album.title}</b><small>{album.artist}</small></button>)}</div></>}
{!searchLoading && (searchCategory==="all" || searchCategory==="tracks") && <><div className="section-title-row search-subhead"><h3>Песни</h3><span>{searchResults.length} результатов</span></div><div className="songs-table"><div className="songs-head"><span>#</span><span>НАЗВАНИЕ</span><span>АЛЬБОМ</span><span><Clock3 size={14}/></span><span/></div>{searchResults.map((track,index)=><div className="song-row" key={track.id}><button className="song-index" onClick={()=>playCollectionTrack(searchResults,index)}>{String(index+1).padStart(2,"0")}</button><button className="song-main" onClick={()=>playCollectionTrack(searchResults,index)}><span className="song-cover" style={track.cover?{backgroundImage:`url(${track.cover})`,backgroundSize:"cover",backgroundPosition:"center"}:undefined}><Music2 size={16}/></span><span><b>{track.title}</b><small>{track.artist}</small></span></button><span className="song-album">{track.album}</span><span className="song-time">{track.time}</span><div className="song-actions"><button title={liked.includes(trackKey(track)) ? "Убрать из избранного" : "В избранное"} className={liked.includes(trackKey(track)) ? "liked" : ""} onClick={()=>toggleLike(track)}><Heart size={15} fill={liked.includes(trackKey(track)) ? "currentColor" : "none"}/></button><button title="Добавить в плейлист" onClick={()=>openAddTrack(track)}><ListMusic size={15}/></button><button title="Играть следующим" onClick={()=>playNextInQueue(track)}><SkipForward size={15}/></button><button title="Добавить в очередь" onClick={()=>addToQueue(track)}><Plus size={16}/></button></div></div>)}{!searchResults.length && <div className="empty-state">Песни по этому запросу не найдены.</div>}</div></>}
{!searchLoading && ((searchCategory==="artists" && !searchArtists.length) || (searchCategory==="albums" && !searchAlbums.length) || (searchCategory==="tracks" && !searchResults.length) || (searchCategory==="all" && !searchResults.length && !searchArtists.length && !searchAlbums.length)) && <div className="empty-state">Ничего не найдено в этой категории. Попробуй другой запрос.</div>}
</section> : null}
        {entity && <section className="entity-detail-page">
          <button className="back-link" onClick={()=>setEntity(null)}>‹ Назад к {entity.kind === "playlist" ? "плейлистам" : entity.kind === "album" ? "альбомам" : "исполнителям"}</button>
          <div className={`entity-hero entity-hero-${entity.kind}`}>
            <div className="entity-hero-art" style={entity.cover ? {backgroundImage:`url(${entity.cover})`} : undefined}/>
            <div className="entity-hero-copy">
              <div className="eyebrow">{entity.kind === "playlist" ? "ПЛЕЙЛИСТ" : entity.kind === "album" ? "АЛЬБОМ" : "ИСПОЛНИТЕЛЬ"}</div>
              <h2>{entity.title}</h2><p>{entity.subtitle}</p>
              <div className="entity-meta-line"><span>{entity.tracks.length} {entity.tracks.length === 1 ? "композиция" : "композиций"}</span><i/>{Math.floor(entity.tracks.reduce((total,track)=>{const [m,s]=track.time.split(":").map(Number);return total+(m||0)*60+(s||0)},0)/60)} мин</div>
              <div className="entity-hero-actions">
                {entity.local && <button className="entity-shuffle" onClick={()=>{const p=localPlaylists.find(item=>item.id===entity.id);if(p)beginRenamePlaylist(p);}}><Pencil size={14}/> Переименовать</button>}
                <button className="feature-play" disabled={!entity.tracks.length} onClick={()=>playCollectionTrack(entity.tracks,0)}><Play size={14} fill="currentColor"/> Слушать</button>
                <button className="entity-shuffle" disabled={!entity.tracks.length} onClick={()=>{const shuffled=[...entity.tracks];for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}playCollectionTrack(shuffled,0);}}><Shuffle size={14}/> Перемешать</button>
                <button className="entity-shuffle" disabled={!entity.tracks.length} onClick={()=>addCollectionToQueue(entity.tracks)}><Plus size={14}/> В очередь</button>
              </div>
            </div>
          </div>
          {entity.kind === "artist" && <div className="entity-albums">
            <div className="section-title-row"><div><h2>Альбомы в этой подборке</h2><p>Переходи к альбому, чтобы слушать его отдельно</p></div></div>
            <div className="entity-discography-grid">{entityArtistAlbums.map(album=><button className="entity-discography-card" key={album.id} onClick={()=>openEntity("album",album.id)}><span className="entity-discography-art" style={album.cover ? {backgroundImage:`url(${album.cover})`} : undefined}><Play size={17} fill="currentColor"/></span><b>{album.title}</b><small>{album.count} {album.count === 1 ? "трек" : "треков"}</small></button>)}{!entityArtistAlbums.length && <div className="empty-state">Альбомы этого исполнителя появятся после загрузки медиатеки.</div>}</div>
          </div>}
          <div className="section-title-row entity-track-heading"><div><h2>{entity.kind === "artist" ? "Популярные и сохранённые треки" : "Композиции"}</h2><p>{entity.tracks.length ? "Выбери композицию или добавь её в очередь" : "В этой коллекции пока нет доступных композиций"}</p></div></div>
          <div className="playlist-track-tools"><label className="catalog-filter"><Search size={15}/><input value={entityTrackFilter} onChange={e=>setEntityTrackFilter(e.target.value)} placeholder="Найти композицию…"/>{entityTrackFilter && <button onClick={()=>setEntityTrackFilter("")} aria-label="Очистить поиск"><X size={14}/></button>}</label><select aria-label="Сортировка композиций" value={entityTrackSort} onChange={e=>setEntityTrackSort(e.target.value as "default"|"title"|"artist")}><option value="default">Исходный порядок</option><option value="title">По названию</option><option value="artist">По исполнителю</option></select><span>{visibleEntityTracks.length} из {entity.tracks.length}</span></div>
          <div className="collection-selection-toolbar"><button onClick={toggleVisibleCollectionSelection}><Check size={14}/>{allVisibleCollectionSelected?"Снять выделение":"Выбрать все"}</button>{selectedCollectionTracks.length>0&&<><span>{selectedCollectionTracks.length} выбрано</span><button onClick={()=>playCollectionTrack(selectedCollectionTracks,0)}><Play size={13} fill="currentColor"/> Слушать</button><button onClick={()=>addCollectionToQueue(selectedCollectionTracks)}><Plus size={14}/> В очередь</button><button onClick={()=>setLiked(old=>Array.from(new Set([...old,...selectedCollectionTracks.map(trackKey)])))}><Heart size={14}/> В избранное</button><button onClick={()=>openBulkPlaylistFor(selectedCollectionTracks)}><ListMusic size={14}/> В плейлист</button><button onClick={()=>setSelectedCollectionKeys([])}>Сбросить</button></>}</div>
          <div className="songs-table"><div className="songs-head"><span>#</span><span>НАЗВАНИЕ</span><span>АЛЬБОМ</span><span><Clock3 size={14}/></span><span/></div>
            {visibleEntityTracks.map((track,index)=><div className={`song-row ${tracks[current] && trackKey(tracks[current])===trackKey(track) && playing ? "is-playing" : ""}`} key={`${track.id || track.title}-${index}`}>
              <button className={`song-index collection-select-check ${selectedCollectionKeys.includes(trackKey(track))?"selected":""}`} onClick={()=>toggleCollectionSelection(track)}>{selectedCollectionKeys.includes(trackKey(track))?<Check size={14}/>:String(index+1).padStart(2,"0")}</button>
              <button className="song-main" onClick={()=>playCollectionTrack(visibleEntityTracks,index)}><span className="song-cover" style={track.cover?{backgroundImage:`url(${track.cover})`,backgroundSize:"cover",backgroundPosition:"center"}:undefined}><Music2 size={16}/></span><span><b>{track.title}</b><small>{track.artist}</small></span></button>
              <span className="song-album">{track.album}</span><span className="song-time">{track.time}</span>
              <div className="song-actions"><button title={liked.includes(trackKey(track)) ? "Убрать из избранного" : "В избранное"} className={liked.includes(trackKey(track)) ? "liked" : ""} onClick={()=>toggleLike(track)}><Heart size={15} fill={liked.includes(trackKey(track)) ? "currentColor" : "none"}/></button><button title="Добавить в плейлист" onClick={()=>openAddTrack(track)}><ListMusic size={15}/></button>{entity.local && <><button title="Переместить выше" disabled={entityTrackSort!=="default"||Boolean(entityTrackFilter)||entity.tracks.findIndex(item=>trackKey(item)===trackKey(track))===0} onClick={()=>moveLocalPlaylistTrack(track,-1)}><ChevronUp size={14}/></button><button title="Переместить ниже" disabled={entityTrackSort!=="default"||Boolean(entityTrackFilter)||entity.tracks.findIndex(item=>trackKey(item)===trackKey(track))===entity.tracks.length-1} onClick={()=>moveLocalPlaylistTrack(track,1)}><ChevronDown size={14}/></button><button title="Убрать из плейлиста" onClick={()=>{const next=entity.tracks.filter(item=>trackKey(item)!==trackKey(track));setLocalPlaylists(old=>old.map(p=>p.id===entity.id?{...p,tracks:next}:p));setEntity(old=>old?{...old,tracks:next,subtitle:next.length+" треков · плейлист LUMEN"}:old);}}><X size={14}/></button></>}<button title="Играть следующим" onClick={()=>playNextInQueue(track)}><SkipForward size={15}/></button><button title="Добавить в очередь" onClick={()=>addToQueue(track)}><Plus size={16}/></button></div>
            </div>)}
            {!visibleEntityTracks.length && <div className="empty-state">{entity.tracks.length ? "По этому запросу ничего не найдено." : entity.local ? "Плейлист пуст. Добавляй в него песни из поиска, медиатеки или плеера." : "Яндекс Музыка не вернула треки для этой страницы. Попробуй обновить медиатеку."}</div>}
          </div>
        </section>}
        {entityLoading && <div className="search-loading"><span className="player-spinner"/> Загружаем страницу из Яндекс Музыки…</div>}
        {!entity && active === "Плейлисты" && <section className="catalog-page"><div className="section-title-row"><div><h2>Твоя коллекция</h2><p>{visiblePlaylists.length+visibleLocalPlaylists.length} плейлистов · Яндекс Музыка и LUMEN</p></div><div className="library-actions"><button className="feature-play" onClick={beginCreatePlaylist}><Plus size={14}/> Новый плейлист</button><button className="see-all" onClick={()=>playlistImportInputRef.current?.click()}><Upload size={14}/> Импорт</button><button className="see-all" onClick={exportLocalPlaylists} disabled={!localPlaylists.length}><Download size={14}/> Экспорт</button><input ref={playlistImportInputRef} type="file" accept="application/json,.json" style={{display:"none"}} onChange={e=>{const file=e.target.files?.[0];if(file)void importLocalPlaylists(file);e.target.value="";}}/><select aria-label="Сортировка плейлистов" value={playlistSort} onChange={e=>setPlaylistSort(e.target.value as "name"|"count")}><option value="name">По названию</option><option value="count">По количеству треков</option></select><button className="see-all" onClick={loadLibrary} disabled={libraryLoading}>{libraryLoading ? "Обновляем…" : "Обновить"} <ChevronRight size={14}/></button></div></div><label className="catalog-filter"><Search size={15}/><input value={playlistFilter} onChange={e=>setPlaylistFilter(e.target.value)} placeholder="Найти плейлист…"/>{playlistFilter && <button onClick={()=>setPlaylistFilter("")} aria-label="Очистить поиск"><X size={14}/></button>}</label><div className="catalog-grid">{visibleLocalPlaylists.map(p=><div className="catalog-card local-playlist-card" key={p.id}><button className="local-playlist-open" onClick={()=>openLocalPlaylist(p)}><span className="catalog-card-art"><ListMusic size={20}/></span><b>{p.title}</b><small>{p.tracks.length} треков · LUMEN</small></button><div className="local-playlist-tools"><button onClick={()=>beginRenamePlaylist(p)} title="Переименовать"><Pencil size={13}/></button><button onClick={()=>duplicateLocalPlaylist(p)} title="Создать копию"><Copy size={13}/></button><button onClick={()=>deleteLocalPlaylist(p.id)} title="Удалить"><X size={14}/></button></div></div>)}{visiblePlaylists.map(item=><button className="catalog-card" key={item.id} onClick={()=>openEntity("playlist",item.id)}><span className="catalog-card-art" style={item.cover?{backgroundImage:`url(${item.cover})`}:undefined}><Play size={20} fill="currentColor"/></span><b>{item.title}</b><small>{item.trackCount} {item.trackCount === 1 ? "трек" : item.trackCount >= 2 && item.trackCount <= 4 ? "трека" : "треков"}</small></button>)}</div>{!visiblePlaylists.length&&!visibleLocalPlaylists.length&&<div className="empty-state">Плейлисты не найдены. Подключи аккаунт или создай локальный плейлист.</div>}</section>}
        {!entity && active === "Альбомы" && <section className="catalog-page"><div className="section-title-row"><div><h2>Альбомы</h2><p>{visibleAlbumCards.length} из {albumCards.length} альбомов в медиатеке</p></div><span className="catalog-total">{albumCards.length} {albumCards.length === 1 ? "альбом" : albumCards.length < 5 ? "альбома" : "альбомов"}</span></div><div className="catalog-toolbar"><label className="catalog-filter"><Search size={15}/><input value={catalogFilter} onChange={e=>setCatalogFilter(e.target.value)} placeholder="Найти альбом или исполнителя…"/>{catalogFilter && <button onClick={()=>setCatalogFilter("")} aria-label="Очистить поиск"><X size={14}/></button>}</label><label className="catalog-sort-label"><span>Сортировка</span><select aria-label="Сортировка альбомов" value={albumSort} onChange={e=>setAlbumSort(e.target.value as "title"|"artist"|"count")}><option value="title">По названию</option><option value="artist">По исполнителю</option><option value="count">По количеству песен</option></select></label></div><div className="catalog-grid">{visibleAlbumCards.map(item=><button className="catalog-card" key={item.id} onClick={()=>openEntity("album",item.id)}><span className="catalog-card-art album" style={item.cover?{backgroundImage:`url(${item.cover})`}:undefined}><Play size={20} fill="currentColor"/></span><b>{item.title}</b><small>{item.artist} · {item.count} {item.count === 1 ? "трек" : item.count < 5 ? "трека" : "треков"}</small></button>)}</div>{!visibleAlbumCards.length && <div className="empty-state">{albumCards.length ? "Альбомы по этому запросу не найдены." : "Альбомы появятся после загрузки медиатеки."}</div>}</section>}
        {!entity && active === "Исполнители" && <section className="catalog-page"><div className="section-title-row"><div><h2>Исполнители</h2><p>{visibleArtistCards.length} из {artistCards.length} исполнителей в медиатеке</p></div><span className="catalog-total">{artistCards.length} {artistCards.length === 1 ? "исполнитель" : artistCards.length < 5 ? "исполнителя" : "исполнителей"}</span></div><div className="catalog-toolbar"><label className="catalog-filter"><Search size={15}/><input value={catalogFilter} onChange={e=>setCatalogFilter(e.target.value)} placeholder="Найти исполнителя…"/>{catalogFilter && <button onClick={()=>setCatalogFilter("")} aria-label="Очистить поиск"><X size={14}/></button>}</label><label className="catalog-sort-label"><span>Сортировка</span><select aria-label="Сортировка исполнителей" value={artistSort} onChange={e=>setArtistSort(e.target.value as "name"|"count")}><option value="name">По имени</option><option value="count">По количеству песен</option></select></label></div><div className="catalog-grid artists">{visibleArtistCards.map(item=><button className="catalog-card" key={item.id} onClick={()=>openEntity("artist",item.id)}><span className="catalog-card-art artist" style={item.cover?{backgroundImage:`url(${item.cover})`}:undefined}><Headphones size={20}/></span><b>{item.name}</b><small>{item.count} {item.count === 1 ? "трек" : item.count < 5 ? "трека" : "треков"}</small></button>)}</div>{!visibleArtistCards.length && <div className="empty-state">{artistCards.length ? "Исполнители по этому запросу не найдены." : "Исполнители появятся после загрузки медиатеки."}</div>}</section>}
        {!entity && active === "Настройки" && <section className="settings-page">
          <div className="section-title-row"><div><div className="eyebrow">ПЕРСОНАЛИЗАЦИЯ</div><h2>Настройки LUMEN</h2><p>Управляй внешним видом, аккаунтом и своей музыкальной коллекцией.</p></div></div>
          <div className="settings-grid">
            <article className="settings-card settings-account">
              <div className="settings-card-icon"><ShieldCheck size={19}/></div>
              <div className="settings-card-body"><span className="settings-kicker">АККАУНТ</span><h3>{connected ? (accountLogin || "Яндекс Музыка подключена") : "Яндекс Музыка не подключена"}</h3><p>{connected ? "Подключение активно. Токен хранится в защищённом хранилище Windows." : "Подключи аккаунт, чтобы загрузить свою медиатеку и слушать музыку."}</p><div className="settings-card-actions"><button className="feature-play" onClick={() => setShowConnect(true)}>{connected ? "Управление подключением" : "Подключить аккаунт"}</button><span className={`settings-status ${connected ? "online" : ""}`}><i/> {connected ? "Подключено" : "Не подключено"}</span></div></div>
            </article>
            <article className="settings-card">
              <div className="settings-card-icon"><Sun size={19}/></div><div className="settings-card-body"><span className="settings-kicker">ВНЕШНИЙ ВИД</span><h3>Оформление</h3><p>Выбери тему интерфейса LUMEN.</p><div className="settings-choice-row"><button className={`settings-choice ${theme === "light" ? "selected" : ""}`} onClick={() => setTheme("light")}><Sun size={16}/> Светлая</button><button className={`settings-choice ${theme === "dark" ? "selected" : ""}`} onClick={() => setTheme("dark")}><Moon size={16}/> Тёмная</button></div></div>
            </article>
            <article className="settings-card">
              <div className="settings-card-icon"><Library size={19}/></div><div className="settings-card-body"><span className="settings-kicker">МЕДИАТЕКА</span><h3>Синхронизация коллекции</h3><p>{libraryLoaded ? `Загружено треков: ${libraryTracks.length}. Плейлистов: ${playlists.length}.` : "Медиатека ещё не загружена на этом устройстве."}</p><div className="settings-card-actions"><button className="feature-play" onClick={loadLibrary} disabled={libraryLoading}>{libraryLoading ? "Обновляем…" : "Обновить медиатеку"}</button><span className="settings-muted">{libraryLoading ? "Идёт синхронизация" : libraryLoaded ? "Данные актуализируются вручную" : "Ожидает подключения"}</span></div></div>
            </article>
            <article className="settings-card">
              <div className="settings-card-icon"><Bell size={19}/></div><div className="settings-card-body"><span className="settings-kicker">WINDOWS</span><h3>Уведомления о музыке</h3><p>Показывать системное уведомление с названием трека и исполнителем, когда LUMEN находится в фоне.</p><div className="settings-choice-row"><button className={`settings-choice ${trackNotifications ? "selected" : ""}`} onClick={() => setTrackNotifications(value => !value)}><Bell size={16}/>{trackNotifications ? "Уведомления включены" : "Уведомления выключены"}</button></div></div>
            </article>
            <article className="settings-card">
              <div className="settings-card-icon"><AppWindow size={19}/></div><div className="settings-card-body"><span className="settings-kicker">ПОВЕДЕНИЕ ПРИЛОЖЕНИЯ</span><h3>Закрытие окна</h3><p>{closeToTray ? "При нажатии на крестик LUMEN продолжит работать в системном трее." : "При закрытии окна приложение полностью завершит работу."}</p><div className="settings-choice-row"><button className={`settings-choice ${closeToTray ? "selected" : ""}`} onClick={() => setCloseToTray(value => !value)}><AppWindow size={16}/>{closeToTray ? "Сворачивать в трей" : "Закрывать приложение"}</button><button className={`settings-choice ${launchAtLogin ? "selected" : ""}`} onClick={() => setLaunchAtLogin(value => !value)}><Settings size={16}/>{launchAtLogin ? "Автозапуск включён" : "Автозапуск выключен"}</button></div></div>
            </article>
            <article className="settings-card">
              <div className="settings-card-icon"><SlidersHorizontal size={19}/></div><div className="settings-card-body"><span className="settings-kicker">УПРАВЛЕНИЕ</span><h3>Горячие клавиши</h3><div className="settings-shortcuts"><span><kbd>Space</kbd> Воспроизведение / пауза</span><span><kbd>←</kbd> <kbd>→</kbd> Предыдущий / следующий трек</span><span><kbd>↑</kbd> <kbd>↓</kbd> Громкость</span><span><kbd>M</kbd> Выключить / включить звук</span><span><kbd>Ctrl</kbd> + <kbd>F</kbd> Поиск</span><span><kbd>Esc</kbd> Закрыть окно плеера</span></div></div>
            </article>
            <article className="settings-card settings-maintenance">
              <div className="settings-card-icon"><Clock3 size={19}/></div><div className="settings-card-body"><span className="settings-kicker">ЛИЧНЫЕ ДАННЫЕ</span><h3>История прослушивания</h3><p>История хранится локально на этом устройстве. Сейчас записей: {recentTracks.length}.</p><div className="settings-card-actions"><button className="settings-secondary" onClick={() => { setRecentTracks([]); setMessage("История прослушивания очищена."); }}>Очистить историю</button><button className="settings-secondary" onClick={() => setActive("История")}>Открыть историю</button></div></div>
            </article>
          </div>
          <div className="settings-footer"><span>LUMEN</span><span>Музыка — в центре внимания.</span></div>
        </section>}
        {!entity && active === "История" && <section className="catalog-page collection-page">
          <div className="section-title-row"><div><div className="eyebrow">ТВОЯ МУЗЫКАЛЬНАЯ ПАМЯТЬ</div><h2>Недавно прослушанное</h2><p>{visibleHistoryTracks.length} из {recentTracks.length} треков · История хранится на этом устройстве</p></div><div className="collection-toolbar"><button className="see-all" disabled={!recentTracks.length} onClick={()=>addCollectionToQueue(recentTracks)}><Plus size={14}/> В очередь</button><button className="feature-play" disabled={!visibleHistoryTracks.length} onClick={()=>playCollectionTrack(visibleHistoryTracks,0)}><Play size={14} fill="currentColor"/> Слушать</button><button className="see-all" disabled={!recentTracks.length} onClick={()=>{setRecentTracks([]);setHistoryFilter("");setMessage("История прослушивания очищена.");}}>Очистить</button></div></div>
          <div className="collection-selection-toolbar"><button onClick={toggleVisibleCollectionSelection}><Check size={14}/>{allVisibleCollectionSelected?"Снять выделение":"Выбрать все"}</button>{selectedCollectionTracks.length>0&&<><span>{selectedCollectionTracks.length} выбрано</span><button onClick={()=>playCollectionTrack(selectedCollectionTracks,0)}><Play size={13} fill="currentColor"/> Слушать</button><button onClick={()=>addCollectionToQueue(selectedCollectionTracks)}><Plus size={14}/> В очередь</button><button onClick={()=>setLiked(old=>Array.from(new Set([...old,...selectedCollectionTracks.map(trackKey)])))}><Heart size={14}/> В избранное</button><button onClick={()=>openBulkPlaylistFor(selectedCollectionTracks)}><ListMusic size={14}/> В плейлист</button><button onClick={()=>setSelectedCollectionKeys([])}>Сбросить</button></>}</div>
          <label className="library-filter"><Search size={15}/><input value={historyFilter} onChange={e=>setHistoryFilter(e.target.value)} placeholder="Найти в истории…"/>{historyFilter && <button onClick={()=>setHistoryFilter("")} aria-label="Очистить поиск"><X size={14}/></button>}</label>
          <div className="songs-table"><div className="songs-head"><span>#</span><span>НАЗВАНИЕ</span><span>АЛЬБОМ</span><span><Clock3 size={14}/></span><span/></div>{visibleHistoryTracks.map((track,index)=><div className="song-row" key={`${track.id || track.title}-${index}`}><button className={`song-index collection-select-check ${selectedCollectionKeys.includes(trackKey(track))?"selected":""}`} onClick={()=>toggleCollectionSelection(track)}>{selectedCollectionKeys.includes(trackKey(track))?<Check size={14}/>:String(index+1).padStart(2,"0")}</button><button className="song-main" onClick={()=>playCollectionTrack(visibleHistoryTracks,index)}><span className="song-cover" style={track.cover.startsWith("http")?{backgroundImage:`url(${track.cover})`,backgroundSize:"cover",backgroundPosition:"center"}:undefined}><Music2 size={16}/></span><span><b>{track.title}</b><small>{track.artist}</small></span></button><span className="song-album">{track.album}</span><span className="song-time">{track.time}</span><div className="song-actions"><button title="Играть следующим" onClick={()=>playNextInQueue(track)}><SkipForward size={15}/></button><button title="Добавить в очередь" onClick={()=>addToQueue(track)}><Plus size={16}/></button></div></div>)}{!visibleHistoryTracks.length && <div className="empty-state">{recentTracks.length ? "По этому запросу ничего не найдено." : "Здесь появятся треки, которые ты включал в LUMEN."}</div>}</div>
        </section>}
        {!entity && active === "Песни" && <section className="catalog-page"><div className="section-title-row"><div><h2>Все песни</h2><p>{sortedLibraryTracks.length} из {libraryTracks.length} треков · {selectedLibraryTracks.length} выбрано</p></div><div className="library-actions"><select aria-label="Сортировка медиатеки" value={librarySort} onChange={e=>setLibrarySort(e.target.value as "added"|"title"|"artist"|"album")}><option value="added">Порядок медиатеки</option><option value="title">По названию</option><option value="artist">По исполнителю</option><option value="album">По альбому</option></select><button className="see-all" onClick={loadLibrary} disabled={libraryLoading}>{libraryLoading ? "Обновляем…" : "Обновить"}</button></div></div><label className="library-filter"><Search size={15}/><input value={libraryFilter} onChange={e=>setLibraryFilter(e.target.value)} placeholder="Найти песню в медиатеке…"/>{libraryFilter && <button onClick={()=>setLibraryFilter("")} aria-label="Очистить фильтр"><X size={14}/></button>}</label><div className="library-selection-toolbar"><button className="selection-toggle" onClick={toggleVisibleLibrarySelection}><Check size={15}/>{allVisibleLibrarySelected ? "Снять выделение" : "Выбрать все"}</button>{selectedLibraryTracks.length > 0 && <><span className="selection-count">{selectedLibraryTracks.length} выбрано</span><button onClick={()=>playCollectionTrack(selectedLibraryTracks,0)}><Play size={14} fill="currentColor"/> Слушать</button><button onClick={()=>addCollectionToQueue(selectedLibraryTracks)}><Plus size={15}/> В очередь</button><button onClick={addSelectedLibraryToFavorites}><Heart size={14}/> В избранное</button><button onClick={()=>openBulkPlaylistFor(selectedLibraryTracks)}><ListMusic size={14}/> В плейлист</button><button className="selection-clear" onClick={clearLibrarySelection}>Сбросить</button></>}</div><div className="songs-table"><div className="songs-head"><span>✓</span><span>НАЗВАНИЕ</span><span>АЛЬБОМ</span><span><Clock3 size={14}/></span><span/></div>{sortedLibraryTracks.map(({track,index},rowIndex)=><div className={`song-row ${selectedLibraryKeys.includes(trackKey(track)) ? "is-selected" : ""}`} key={`${track.id || track.title}-${index}`}><button className="song-index library-select-check" onClick={()=>toggleLibrarySelection(track)} aria-label={selectedLibraryKeys.includes(trackKey(track)) ? "Снять выделение" : "Выбрать трек"} aria-pressed={selectedLibraryKeys.includes(trackKey(track))}>{selectedLibraryKeys.includes(trackKey(track)) ? <Check size={14}/> : String(rowIndex+1).padStart(2,"0")}</button><button className="song-main" onClick={()=>playCollectionTrack(libraryTracks,index)}><span className="song-cover" style={track.cover.startsWith("http")?{backgroundImage:`url(${track.cover})`,backgroundSize:"cover",backgroundPosition:"center"}:undefined}><Music2 size={16}/></span><span><b>{track.title}</b><small>{track.artist}</small></span></button><span className="song-album">{track.album}</span><span className="song-time">{track.time}</span><div className="song-actions"><button title="Играть следующим" onClick={()=>playNextInQueue(track)}><SkipForward size={15}/></button><button title="Добавить в очередь" onClick={()=>addToQueue(track)}><Plus size={16}/></button></div></div>)}{!sortedLibraryTracks.length && <div className="empty-state">{libraryTracks.length ? "По этому запросу ничего не найдено." : "Медиатека пуста. Подключи аккаунт и обнови её."}</div>}</div></section>}
        {!entity && active === "Избранное" && <section className="catalog-page collection-page">
          <div className="section-title-row"><div><div className="eyebrow">ТВОЯ КОЛЛЕКЦИЯ</div><h2>Избранное</h2><p>{visibleFavoriteTracks.length} из {favoriteTracks.length} сохранённых треков</p></div><div className="collection-toolbar"><button className="see-all" disabled={!favoriteTracks.length} onClick={()=>addCollectionToQueue(favoriteTracks)}><Plus size={14}/> В очередь</button><button className="feature-play" disabled={!visibleFavoriteTracks.length} onClick={()=>playCollectionTrack(visibleFavoriteTracks,0)}><Play size={14} fill="currentColor"/> Слушать всё</button></div></div>
          <div className="collection-selection-toolbar"><button onClick={toggleVisibleCollectionSelection}><Check size={14}/>{allVisibleCollectionSelected?"Снять выделение":"Выбрать все"}</button>{selectedCollectionTracks.length>0&&<><span>{selectedCollectionTracks.length} выбрано</span><button onClick={()=>playCollectionTrack(selectedCollectionTracks,0)}><Play size={13} fill="currentColor"/> Слушать</button><button onClick={()=>addCollectionToQueue(selectedCollectionTracks)}><Plus size={14}/> В очередь</button><button onClick={()=>setLiked(old=>Array.from(new Set([...old,...selectedCollectionTracks.map(trackKey)])))}><Heart size={14}/> В избранное</button><button onClick={()=>openBulkPlaylistFor(selectedCollectionTracks)}><ListMusic size={14}/> В плейлист</button><button onClick={()=>setSelectedCollectionKeys([])}>Сбросить</button></>}</div>
          <label className="library-filter"><Search size={15}/><input value={favoriteFilter} onChange={e=>setFavoriteFilter(e.target.value)} placeholder="Найти в избранном…"/>{favoriteFilter && <button onClick={()=>setFavoriteFilter("")} aria-label="Очистить поиск"><X size={14}/></button>}</label>
          <div className="songs-table"><div className="songs-head"><span>#</span><span>НАЗВАНИЕ</span><span>АЛЬБОМ</span><span><Clock3 size={14}/></span><span/></div>{visibleFavoriteTracks.map((track,index)=><div className="song-row" key={`${track.id || track.title}-${index}`}><button className={`song-index collection-select-check ${selectedCollectionKeys.includes(trackKey(track))?"selected":""}`} onClick={()=>toggleCollectionSelection(track)}>{selectedCollectionKeys.includes(trackKey(track))?<Check size={14}/>:String(index+1).padStart(2,"0")}</button><button className="song-main" onClick={()=>playCollectionTrack(visibleFavoriteTracks,index)}><span className="song-cover" style={track.cover.startsWith("http")?{backgroundImage:`url(${track.cover})`,backgroundSize:"cover",backgroundPosition:"center"}:undefined}><Music2 size={16}/></span><span><b>{track.title}</b><small>{track.artist}</small></span></button><span className="song-album">{track.album}</span><span className="song-time">{track.time}</span><div className="song-actions liked"><button title="Играть следующим" onClick={()=>playNextInQueue(track)}><SkipForward size={15}/></button><button title="Убрать из избранного" onClick={()=>toggleLike(track)}><Heart size={15} fill="currentColor"/></button></div></div>)}{!visibleFavoriteTracks.length && <div className="empty-state">{favoriteTracks.length ? "По этому запросу ничего не найдено." : "Нажимай на сердечко у треков, чтобы сохранить их здесь."}</div>}</div>
        </section>}
        {active !== "Поиск" && !entity && !["Плейлисты","Альбомы","Исполнители","История","Избранное","Песни","Настройки"].includes(active) && <>
        <section className="home-hero">
          <div className="home-hero-copy">
            <div className="home-eyebrow"><span className="home-live-dot"/> LUMEN MUSIC</div>
            <h2>Твоя музыка.<br/><em>Твой момент.</em></h2>
            <p>{libraryLoaded ? "Вся твоя коллекция — в одном красивом пространстве." : "Подключи Яндекс Музыку и собери своё пространство для прослушивания."}</p>
            <div className="home-hero-actions"><button className="home-primary" onClick={() => libraryLoaded && libraryTracks.length ? playCollectionTrack(libraryTracks,0) : setShowConnect(true)}><Play size={15} fill="currentColor"/>{libraryLoaded && libraryTracks.length ? "Начать слушать" : "Подключить музыку"}</button><button className="home-secondary" onClick={() => setActive("Песни")}>Открыть медиатеку <ChevronRight size={15}/></button></div>
          </div>
          <div className="home-hero-visual home-now-visual">
            <div className="home-now-glow" style={activeTrack.cover.startsWith("http") ? {backgroundImage:`url(${activeTrack.cover})`} : undefined}/>
            <div className="home-now-disc" style={activeTrack.cover.startsWith("http") ? {backgroundImage:`url(${activeTrack.cover})`} : undefined}>
              {!activeTrack.cover.startsWith("http") && <AudioMark/>}
              <span className="home-now-disc-play"><button onClick={togglePlayback} aria-label={playing ? "Пауза" : "Продолжить"}>{playing ? <Pause size={21} fill="currentColor"/> : <Play size={21} fill="currentColor"/>}</button></span>
            </div>
            <div className="home-now-track"><span>СЕЙЧАС В LUMEN</span><b>{activeTrack.title}</b><small>{activeTrack.artist}</small></div>
            <div className="home-visual-caption">NOW PLAYING <span>✦</span></div>
          </div>
          <div className="home-hero-foot"><span>YOUR PERSONAL MUSIC SPACE</span><span>01 — LUMEN</span></div>
        </section>
        <section className="home-overview">
          <button className="home-overview-item" onClick={() => setActive("Песни")}><span className="home-overview-icon"><Music2 size={17}/></span><span><b>{libraryTracks.length}</b><small>ПЕСЕН В МЕДИАТЕКЕ</small></span><ChevronRight size={15}/></button>
          <button className="home-overview-item" onClick={() => setActive("Плейлисты")}><span className="home-overview-icon violet"><ListMusic size={17}/></span><span><b>{playlists.length}</b><small>ПЛЕЙЛИСТОВ</small></span><ChevronRight size={15}/></button>
          <button className="home-overview-item" onClick={() => setActive("Избранное")}><span className="home-overview-icon pink"><Heart size={17}/></span><span><b>{liked.length}</b><small>В ИЗБРАННОМ</small></span><ChevronRight size={15}/></button>
          <button className="home-overview-item" onClick={() => setActive("История")}><span className="home-overview-icon amber"><Clock3 size={17}/></span><span><b>{recentTracks.length}</b><small>В ИСТОРИИ</small></span><ChevronRight size={15}/></button>
        </section>
        <section className="home-shortcuts">
          <button onClick={() => setActive("Избранное")}><Heart size={14}/> Избранное</button>
          <button onClick={() => setActive("Альбомы")}><Disc3 size={14}/> Альбомы</button>
          <button onClick={() => setActive("Исполнители")}><Headphones size={14}/> Исполнители</button>
          <button onClick={() => setActive("История")}><Clock3 size={14}/> История</button>
        </section>
        <section className="home-section home-smart-mix">
          <div className="home-section-heading"><div><span className="home-section-kicker">СОБРАНО ИЗ ТВОЕЙ МУЗЫКИ</span><h2>Микс для тебя</h2><p>Избранное, недавние прослушивания и песни из медиатеки</p></div><div className="home-mix-actions"><button className="home-text-link" disabled={!smartMixTracks.length} onClick={()=>addCollectionToQueue(smartMixTracks)}><Plus size={14}/> В очередь</button><button className="home-mix-play" disabled={!smartMixTracks.length} onClick={()=>playCollectionTrack(smartMixTracks,0)}><Play size={14} fill="currentColor"/> Слушать микс</button></div></div>
          <div className="home-recent-grid">{smartMixTracks.slice(0,4).map((track,index)=><button className="home-recent-card" key={trackKey(track)} onClick={()=>playCollectionTrack(smartMixTracks,index)}><span className="home-recent-art" style={track.cover.startsWith("http")?{backgroundImage:`url(${track.cover})`}:undefined}>{!track.cover.startsWith("http")&&<Music2 size={24}/>}<span className="home-recent-play"><Play size={16} fill="currentColor"/></span></span><span className="home-recent-meta"><b>{track.title}</b><small>{track.artist}</small></span></button>)}{!smartMixTracks.length&&<div className="home-empty-card">Подключи медиатеку или добавь песни в избранное — здесь появится твой микс.</div>}</div>
        </section>
        {featuredAlbums.length>0&&<section className="home-section home-featured-albums">
          <div className="home-section-heading"><div><span className="home-section-kicker">ТВОЯ МУЗЫКАЛЬНАЯ ПОЛКА</span><h2>Альбомы из медиатеки</h2></div><button className="home-text-link" onClick={()=>setActive("Альбомы")}>Все альбомы <ChevronRight size={15}/></button></div>
          <div className="home-playlist-grid">{featuredAlbums.map(album=><button className="home-playlist-card" key={album.id} onClick={()=>openEntity("album",album.id)}><span className="home-playlist-art" style={album.cover?{backgroundImage:`url(${album.cover})`}:undefined}><Disc3 size={28}/><span className="home-playlist-open"><Play size={17} fill="currentColor"/></span></span><b>{album.title}</b><small>{album.artist} · {album.count} треков</small></button>)}</div>
        </section>}
        <section className="home-section">
          <div className="home-section-heading"><div><span className="home-section-kicker">ПРОДОЛЖАЙ СЛУШАТЬ</span><h2>Недавно прослушанное</h2></div><button className="home-text-link" onClick={() => setActive("История")}>Вся история <ChevronRight size={15}/></button></div>
          <div className="home-recent-grid">{(recentTracks.length ? recentTracks.slice(0,4) : libraryTracks.slice(0,4)).map((track,index) => { const collection = recentTracks.length ? recentTracks : libraryTracks; return <button className="home-recent-card" key={`${track.id || track.title}-${index}`} onClick={() => playCollectionTrack(collection,index)}><span className="home-recent-art" style={track.cover.startsWith("http") ? {backgroundImage:`url(${track.cover})`} : undefined}>{!track.cover.startsWith("http") && <Music2 size={24}/>}<span className="home-recent-play"><Play size={16} fill="currentColor"/></span></span><span className="home-recent-meta"><b>{track.title}</b><small>{track.artist}</small></span></button>; })}{!libraryTracks.length && !recentTracks.length && <div className="home-empty-card">Здесь появятся твои последние прослушивания.</div>}</div>
        </section>
        <section className="home-section">
          <div className="home-section-heading"><div><span className="home-section-kicker">ТВОЯ КОЛЛЕКЦИЯ</span><h2>Плейлисты</h2></div><button className="home-text-link" onClick={() => setActive("Плейлисты")}>Вся медиатека <ChevronRight size={15}/></button></div>
          <div className="home-playlist-grid">{localPlaylists.slice(0,2).map((item,index)=><button className="home-playlist-card" key={item.id} onClick={()=>openLocalPlaylist(item)}><span className={`home-playlist-art art-tone-${index%4}`} style={item.tracks.find(track=>track.cover.startsWith("http"))?{backgroundImage:`url(${item.tracks.find(track=>track.cover.startsWith("http"))?.cover})`}:undefined}><ListMusic size={30}/><span className="home-playlist-open"><Play size={17} fill="currentColor"/></span></span><b>{item.title}</b><small>{item.tracks.length} треков · LUMEN</small></button>)}{playlists.slice(0,Math.max(0,4-localPlaylists.slice(0,2).length)).map((item,index)=><button className="home-playlist-card" key={item.id} onClick={() => openEntity("playlist",item.id)}><span className={`home-playlist-art art-tone-${(index+2)%4}`} style={item.cover ? {backgroundImage:`url(${item.cover})`} : undefined}><ListMusic size={30}/><span className="home-playlist-open"><Play size={17} fill="currentColor"/></span></span><b>{item.title}</b><small>{item.trackCount} треков</small></button>)}{!localPlaylists.length&&!playlists.length&&<div className="home-library-empty"><div className="home-empty-icon"><Library size={22}/></div><div><b>Медиатека ждёт тебя</b><p>Подключи Яндекс Музыку или создай свой плейлист LUMEN.</p></div><button onClick={beginCreatePlaylist}>Создать <ChevronRight size={14}/></button></div>}</div>
        </section>
        <section className="home-section home-tracks-section">
          <div className="home-section-heading"><div><span className="home-section-kicker">ИЗ ТВОЕЙ МЕДИАТЕКИ</span><h2>{libraryLoaded ? "Твои песни" : "Знакомство с LUMEN"}</h2></div><button className="home-text-link" onClick={() => setActive("Песни")}>Все песни <ChevronRight size={15}/></button></div>
          <div className="songs-table"><div className="songs-head"><span>#</span><span>НАЗВАНИЕ</span><span>АЛЬБОМ</span><span><Clock3 size={14}/></span><span/></div>{libraryTracks.slice(0,6).map((track,index)=><div className={`song-row ${tracks[current] && trackKey(tracks[current]) === trackKey(track) && playing ? "is-playing" : ""}`} key={track.id || `${track.title}-${index}`}><button className="song-index" onClick={() => playCollectionTrack(libraryTracks,index)}>{tracks[current] && trackKey(tracks[current]) === trackKey(track) && playing ? <span className="playing-bars">▮▮</span> : String(index+1).padStart(2,"0")}</button><button className="song-main" onClick={() => playCollectionTrack(libraryTracks,index)}><span className={`song-cover ${track.cover}`} style={track.cover.startsWith("http") ? {backgroundImage:`url(${track.cover})`,backgroundSize:"cover",backgroundPosition:"center"} : undefined}>{track.cover.startsWith("http") ? null : <Music2 size={16}/>}</span><span><b>{track.title}</b><small>{track.artist}</small></span></button><span className="song-album">{track.album}</span><span className="song-time">{track.time}</span><div className="song-actions"><button onClick={() => toggleLike(track)} className={liked.includes(trackKey(track)) ? "liked" : ""}><Heart size={15} fill={liked.includes(trackKey(track)) ? "currentColor" : "none"}/></button><button title="Играть следующим" onClick={() => playNextInQueue(track)}><SkipForward size={15}/></button><button title="Добавить в очередь" onClick={() => addToQueue(track)}><Plus size={16}/></button></div></div>)}{!libraryTracks.length && <div className="empty-state">Подключи Яндекс Музыку, чтобы загрузить песни.</div>}</div>
        </section>
        <footer className="home-footer"><span>LUMEN</span><i/> YOUR MUSIC, BEAUTIFULLY ARRANGED</footer>        </>}
      </div>
    </main>

    <footer className="player-bar"><div className="player-track-group"><button className="player-track" onClick={() => setShowNowPlaying(true)} title="Открыть экран воспроизведения"><div className={`player-cover ${activeTrack.cover}`} style={activeTrack.cover.startsWith("http") ? {backgroundImage:`url(${activeTrack.cover})`,backgroundSize:"cover",backgroundPosition:"center"} : undefined}>{activeTrack.cover.startsWith("http") ? null : <Music2 size={18}/>}</div><div className="player-meta"><b>{activeTrack.title}</b><span>{playbackError || activeTrack.artist}</span></div></button><button className={`player-like ${liked.includes(trackKey(activeTrack)) ? "liked" : ""}`} onClick={() => toggleLike(activeTrack)}><Heart size={17} fill={liked.includes(trackKey(activeTrack)) ? "currentColor" : "none"}/></button></div><div className="player-middle"><div className="transport"><button className={shuffle ? "control-active" : ""} onClick={() => setShuffle(v => !v)} title="Перемешать"><Shuffle size={16}/></button><button onClick={() => playAdjacent(-1)}><SkipBack size={18} fill="currentColor"/></button><button className="transport-play" onClick={togglePlayback} disabled={playbackLoading}>{playbackLoading ? <span className="player-spinner"/> : playing ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}</button><button onClick={() => playAdjacent(1)}><SkipForward size={18} fill="currentColor"/></button><button className={repeatMode !== "off" ? "control-active" : ""} onClick={() => setRepeatMode(mode => mode === "off" ? "all" : mode === "all" ? "one" : "off")} title={repeatMode === "off" ? "Повтор выключен" : repeatMode === "all" ? "Повтор очереди" : "Повтор текущего трека"}>{repeatMode === "one" ? <Repeat1 size={16}/> : <Repeat size={16}/>}</button></div><div className="player-progress"><span>{formatTime(currentTime)}</span><input aria-label="Позиция воспроизведения" className="progress-seek" type="range" min="0" max={duration || 0} step="1" value={Math.min(currentTime, duration || 0)} onChange={e => { const next = Number(e.target.value); if (audioRef.current) audioRef.current.currentTime = next; setCurrentTime(next); }}/><span>{duration ? formatTime(duration) : activeTrack.time}</span></div></div><div className="player-extras"><button onClick={() => { setShowNowPlaying(true); setShowLyrics(true); setShowQueue(false); }} title="Текст песни"><BookOpen size={17}/></button><button onClick={() => { setShowNowPlaying(true); setShowQueue(true); setShowLyrics(false); }} title="Очередь"><ListMusic size={17}/></button><label className="player-mini-control" title="Скорость воспроизведения"><Gauge size={14}/><select aria-label="Скорость воспроизведения" value={playbackRate} onChange={e=>setPlaybackRate(Number(e.target.value))}><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></label><label className={`player-mini-control ${sleepRemaining?"timer-active":""}`} title="Таймер сна"><Timer size={14}/><select aria-label="Таймер сна" value={sleepTimerMinutes} onChange={e=>{const minutes=Number(e.target.value);setSleepTimerMinutes(minutes);sleepAtTrackEndRef.current=minutes===-1;setSleepTimerEndsAt(minutes>0?Date.now()+minutes*60000:null);}}><option value="0">Таймер</option><option value="-1">До конца трека</option><option value="15">15 мин</option><option value="30">30 мин</option><option value="45">45 мин</option><option value="60">60 мин</option></select></label><Volume2 size={16}/><input aria-label="Громкость" type="range" min="0" max="100" value={volume} onChange={e=>setVolume(Number(e.target.value))}/></div></footer>

    {showNowPlaying && <div className="now-playing-overlay">
      <div className="now-playing-backdrop" style={activeTrack.cover.startsWith("http") ? {backgroundImage:`url(${activeTrack.cover})`} : undefined}/>
      <div className="now-playing-top">
        <div className="now-playing-brand-lockup"><span className="now-playing-brand-mark"><AudioMark/></span><span className="now-playing-brand">LUMEN <i>NOW PLAYING</i></span></div>
        <div className="now-playing-top-actions"><span className="now-playing-track-count">{tracks.length ? String(current+1).padStart(2,"0") + " / " + String(tracks.length).padStart(2,"0") : "ПУСТАЯ ОЧЕРЕДЬ"}</span><button className={showLyrics ? "now-top-toggle active" : "now-top-toggle"} onClick={() => { setShowLyrics(v=>!v); setShowQueue(false); }} title={showLyrics ? "Скрыть текст" : "Открыть текст песни"}><BookOpen size={16}/><span>Текст</span></button><button className={showQueue ? "now-top-toggle active" : "now-top-toggle"} onClick={() => { setShowQueue(v=>!v); setShowLyrics(false); }} title={showQueue ? "Скрыть очередь" : "Показать очередь"}><ListMusic size={17}/><span>Очередь</span></button><button className="close-button" onClick={() => { window.lumen?.openMiniPlayer(); setShowNowPlaying(false); }} title="Открыть мини-плеер"><Minimize2 size={17}/></button></div>
      </div>
      <div className={`now-playing-layout ${showQueue ? "with-queue" : ""}`}>
        <section className="now-playing-main">
          <div className="now-playing-art-wrap"><div className="now-playing-glow" style={activeTrack.cover.startsWith("http") ? {backgroundImage:`url(${activeTrack.cover})`} : undefined}/><div className={`now-playing-art ${activeTrack.cover}`} style={activeTrack.cover.startsWith("http") ? {backgroundImage:`url(${activeTrack.cover})`,backgroundSize:"cover",backgroundPosition:"center"} : undefined}>{activeTrack.cover.startsWith("http") ? null : <Music2 size={64}/>}<div className={`now-art-equalizer ${playing ? "is-playing" : ""}`}><i/><i/><i/><i/><i/></div></div></div>
          <div className="now-playing-right">
            <div className="now-playing-info">
            <div className="now-playing-kicker"><span className="live-dot"/>{playbackLoading ? "ЗАГРУЗКА ТРЕКА" : playing ? "СЕЙЧАС ИГРАЕТ" : "ПАУЗА"}</div>
            <h2 title={activeTrack.title}>{activeTrack.title}</h2>
            <div className="now-playing-subtitle"><button onClick={() => activeTrack.artistId && openEntity("artist",activeTrack.artistId)} disabled={!activeTrack.artistId}>{activeTrack.artist}</button><span>·</span><button onClick={() => activeTrack.albumId && openEntity("album",activeTrack.albumId)} disabled={!activeTrack.albumId}>{activeTrack.album}</button></div>
            <div className="now-playing-actions"><button className={liked.includes(trackKey(activeTrack)) ? "liked" : ""} onClick={() => toggleLike(activeTrack)} title="В избранное"><Heart size={19} fill={liked.includes(trackKey(activeTrack)) ? "currentColor" : "none"}/></button><button onClick={() => openAddTrack(activeTrack)} title="Добавить в плейлист"><ListMusic size={19}/></button><button onClick={() => addToQueue(activeTrack)} title="Добавить в конец очереди"><Plus size={19}/></button></div><div className="now-playback-options"><label><Gauge size={14}/> Скорость<select value={playbackRate} onChange={e=>setPlaybackRate(Number(e.target.value))}><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></label><label><Timer size={14}/> Таймер сна<select value={sleepTimerMinutes} onChange={e=>{const minutes=Number(e.target.value);setSleepTimerMinutes(minutes);sleepAtTrackEndRef.current=minutes===-1;setSleepTimerEndsAt(minutes>0?Date.now()+minutes*60000:null);}}><option value="0">Выкл.</option><option value="-1">До конца трека</option><option value="15">15 минут</option><option value="30">30 минут</option><option value="45">45 минут</option><option value="60">60 минут</option></select></label>{sleepTimerMinutes===-1?<span className="sleep-countdown">Остановка после трека</span>:sleepRemaining>0&&<span className="sleep-countdown">Осталось {formatTime(sleepRemaining)}</span>}</div>
            </div>
            <div className="now-playing-controls">
            <div className="player-progress"><span>{formatTime(currentTime)}</span><input aria-label="Позиция воспроизведения" className="progress-seek" type="range" min="0" max={duration || 0} step="1" value={Math.min(currentTime,duration||0)} onChange={e=>{const v=Number(e.target.value);if(audioRef.current)audioRef.current.currentTime=v;setCurrentTime(v);}}/><span>{duration ? formatTime(duration) : activeTrack.time}</span></div>
            <div className="now-transport"><button className={shuffle ? "control-active" : ""} onClick={()=>setShuffle(v=>!v)} title={shuffle ? "Выключить перемешивание" : "Перемешать"}><Shuffle size={19}/></button><button onClick={()=>playAdjacent(-1)} title="Предыдущий трек"><SkipBack size={25} fill="currentColor"/></button><button className="now-play" onClick={togglePlayback} disabled={playbackLoading} title={playing ? "Пауза" : "Воспроизвести"}>{playbackLoading?<span className="player-spinner"/>:playing?<Pause size={25} fill="currentColor"/>:<Play size={25} fill="currentColor"/>}</button><button onClick={()=>playAdjacent(1)} title="Следующий трек"><SkipForward size={25} fill="currentColor"/></button><button className={repeatMode !== "off" ? "control-active" : ""} onClick={()=>setRepeatMode(mode => mode === "off" ? "all" : mode === "all" ? "one" : "off")} title={repeatMode === "off" ? "Повтор выключен" : repeatMode === "all" ? "Повтор очереди" : "Повтор текущего трека"}>{repeatMode === "one" ? <Repeat1 size={19}/> : <Repeat size={19}/>}</button></div>
            <div className="now-playing-volume"><Volume2 size={16}/><input aria-label="Громкость" type="range" min="0" max="100" value={volume} onChange={e=>setVolume(Number(e.target.value))}/><span>{volume}%</span></div>
            <div className="now-playing-shortcuts"><span><kbd>Space</kbd> Пауза</span><span><kbd>←</kbd><kbd>→</kbd> Треки</span><span><kbd>M</kbd> Звук</span></div>
            </div>
          </div>
        </section>

        {showLyrics && <aside className="now-lyrics-panel">
          <div className="lyrics-heading"><div><div className="eyebrow">NOW PLAYING</div><h3>Текст песни</h3></div><button onClick={() => setShowLyrics(false)} title="Закрыть текст"><X size={17}/></button></div>
          <div className="lyrics-track-label">{activeTrack.title} · {activeTrack.artist}<span className="lyrics-format-label">{lyricsFormat === "LRC" ? "СИНХРОНИЗИРОВАННЫЙ ТЕКСТ" : lyricsFormat === "TEXT" ? "ТЕКСТ ПЕСНИ" : ""}</span></div>
          <div className="lyrics-content">
            {lyricsLoading ? <div className="lyrics-message">Загружаем текст…</div> : lyricsError ? <div className="lyrics-message">{lyricsError}</div> : parsedLyrics.length ? parsedLyrics.map((line,index) => <p key={index} className={line.time !== null && index === activeLyricsIndex ? "lyrics-line active" : "lyrics-line"}>{line.text}</p>) : <div className="lyrics-message">Текст для этой композиции недоступен.</div>}
          </div>
        </aside>}
                {showQueue && <aside className="now-queue"><div className="queue-heading"><div><div className="eyebrow">UP NEXT</div><h3>Далее</h3></div><div className="queue-heading-actions"><span>{tracks.length} треков</span><button onClick={shuffleUpcoming} disabled={tracks.length-current<3} title="Перемешать следующие треки"><Shuffle size={12}/> Микс</button><button onClick={reverseUpcoming} disabled={tracks.length-current<3} title="Обратить порядок следующих треков">Обратить</button><button onClick={removeDuplicateUpcoming} disabled={tracks.length-current<2} title="Удалить повторяющиеся следующие треки">Без повторов</button><button onClick={clearUpcoming} disabled={tracks.length<=current+1} title="Убрать все треки после текущего">Очистить далее</button><button onClick={saveQueueAsPlaylist} disabled={!tracks.length} title="Сохранить очередь как плейлист">Сохранить</button><button onClick={clearQueue} disabled={!tracks.length} title="Очистить очередь">Очистить</button></div></div><div className="queue-list">{tracks.map((track,index)=><div key={`${track.id || track.title}-${index}`} className={`queue-row-wrap ${draggedQueueIndex === index ? "queue-row-dragging" : ""}`} draggable={index > current} onDragStart={() => setDraggedQueueIndex(index)} onDragOver={event => { if (draggedQueueIndex !== null && index > current) event.preventDefault(); }} onDrop={event => { event.preventDefault(); if (draggedQueueIndex !== null) moveQueueTrack(draggedQueueIndex,index); setDraggedQueueIndex(null); }} onDragEnd={() => setDraggedQueueIndex(null)}><button className={`queue-row ${index===current ? "selected" : ""}`} onClick={()=>playTrack(index,track,tracks)}><span className="queue-number">{index===current && playing ? "♫" : String(index+1).padStart(2,"0")}</span><span className="queue-art" style={track.cover.startsWith("http") ? {backgroundImage:`url(${track.cover})`} : undefined}>{track.cover.startsWith("http") ? null : <Music2 size={14}/>}</span><span className="queue-meta"><b>{track.title}</b><small>{index===current ? "Сейчас играет" : track.artist}</small></span><small className="queue-time">{track.time}</small></button>{index>current && <div className="queue-row-tools"><button disabled={index===current+1} title="Играть следующим" onClick={()=>moveQueueTrack(index,current+1)}><SkipForward size={14}/></button><button disabled={index===current+1} title="Переместить выше" onClick={()=>moveQueueTrack(index,index-1)}><ChevronUp size={14}/></button><button disabled={index===tracks.length-1} title="Переместить ниже" onClick={()=>moveQueueTrack(index,index+1)}><ChevronDown size={14}/></button><button title="Убрать из очереди" onClick={()=>removeQueueTrack(index)}><XCircle size={14}/></button></div>}</div>)}{!tracks.length && <div className="empty-state">Очередь пока пуста</div>}</div><div className="queue-footer"><span>ПЕРЕТАСКИВАЙ ТРЕКИ, ЧТОБЫ МЕНЯТЬ ПОРЯДОК</span><span>{repeatMode === "off" ? "ПОВТОР ВЫКЛЮЧЕН" : repeatMode === "all" ? "ПОВТОР ОЧЕРЕДИ" : "ПОВТОР ТРЕКА"}</span></div></aside>}
      </div>
    </div>}
    {showPlaylistModal && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowPlaylistModal(false)}}><div className="connect-modal"><div className="modal-head"><div><div className="eyebrow">LUMEN COLLECTION</div><h2>{editingPlaylistId ? "Переименовать плейлист" : "Новый плейлист"}</h2></div><button className="close-button" onClick={()=>{setShowPlaylistModal(false);setEditingPlaylistId(null);}}><X size={18}/></button></div><p className="modal-copy">{editingPlaylistId ? "Измени название локального плейлиста. Его треки останутся на месте." : playlistSeedTracks.length ? `В новый плейлист попадут все ${playlistSeedTracks.length} треков из текущей очереди в исходном порядке.` : "Создай пустую коллекцию и добавляй в неё любые песни из поиска, медиатеки или плеера. Плейлисты Яндекс Музыки не изменяются."}</p><label className="field-label" htmlFor="playlist-name">Название</label><input id="playlist-name" className="playlist-name-input" value={playlistDraft} onChange={e=>setPlaylistDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")saveLocalPlaylist();if(e.key==="Escape")setShowPlaylistModal(false)}} placeholder="Мой плейлист" maxLength={60}/><p className="modal-copy">{editingPlaylistId ? "Изменения сохранятся локально на этом устройстве." : "После создания плейлист появится в боковом меню и будет доступен без подключения к аккаунту."}</p><div className="modal-foot"><button className="see-all" onClick={()=>{setShowPlaylistModal(false);setEditingPlaylistId(null);}}>Отмена</button><button className="feature-play" onClick={saveLocalPlaylist} disabled={!playlistDraft.trim()}>{editingPlaylistId ? "Сохранить" : "Создать"}</button></div></div></div>}
    {showAddTrackModal && trackToAdd && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget){setShowAddTrackModal(false);setTrackToAdd(null);}}}><div className="connect-modal"><div className="modal-head"><div><div className="eyebrow">LUMEN COLLECTION</div><h2>Добавить в плейлист</h2></div><button className="close-button" onClick={()=>{setShowAddTrackModal(false);setTrackToAdd(null);}}><X size={18}/></button></div><div className="add-track-preview"><b>{trackToAdd.title}</b><span>{trackToAdd.artist}</span></div><div className="add-track-playlists">{localPlaylists.map(p=><button key={p.id} onClick={()=>addTrackToPlaylist(trackToAdd,p.id)}><span className="add-track-playlist-icon"><ListMusic size={17}/></span><span><b>{p.title}</b><small>{p.tracks.length} треков</small></span><Plus size={16}/></button>)}{!localPlaylists.length && <div className="empty-state">Пока нет локальных плейлистов. Создай первый ниже.</div>}</div><div className="modal-foot"><button className="feature-play" onClick={()=>{setShowAddTrackModal(false);setEditingPlaylistId(null);setPlaylistDraft("");setShowPlaylistModal(true);}}><Plus size={14}/> Создать плейлист</button></div></div></div>}
    {showBulkPlaylistModal && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget){setShowBulkPlaylistModal(false);setBulkPlaylistTracks([]);}}}><div className="connect-modal"><div className="modal-head"><div><div className="eyebrow">LUMEN COLLECTION</div><h2>Добавить подборку</h2></div><button className="close-button" onClick={()=>{setShowBulkPlaylistModal(false);setBulkPlaylistTracks([]);}}><X size={18}/></button></div><div className="add-track-preview"><b>{bulkPlaylistTracks.length} треков выбрано</b><span>Уже добавленные песни будут пропущены автоматически.</span></div><div className="add-track-playlists">{localPlaylists.map(p=>{const existing=new Set(p.tracks.map(trackKey));const count=bulkPlaylistTracks.filter(track=>!existing.has(trackKey(track))).length;return <button key={p.id} onClick={()=>bulkAddSelectedToPlaylist(p.id)}><span className="add-track-playlist-icon"><ListMusic size={17}/></span><span><b>{p.title}</b><small>{p.tracks.length} треков · добавить {count}</small></span><Plus size={16}/></button>})}{!localPlaylists.length && <div className="empty-state">Сначала создай локальный плейлист.</div>}</div><div className="modal-foot"><button className="see-all" onClick={()=>{setShowBulkPlaylistModal(false);setBulkPlaylistTracks([]);}}>Закрыть</button><button className="feature-play" onClick={()=>{setShowBulkPlaylistModal(false);beginCreatePlaylist();}}>Создать плейлист</button></div></div></div>}
    {showConnect && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowConnect(false)}}><div className="connect-modal"><div className="modal-head"><div><div className="eyebrow">АККАУНТ И ИНТЕГРАЦИЯ</div><h2>Подключить Яндекс Музыку</h2></div><button className="close-button" onClick={()=>setShowConnect(false)}><X size={18}/></button></div><p className="modal-copy">Токен будет сохранён в защищённом хранилище Windows. Не вставляй его в публичные чаты и не отправляй в репозиторий.</p><label className="field-label" htmlFor="token">Токен Яндекс Музыки</label><textarea id="token" value={token} onChange={e=>setToken(e.target.value)} placeholder="Вставь токен здесь…" rows={3}/><div className="modal-foot"><button className="see-all" onClick={() => window.lumen?.openTokenHelp()}>Как получить токен ↗</button><span className="secure-note"><ShieldCheck size={14}/> Локальное шифрование</span><button className="feature-play" onClick={saveToken}>Проверить и подключить</button></div>{message && <div className="inline-message">{message}</div>}<div className="api-note">Токен проверяется напрямую через API Яндекс Музыки и сохраняется только после успешной проверки. Никогда не отправляй его другим людям.</div></div></div>}
    {message && !showConnect && <button className="toast" onClick={()=>setMessage("")}>{message}<X size={14}/></button>}
  </div>;
}
function AudioMark() { return <span className="audio-mark"><i/><i/><i/><i/><i/></span>; }
