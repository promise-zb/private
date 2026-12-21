import { I18nProvider } from '@packages/i18n';
import { router } from '@/router';
import QiankunProvider from './components/qiankun_provider';
import { ThemeRoot } from './theme/components/theme_root';
import { RouterProvider } from 'react-router-dom';

function App() {
  return (
    <I18nProvider>
      <ThemeRoot>
        <QiankunProvider>
          <RouterProvider router={router} />
        </QiankunProvider>
      </ThemeRoot>
    </I18nProvider>
  );
}
export default App;
