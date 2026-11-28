/// <reference types="vite/client" />
interface Window {
  lumen?: {
    saveToken: (token: string) => Promise<{ok:boolean; error?:string}>;
    hasToken: () => Promise<boolean>;
    clearToken: () => Promise<{ok:boolean}>;
  }
}