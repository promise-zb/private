import { readAdminToken } from '@/auth/admin_token';
import { AntdLocaleProvider, I18nProvider } from '@packages/i18n';
import { router } from '@/router';
import { RouterProvider } from 'react-router-dom';
import { useEffect } from 'react';

function App() {
  const authed = Boolean(readAdminToken());
  useEffect(() => {
    if (!authed) window.location.replace('/login');
  }, [authed]);
  if (!authed) return null;
  return (
    <I18nProvider namespaces={['blog']}>
      <AntdLocaleProvider>
        <RouterProvider router={router} />
      </AntdLocaleProvider>
    </I18nProvider>
  );
}

export default App;
