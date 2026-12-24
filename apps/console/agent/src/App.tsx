import { AntdLocaleProvider, I18nProvider } from '@packages/i18n';
import { App as AntdApp } from 'antd';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';

export default function App() {
  return (
    <I18nProvider namespaces={['agent']}>
      <AntdLocaleProvider>
        <AntdApp>
          <div className="agent-app-root">
            <RouterProvider router={router} />
          </div>
        </AntdApp>
      </AntdLocaleProvider>
    </I18nProvider>
  );
}
