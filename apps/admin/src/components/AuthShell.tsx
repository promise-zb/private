import { SiteLocaleSwitcher } from '@packages/i18n';
import type { ReactNode } from 'react';
import './AuthShell.scss';

type AuthShellProps = {
  children: ReactNode;
};
/**
 * 登录页外壳：浅色渐变底 + 柔和装饰 + 居中内容区
 */
export default function AuthShell({ children }: AuthShellProps) {
  return (
    <div className="login-warp">
      <SiteLocaleSwitcher className="login-locale-switcher" />
      <div className="login-auth-shell">
        <div className="login-auth-inner">{children}</div>
      </div>
    </div>
  );
}
