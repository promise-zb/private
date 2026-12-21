import { appSeoPresets, applyDocumentSeo } from '@packages/seo';
import { logDeployTag } from '@packages/vite-build-utils/log_deploy_tag';
import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { qiankunWindow, renderWithQiankun } from 'vite-plugin-qiankun/dist/helper';
import { clearCollectionTheme } from './collection_theme';
import App from './App.tsx';
import 'antd/dist/reset.css';
import './app.scss';

let root: Root | null = null;

function render(props: { container?: HTMLElement }) {
  applyDocumentSeo(document, appSeoPresets.poetry);
  logDeployTag('poetry', 'color:#059669;font-size:16px;font-weight:bold');
  const { container } = props ?? {};
  const rootContainer = container?.querySelector('#root') || document.getElementById('root');
  if (!rootContainer) return;
  if (!root) {
    root = createRoot(rootContainer);
  }
  const embedded = qiankunWindow.__POWERED_BY_QIANKUN__;
  const appRootStyle = embedded
    ? { height: '100%', minHeight: '100%', overflow: 'auto' as const, boxSizing: 'border-box' as const }
    : { height: '100vh', minHeight: '100vh', overflow: 'auto' as const, boxSizing: 'border-box' as const };
  root.render(
    <React.StrictMode>
      <div id="app-root" style={appRootStyle}>
        <App />
      </div>
    </React.StrictMode>,
  );
}

if (!qiankunWindow.__POWERED_BY_QIANKUN__) {
  render({});
} else {
  renderWithQiankun({
    bootstrap: async () => {},
    mount: async (props) => {
      render(props);
    },
    unmount: async () => {
      clearCollectionTheme();
      if (root) {
        root.unmount();
        root = null;
      }
    },
    update: async () => {},
  });
}
