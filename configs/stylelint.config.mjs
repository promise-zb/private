import stylelintConfig from '@packages/stylelint-config';

export default {
  ...stylelintConfig,
  // ignoreFiles 相对本配置文件目录解析，这里回到仓库根
  ignoreFiles: [
    '../**/dist/**',
    '../**/node_modules/**',
    '../**/coverage/**',
    '../**/*.min.css',
    '../**/*.scss.tpl',
    '../**/*.css.tpl',
    '../**/micro-app-cli/templates/**',
  ],
};
