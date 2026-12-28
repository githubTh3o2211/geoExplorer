/// <reference types="vite/client" />
declare module 'virtual:inhalte' {
  export const quellen: import('@/content/schema').Quelle[]; export const kontinente: import('@/content/schema').Kontinent[]; export const klimazonen: import('@/content/schema').Klimazone[];
  export const klimathemen: import('@/content/schema').Klimathema[]; export const geologiethemen: import('@/content/schema').Geologiethema[]; export const zeitthemen: import('@/content/schema').Zeitthema[];
  export const meeresthemen: import('@/content/schema').Meeresthema[]; export const stroemungen: import('@/content/schema').Meeresstroemung[];
  export const wasserthemen: import('@/content/schema').Wasserthema[]; export const kreislauf: import('@/content/schema').Kreislauf;
  export const zeitabschnitte: import('@/content/schema').Zeitabschnitt[]; export const ereignisse: import('@/content/schema').Ereignis[];
}
declare module '@fontsource-variable/*';
