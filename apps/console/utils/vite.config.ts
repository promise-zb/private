import { appManualChunks } from '@packages/vite-build-utils';
import { deployTagDefine, loadDeployEnv } from '@packages/vite-build-utils/load_deploy_env';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import qiankun from 'vite-plugin-qiankun';

const monorepoRoot = path.resolve(__dirname, '../../..');
loadDeployEnv(monorepoRoot);

const toolOnlyPackages = [
  '/tesseract.js/',
  '/pdfjs-dist/',
  '/pdf-lib/',
  '/leaflet/',
  '/cidr-tools/',
  '/ip-bigint/',
];

function utilsManualChunks(id: string) {
  const normalized = id.replace(/\\/g, '/');
  if (toolOnlyPackages.some((name) => normalized.includes(name))) return;
  return appManualChunks(id);
}

export default defineConfig((config) => {
  const { mode } = config;
  const env = loadEnv(mode, process.cwd(), '');
  const isDev = env.NODE_ENV === 'development';
  return {
    define: deployTagDefine(),
    plugins: [
      ...(isDev ? [] : [react()]),
      qiankun('utils', {
        useDevMode: true,
      }),
    ],
    build: {
      outDir: '../../../dist/utils',
      chunkSizeWarningLimit: 1600,
      rolldownOptions: {
        output: {
          assetFileNames: '[ext]/[name]-[hash].[ext]',
          chunkFileNames: 'js/[name]-[hash].js',
          entryFileNames: 'jse/index-[name]-[hash].js',
          manualChunks: utilsManualChunks,
        },
      },
      target: 'es2015',
    },
    resolve: {
      // 工具包的 peer 会被手机端 React 19.3 满足，网页构建固定用站点这份。
      dedupe: ['react', 'react-dom', 'antd', '@ant-design/icons'],
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@style-config': path.resolve(__dirname, '../../../packages/style-config/scss'),
      },
    },
    base: '/utils/',
    server: {
      port: 9006,
      host: true,
      cors: true,
      fs: {
        allow: [monorepoRoot],
      },
      headers: {
        'Access-Control-Allow-Origin': '*',
      },
    },
  };
});
