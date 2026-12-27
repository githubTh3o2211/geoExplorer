/// <reference types="vite/client" />
declare module 'virtual:inhalte' {
  export const quellen: import('@/content/schema').Quelle[]; export const kontinente: import('@/content/schema').Kontinent[]; export const klimazonen: import('@/content/schema').Klimazone[];
  export const klimathemen: import('@/content/schema').Thema[];
}
declare module '@fontsource-variable/*';
