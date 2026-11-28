/// <reference types="vite/client" />
interface Window {
  lumen?: {
    saveToken: (token: string) => Promise<{ok:boolean; error?:string; account?:{login:string; uid:number|null}}>; 
    validateToken: () => Promise<{ok:boolean; error?:string; account?:{login:string; uid:number|null}}>;
    getStreamUrl: (trackId: string) => Promise<{ok:boolean; url?:string; error?:string}>;
    getLibrary: () => Promise<{ok:boolean; error?:string; account?:{login:string}; playlists?:Array<{id:string;title:string;trackCount:number;cover:string}>; tracks?:Array<{id:string;title:string;artist:string;album:string;time:string;durationMs:number;cover:string;available:boolean}>}>;
    openTokenHelp: () => Promise<{ok:boolean}>;
    hasToken: () => Promise<boolean>;
    clearToken: () => Promise<{ok:boolean}>;
  }
}