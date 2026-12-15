export { SITE_LOCALE_STORAGE_KEY } from './constants.ts';
export { AntdLocaleProvider } from './components/antd_locale_provider/index.tsx';
export { SiteLocaleSwitcher } from './components/site_locale_switcher/index.tsx';
export { getAntdLocale } from './antd_locale.ts';
export { I18nProvider } from './components/i18n_provider/index.tsx';
export { useLocale, useT } from './hooks.ts';
export type { I18nNamespace } from './resources.ts';
export {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  type I18nProviderProps,
  type SupportedLocale,
} from './types.ts';
