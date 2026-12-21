import { noteViewedApp, recordSiteVisit } from '@/api/record_site_visit';
import { clearAdminToken, readAdminToken } from '@/auth/admin_token';
import { microAppBlogSurfaceKeys, microAppMenuEntries, microAppMenuPaths } from '@/generated/micro-app-shell.generated';
import { useAppTheme, type AppThemeMode } from '@/theme/use_app_theme';
import { microAppsDev } from '@/utils/micro_apps_dev';
import './index.scss';
import { SiteLocaleSwitcher } from '@packages/i18n';
import { appSeoPresets, applyDocumentSeo } from '@packages/seo';
import { LogoutOutlined, MenuOutlined } from '@ant-design/icons';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Button, Drawer, Grid, Layout, Menu, Select } from 'antd';
import { useEffect, useMemo, useState } from 'react';
const { Content, Header } = Layout;

const menuMap = [{ key: 'home', label: '首页', sub: false }, ...microAppMenuEntries];

/** 与各子应用 router 默认页对齐，减少一次 in-app Navigate */
const MENU_PATH: Record<string, string> = {
  home: '/home',
  ...microAppMenuPaths,
};

const MICRO_APP_NAMES = new Set<string>(microAppsDev.map((item) => item.name));
const AUTH_AREA = new Set(['admin', 'blog']);
const AUTH_MENU = [
  { key: 'admin', label: '管理后台' },
  { key: 'blog', label: '教程' },
];

function Layouts() {
  const screens = Grid.useBreakpoint();
  const isCompactNav = screens.md === false;
  const { mode, setMode } = useAppTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [currentMenu, setCurrentMenu] = useState<string>('home');
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const menuItems = useMemo(() => menuMap.map((k) => ({ key: k.key, label: k.label })), []);
  /** 微前端子应用路由：内容区去 padding，背景铺满主应用可视区域 */
  const segment = location.pathname.split('/')[1] || 'home';
  const authed = Boolean(readAdminToken());
  const needsAuth = AUTH_AREA.has(segment);
  /** 登录页不显示顶栏；管理后台和教程在登录后共用左侧菜单 */
  const showHeader = segment !== 'login';
  const showAuthMenu = needsAuth && authed;
  const isMicroShell = MICRO_APP_NAMES.has(segment);
  /** 与对应子应用 #app-root 使用同一套 Blog 底纹变量，避免子应用 JS 未到前内容区短暂露出主壳渐变 */
  const microBlogSurface = isMicroShell && (microAppBlogSurfaceKeys as readonly string[]).includes(segment);
  /** 从 URL 第一段同步当前选中的菜单，并让顶栏跟着这条路由换底色 */
  useEffect(() => {
    const seg = location.pathname.split('/')[1] || 'home';
    noteViewedApp(seg);
    const known = menuItems.some((item) => item.key === seg);
    setCurrentMenu(known ? seg : 'home');
    const root = document.documentElement;
    root.dataset.route = seg || 'home';
    if (seg === 'poetry') return;
    delete root.dataset.poetryCollection;
    const style = root.style;
    for (let i = style.length - 1; i >= 0; i -= 1) {
      const name = style.item(i);
      if (name?.startsWith('--poetry-') || name?.startsWith('--sc-')) style.removeProperty(name);
    }
  }, [location.pathname, menuItems]);
  /** 全站一次会话记一次访问。总数只在管理后台展示。 */
  useEffect(() => {
    void recordSiteVisit();
  }, []);
  /** 控制台首页：同步宿主文档 SEO；子路由由各子应用在 mount 时写入 */
  useEffect(() => {
    const seg = location.pathname.split('/').filter(Boolean)[0] || 'home';
    if (seg === 'home') {
      applyDocumentSeo(document, appSeoPresets.main);
    }
  }, [location.pathname]);
  const onMenuSelect = (key: string) => {
    if (key === 'admin' && !readAdminToken()) {
      navigate('/login');
      setCurrentMenu('admin');
      return;
    }
    navigate(MENU_PATH[key] ?? `/${key}`);
    setCurrentMenu(key);
  };
  const onNavSelect = (key: string) => {
    onMenuSelect(key);
    setNavDrawerOpen(false);
  };
  if (needsAuth && !authed) return <Navigate to="/login" replace />;
  if (segment === 'login' && authed) return <Navigate to="/admin" replace />;
  const topSelected = needsAuth ? 'admin' : currentMenu;
  const logout = () => {
    clearAdminToken();
    window.location.assign('/home');
  };

  return (
    <Layout className="main-app">
      {showHeader && (
        <Header className="main-header">
          {isCompactNav && (
            <Button
              type="text"
              className="main-header-menu-btn"
              icon={<MenuOutlined />}
              aria-label="打开导航菜单"
              onClick={() => setNavDrawerOpen(true)}
            />
          )}
          {!isCompactNav && (
            <Menu
              className="main-header-nav main-header-nav--desktop"
              mode="horizontal"
              selectedKeys={[topSelected]}
              items={menuItems}
              onClick={({ key }) => onMenuSelect(String(key))}
            />
          )}
          <div className="main-header-actions">
            <SiteLocaleSwitcher className="main-header-locale-select" />
            <Select
              size="small"
              className="main-header-theme-select"
              variant="borderless"
              value={mode}
              onChange={(v) => setMode(v as AppThemeMode)}
              options={[
                { value: 'light', label: '浅色' },
                { value: 'dark', label: '暗色' },
              ]}
              aria-label="切换主题"
            />
          </div>
          <Drawer
            title="导航"
            placement="left"
            width={280}
            className="main-header-drawer"
            open={navDrawerOpen}
            onClose={() => setNavDrawerOpen(false)}
          >
            <Menu
              mode="inline"
              selectedKeys={[topSelected]}
              items={menuItems}
              onClick={({ key }) => onNavSelect(String(key))}
            />
          </Drawer>
        </Header>
      )}
      <Content className={`main-content ${showHeader ? '' : ' main-content--login-viewport'}`}>
        <div
          className={`main-content--flush${isMicroShell ? ' main-content--micro' : ''}${microBlogSurface ? ' main-content--micro-placeholder-blog' : ''}${showAuthMenu ? ' main-content--auth' : ''}${showAuthMenu && isCompactNav ? ' main-content--auth-compact' : ''}`}
        >
          {showAuthMenu && (
            <div className="auth-sider-wrap">
              <Button type="text" className="auth-logout" icon={<LogoutOutlined />} onClick={logout}>
                退出登录
              </Button>
              <Menu
                className="auth-sider"
                mode={isCompactNav ? 'horizontal' : 'inline'}
                selectedKeys={[segment]}
                items={AUTH_MENU}
                onClick={({ key }) => navigate(key === 'blog' ? '/blog' : '/admin')}
              />
            </div>
          )}
          {segment === 'home' && <Outlet />}
          <div id="sub-app" />
        </div>
      </Content>
    </Layout>
  );
}
export default Layouts;
