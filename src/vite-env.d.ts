/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Path or URL the browser calls for the API; normally /api (see .env) */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
