declare global {
  interface ImportMetaEnv {
    readonly VITE_DEPLOY_TAG?: string;
    readonly VITE_DEPLOY_BRANCH?: string;
    readonly VITE_API_SERVER_BASE?: string;
  }

  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }
}

export {};
