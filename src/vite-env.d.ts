/// <reference types="vite/client" />
interface Window {
  lumen?: {
    saveToken: (token: string) => Promise<{ok:boolean; error?:string; account?:{login:string; uid:number|null}}>; 
    validateToken: () => Promise<{ok:boolean; error?:string; account?:{login:string; uid:number|null}}>;
    openTokenHelp: () => Promise<{ok:boolean}>;
    hasToken: () => Promise<boolean>;
    clearToken: () => Promise<{ok:boolean}>;
  }
}