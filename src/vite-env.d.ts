/// <reference types="vite/client" />
interface Window {
  lumen?: {
    saveToken: (token: string) => Promise<{ok:boolean; error?:string; account?:{login:string; uid:number|null}}>; 
    validateToken: () => Promise<{ok:boolean; error?:string; account?:{login:string; uid:number|null}}>;
    getStreamUrl: (trackId: string) => Promise<{ok:boolean; url?:string; error?:string}>;
    getLyrics: (trackId: string) => Promise<{ok:boolean; lyrics?:string; format?:"LRC"|"TEXT"; error?:string}>;
    getMyWave: (queueTrackId?: string) => Promise<{ok:boolean; error?:string; tracks?:Array<{id:string;title:string;artist:string;album:string;time:string;cover:string;durationMs:number;available:boolean}>; batchId?:string}>;
    radioFeedback: (feedback:{event:"radioStarted"|"trackStarted"|"trackFinished"|"skip";trackId?:string;batchId?:string;totalPlayedSeconds?:number}) => Promise<{ok:boolean}>;
    setMyWaveSettings: (settings:{moodEnergy:string;diversity:string;language:string}) => Promise<{ok:boolean;error?:string}>;
    getCatalogEntity: (kind:"playlist"|"album"|"artist", id:string) => Promise<{ok:boolean;error?:string;kind?:string;id?:string;title?:string;subtitle?:string;cover?:string;tracks?:Array<{id:string;title:string;artist:string;album:string;albumId?:string;artistId?:string;time:string;cover:string;durationMs:number;available:boolean}>}>;
    searchMusic: (query:string) => Promise<{ok:boolean;error?:string;tracks?:Array<{id:string;title:string;artist:string;album:string;time:string;cover:string;durationMs:number;available:boolean}>;artists?:Array<{id:string;name:string;cover:string}>;albums?:Array<{id:string;title:string;artist:string;cover:string}>}>;
    getLibrary: () => Promise<{ok:boolean; error?:string; warning?:string; account?:{login:string}; playlists?:Array<{id:string;title:string;trackCount:number;cover:string}>; tracks?:Array<{id:string;title:string;artist:string;album:string;time:string;durationMs:number;cover:string;available:boolean}>}>;
    openTokenHelp: () => Promise<{ok:boolean}>;
    hasToken: () => Promise<boolean>;
    clearToken: () => Promise<{ok:boolean}>;
    updateTrayState: (state:{title:string;artist:string;playing:boolean}) => void;
    openMiniPlayer: () => Promise<{ok:boolean}>;
    updateMiniPlayerState: (state:{title:string;artist:string;cover:string;playing:boolean;currentTime:number;duration:number}) => void;
    setDesktopPreferences: (preferences:{closeToTray:boolean;trackNotifications:boolean;launchAtLogin:boolean}) => void;
    notifyTrack: (track:{title:string;artist:string}) => void;
    onMediaCommand: (callback: (command:"toggle"|"next"|"previous"|"open-now-playing") => void) => () => void;
  }
}