import { readAdminToken } from '@/auth/admin_token';
import { AntdLocaleProvider, I18nProvider } from '@packages/i18n';
import { router } from '@/router';
import { Button, Result } from 'antd';
import { qiankunWindow } from 'vite-plugin-qiankun/dist/helper';
import { RouterProvider } from 'react-router-dom';
import { useEffect } from 'react';

function App() {
  const authed = Boolean(readAdminToken());
  const embedded = Boolean(qiankunWindow.__POWERED_BY_QIANKUN__);
  useEffect(() => {
    if (!authed && embedded) window.location.replace('/login');
  }, [authed, embedded]);
  if (!authed && embedded) return null;
  if (!authed) {
    const mainBlogHref = `${window.location.protocol}//${window.location.hostname}:9000/blog`;
    return (
      <I18nProvider namespaces={['blog']}>
        <AntdLocaleProvider>
          <Result
            status="info"
            title="请从主应用打开教程"
            subTitle="独立开发端口没有登录页。请通过 http://localhost:9000/blog 访问。"
            extra={
              <Button type="primary" href={mainBlogHref}>
                打开主应用教程
              </Button>
            }
          />
        </AntdLocaleProvider>
      </I18nProvider>
    );
  }
  return (
    <I18nProvider namespaces={['blog']}>
      <AntdLocaleProvider>
        <RouterProvider router={router} />
      </AntdLocaleProvider>
    </I18nProvider>
  );
}

export default App;
