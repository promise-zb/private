import { createBrowserRouter } from 'react-router-dom';
import AuthShell from '@/components/auth_shell';
import Singin from '@/pages/singin';

export const routers = createBrowserRouter([
  {
    path: '/login',
    element: (
      <AuthShell>
        <Singin />
      </AuthShell>
    ),
  },
]);
