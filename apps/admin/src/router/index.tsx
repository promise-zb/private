import { useEffect } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import Admin from '@/pages/admin';

function ToLogin() {
  useEffect(() => {
    window.location.replace('/login');
  }, []);
  return null;
}

export const routers = createBrowserRouter([
  {
    path: '/admin',
    children: [
      { index: true, element: <Admin /> },
      { path: 'console', element: <Admin /> },
      { path: 'singin', element: <ToLogin /> },
    ],
  },
]);
