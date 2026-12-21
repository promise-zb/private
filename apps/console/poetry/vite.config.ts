import { appManualChunks } from '@packages/vite-build-utils';
import { deployTagDefine, loadDeployEnv } from '@packages/vite-build-utils/load_deploy_env';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import qiankun from 'vite-plugin-qiankun';
import { collectionsPlugin } from './catalog/plugin';

const monorepoRoot = path.resolve(__dirname, '../../..');
loadDeployEnv(monorepoRoot);

export default defineConfig((config) => {
  const { mode } = config;
  const env = loadEnv(mode, process.cwd(), '');
  const isDev = env.NODE_ENV === 'development';
  return {
    define: deployTagDefine(),
    plugins: [
      collectionsPlugin(path.resolve(__dirname, '../../../utils/wechat-account-article')),
      ...(isDev ? [] : [react()]),
      qiankun('poetry', {
        useDevMode: true,
      }),
    ],
    build: {
      outDir: '../../../dist/poetry',
      chunkSizeWarningLimit: 1600,
      rolldownOptions: {
        output: {
          assetFileNames: '[ext]/[name]-[hash].[ext]',
          chunkFileNames: 'js/[name]-[hash].js',
          entryFileNames: 'jse/index-[name]-[hash].js',
          manualChunks: appManualChunks,
        },
      },
      target: 'es2015',
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@style-config': path.resolve(__dirname, '../../../packages/style-config/scss'),
      },
    },
    base: '/poetry/',
    server: {
      port: 9009,
      host: true,
      cors: true,
      headers: {
        'Access-Control-Allow-Origin': '*',
      },
    },
  };
});
