import { lazy, useEffect } from 'react';
import { createBrowserRouter, Outlet, useLocation } from 'react-router-dom';
import { readAdminToken } from '@/api/adminAuth';
import AuthShell from '@/components/AuthShell';

const Singin = lazy(() => import('@/pages/singin'));
const Admin = lazy(() => import('@/pages/admin'));

function Entry() {
  useEffect(() => {
    window.location.replace(readAdminToken() ? '/admin/console' : '/admin/singin');
  }, []);
  return null;
}

function SigninRoute() {
  return (
    <AuthShell>
      <Singin />
    </AuthShell>
  );
}

function LoginShell() {
  const { pathname } = useLocation();
  const consolePage = pathname.startsWith('/admin/console');

  useEffect(() => {
    document.getElementById('app-root')?.classList.toggle('login-app--console', consolePage);
    return () => document.getElementById('app-root')?.classList.remove('login-app--console');
  }, [consolePage]);

  return <Outlet />;
}

export const routers = createBrowserRouter([
  {
    path: '/admin',
    element: <LoginShell />,
    children: [
      { index: true, element: <Entry /> },
      { path: 'singin', element: <SigninRoute /> },
      { path: 'console', element: <Admin /> },
      { path: '*', element: <Entry /> },
    ],
  },
]);
