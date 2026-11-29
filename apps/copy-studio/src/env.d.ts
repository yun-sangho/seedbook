interface ImportMetaEnv {
  /** 이 슬롯의 앱 dev 서버 주소 (vite.config.ts). */
  readonly SEEDBOOK_APP_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
