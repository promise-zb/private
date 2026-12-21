import { AntdLocaleProvider, I18nProvider } from '@packages/i18n';
import { App as AntdApp } from 'antd';
import { RouterProvider } from 'react-router-dom';
import { routers } from './router';
import './poetry.scss';

const appTheme = {
  token: {
    colorPrimary: '#8f3d32',
    colorInfo: '#8f3d32',
    colorText: '#1c1915',
    colorBgLayout: '#f3efe6',
    borderRadius: 10,
    fontFamily: '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", sans-serif',
  },
};

function App() {
  return (
    <I18nProvider namespaces={['common']}>
      <AntdLocaleProvider theme={appTheme}>
        <AntdApp>
          <div
            style={{
              flex: 1,
              minHeight: 0,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <RouterProvider router={routers} />
          </div>
        </AntdApp>
      </AntdLocaleProvider>
    </I18nProvider>
  );
}

export default App;
