import { AntdLocaleProvider, I18nProvider } from '@packages/i18n';
import { RouterProvider } from 'react-router-dom';
import LoginSeoSync from '@/components/login_seo_sync';
import { routers } from '@/router';

const loginTheme = {
  token: {
    colorPrimary: '#14b8a6',
    borderRadius: 8,
    borderRadiusLG: 12,
    borderRadiusSM: 8,
    colorBgContainer: '#ffffff',
    colorText: '#334155',
    colorTextSecondary: '#64748b',
  },
};

function App() {
  return (
    <I18nProvider namespaces={['login']}>
      <AntdLocaleProvider theme={loginTheme}>
        <LoginSeoSync />
        <RouterProvider router={routers} />
      </AntdLocaleProvider>
    </I18nProvider>
  );
}

export default App;
