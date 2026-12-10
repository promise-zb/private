/**
 * 简历正文(Web 展示源)
 * 在保留真实经历与量化数据的前提下,按工程化表达习惯做过润色:术语统一、笔误修正、STAR 化表述。
 */

export const profile = {
  name: '张博',
  /** 求职意向 + 基本信息 */
  meta: '前端开发 · 5 年经验 | 28 岁 | 深圳 | 15270882756@163.com（微信同号） | 本科',
  /** 个人主页/作品集 */
  portfolio: 'https://promisezhangbo.github.io',
  /** GitHub */
  github: 'https://github.com/promisezhangbo',
} as const;

/** 约 10 条:合并相近能力,避免与项目段落逐字重复 */
export const skills: string[] = [
  'React:Hooks 函数式开发为主;熟练 useMemo / useCallback / memo 与 React 18 并发特性,能针对长列表与深层组件树做渲染优化。',
  'Vue 2 / 3:可独立维护存量项目,熟悉 Composition API 与响应式原理,支持跨栈协作与组件迁移。',
  'TypeScript:严格模式组织业务代码;熟练泛型、条件类型与 Pick / Omit / ReturnType 等工具类型,抽象通用 hooks 与组件 API,降低运行时类型隐患。',
  '样式与响应式:Flex / Grid 布局;Less / Sass / Tailwind 主题变量与 CSS Modules;暗色模式与基础可访问性落地经验。',
  '组件与文档:Ant Design 深度使用并参与企业级 fork 维护;基于 dumi 沉淀示例、API 与变更说明,降低跨业务线接入成本。',
  '复杂表单与可视化:react-hook-form 动态字段、跨表单联动与异步校验;ECharts 自定义主题、运营看板与大数据量交互优化。',
  '多端:Taro 微信小程序、React Native 项目交付;熟悉分包加载、原生桥接与多端构建差异处理。',
  '工程化:Umi(约定路由、dva)、Vite 自定义脚手架;pnpm workspace + Turborepo 管理多包与构建缓存;沉淀团队级 ESLint / Prettier / Husky / Commitlint 规范。',
  '构建优化:Webpack 5 / Vite 持久化缓存、代码分割与依赖预构建;通过产物分析、Tree-shaking 与按需引入显著缩短构建耗时。',
  '微前端与接口层:qiankun JS 沙箱、CSS 隔离与主子通信落地,支撑 15+ 子应用复用;axios 拦截器统一鉴权与错误处理,OpenAPI → TS 自动生成请求层。',
];

export type ResumeWorkExperienceItem = {
  company: string;
  role: string;
  /** 一段总述:角色定位 + 业务域 */
  summary: string;
  /** 分条亮点,与项目经验呼应,便于 HR 快速扫读 */
  highlights: string[];
  stack: string;
};

export const workExperience: ResumeWorkExperienceItem[] = [
  {
    company: '上海微创软件股份有限公司',
    role: 'Web 前端开发工程师 | 2022.09 - 至今',
    summary:
      '承接商汤系企业级控制台与平台类产品的前端研发:服务云计算、云存储、云网络等 IaaS / PaaS 控制台与运营后台,聚焦微前端基座、企业级组件库与构建治理,负责需求拆解、技术评审与发布闭环。',
    highlights: [
      '大装置多产品线:独立负责控制台与运营侧多模块迭代,推动微前端拆分与跨团队 UI / 物料复用,沉淀 15+ 可独立部署子应用,新模块接入工时由约 5 人日缩短至 1 人日。',
      'Agent 知识库:从 0 搭建 Vite + qiankun 基座与工程规范,定义主子路由约定、共享依赖与跨应用通信协议,后续业务模块接入成本下降约 50%;持续负责 Docker 化部署与线上问题排查,迭代以来未出现 P0 级故障。',
      'Sensed:维护 100+ 组件与 sensed-icons,负责私有 npm 发版与 dumi 文档站 Docker 内网发布;主导从 bisheng 迁移至 dumi、Webpack 5、TS 5、pnpm,本地启动 2min → 10s、生产构建 15min → 3min,日常迭代体验显著改善。',
    ],
    stack: 'React、Umi、Vite、qiankun、TypeScript、Ant Design、Sense Design、dumi、Webpack、pnpm、Monorepo、Docker',
  },
  {
    company: '中电金信软件有限公司',
    role: 'Web 前端开发工程师 | 2021.03 - 2022.08',
    summary:
      '服务于游戏发行与腾讯海外创作者运营:在 React / Vue 栈下端到端交付商业项目,核心能力集中在复杂表单、上传链路、Umi 内置国际化(locale)与第三方登录对接。',
    highlights: [
      '游戏侧:提审、渠道打包等系统端到端前端交付,基于 react-hook-form 抽象动态校验与 IndexedDB 草稿缓存,支撑每月 50+ 款游戏稳定上架,显著降低提报错误率。',
      '腾讯 IEGG:PUBGM / AOV 海外创作者平台(国际版和平精英、王者荣耀生态),覆盖社媒 OAuth 绑定、站外指标抓取与赏金评估、任务素材、Umi locale 国际化与数据中心等模块,平台累计服务 10K+ 海外创作者。',
      '多项目并行:沉淀 20+ 跨项目通用业务组件与上传/请求工具,稳定承接 3 条产品线 4 个工程的并行迭代,版本回滚与灰度发布无重大事故。',
    ],
    stack: 'React、Vue、Umi、Ant Design、react-hook-form、ECharts、Google Cloud、腾讯云、YouTube、玉符 SSO',
  },
];

export type ResumeProjectBlock =
  | { type: 'link'; text: string; href: string }
  | { type: 'paragraph'; label?: string; text: string }
  | { type: 'bullets'; label?: string; items: string[] }
  | { type: 'lines'; label?: string; items: string[] };

export type ResumeProject = {
  title: string;
  blocks: ResumeProjectBlock[];
};

export const projects: ResumeProject[] = [
  {
    title: '商汤大装置',
    blocks: [
      { type: 'link', text: '项目地址:https://www.sensecore.cn', href: 'https://www.sensecore.cn' },
      {
        type: 'paragraph',
        label: '项目描述:',
        text: '商汤大装置(SenseCore)是面向 AI 训练与推理场景的一站式云平台,对外输出 GPU 算力、对象/文件存储、VPC 网络等基础设施能力,对内支撑模型训练、数据治理与运营管理。前端涵盖用户控制台与运营后台两大形态,多产品线协同、强权限模型、高并发资源编排是核心挑战。',
      },
      {
        type: 'paragraph',
        label: '技术栈:',
        text: 'Umi、qiankun、React、Sense Design、dumi、Monorepo、Turborepo、pnpm、TypeScript',
      },
      {
        type: 'bullets',
        label: '项目职责:',
        items: [
          '·  负责 AOSS / AFS 等存储与 EIP / VPC 等网络及运营后台的前端需求落地,累计交付 30+ 功能模块,独立完成核心列表 / 详情 / 表单页与对应权限模型。',
          '·  主导基于 Sense Design + dumi 的业务组件库沉淀,封装通用容器、提示反馈、弹框表单、资源选择器等 10+ 高频组件,统一交互规范、API 与使用示例,避免重复实现导致的体验不一致,跨业务线复用率超 70%。',
          '·  设计大文件分片上传与断点续传方案:Web Worker 计算分片 MD5 + 失败分片重试 + 上传进度可视化,弱网场景上传成功率从 60% 提升至 95%,平均耗时降低约 50%。',
        ],
      },
    ],
  },
  {
    title: '量子城市 Agent 知识库',
    blocks: [
      {
        type: 'paragraph',
        label: '项目描述:',
        text: '企业知识管理与智能问答:文档、检索、审核与智能写作等能力,服务 Agent 场景下的检索与协作。',
      },
      {
        type: 'paragraph',
        label: '技术栈:',
        text: 'Vite、qiankun、React、Ant Design、axios、React Router、Husky、ESLint、Prettier、Docker',
      },
      {
        type: 'bullets',
        label: '项目职责:',
        items: [
          '·  从 0 搭建 Vite + qiankun 基座,定义主子路由约定、共享依赖与跨应用通信协议,后续模块接入工时由约 3 人日缩短至 0.5 人日。',
          '·  落地 Husky + lint-staged + Commitlint + ESLint + Prettier 提交前增量校验,代码 review 中格式与风格类问题基本消除,聚焦逻辑评审。',
          '·  打通 OpenAPI → TS 自动生成接口与类型,减少约 70% 请求层样板代码;Docker 多阶段构建 + 缓存复用,部署耗时由 30min 降至 5min。',
        ],
      },
    ],
  },
  {
    title: 'Sensed 组件库',
    blocks: [
      {
        type: 'paragraph',
        label: '项目描述:',
        text: '基于 Ant Design v4.16 fork 的私有组件库:统一大装置业务线 UI;同步维护图标库 sensed-icons。在保留 fork 定制的前提下,将源码渐进迁移至 Ant Design v5 能力体系,并对标官方 v5 的新增与演进组件;配合 dumi 文档与示例降低多业务线接入与升级成本。',
      },
      {
        type: 'paragraph',
        label: '技术栈:',
        text: 'React、dumi、Webpack、TypeScript、pnpm、react-components、Docker、公司私有 npm',
      },
      {
        type: 'bullets',
        label: '工作内容:',
        items: [
          '·  主导 bisheng → dumi、Webpack 5、TS 5、pnpm 迁移:通过持久化缓存 + 按需编译 + Tree-shaking 优化产物,本地启动 2min → 10s、生产构建 15min → 3min。',
          '·  跟随上游 react-components 演进,在 fork 组件上对齐 v5 能力升级:补齐 API、交互与边界行为,同步 dumi 示例与回归用例,业务线升级 PR 平均评审周期缩短约 50%。',
          '·  组件版本迭代、缺陷修复与兼容性治理;按月发布版本与变更说明,牵头跨 3+ 业务线的接入与回归,推动可配置业务组件统一多业务线交互与视觉。',
          '·  发版与站点:sensed、sensed-icons 发布至公司私有 npm;Sensed 文档站通过 Docker 镜像内网发布,相关 CI 流水线与线上问题由本人持续维护。',
        ],
      },
    ],
  },
  {
    title: '腾讯 IEGG · PUBGM / AOV 海外创作者平台(管理端 + 用户端)',
    blocks: [
      {
        type: 'link',
        text: '项目地址:https://sg.creatorhub.pubgmobile.com(需科学上网访问)',
        href: 'https://sg.creatorhub.pubgmobile.com',
      },
      {
        type: 'paragraph',
        label: '项目描述:',
        text: '面向海外市场的 PUBGM(《和平精英》国际版)与 AOV(《王者荣耀》国际版)内容生态:吸引创作者产出游戏向视频,支持绑定 YouTube、Instagram、Facebook 等社媒;创作者将视频与相关素材同步至站内即可参与任务与赏金结算。平台会拉取各绑定渠道上对应素材的点赞量、播放量等互动指标,纳入赏金评估与结算,为发行侧规模化用户原创内容供给与投放提供抓手。',
      },
      {
        type: 'paragraph',
        label: '技术栈:',
        text: 'React、dva、Umi、tea-component、react-hook-form、Swiper、ECharts、Google Cloud、腾讯云、玉符 SSO',
      },
      {
        type: 'bullets',
        label: '主要工作:',
        items: [
          '·  维护 4 个 PC 应用(管理端 / 用户端):落地 YouTube、Instagram、Facebook 等社媒 OAuth 全链路(授权回调、解绑、绑定态与站内业务字段同步),完成任务与素材投稿、权限与角色、奖励与结算配置等模块的端到端交付与线上问题闭环。',
          '·  站外互动数据(点赞、播放量、观看时长)在站内的展示与任务 / 赏金规则联动;基于 ECharts 输出运营数据中心与多维度看板,处理大数据量分页、指标口径校验与图表性能优化。',
          '·  沉淀通用上传组件与 react-hook-form 复杂表单工具;治理 Google Cloud / 腾讯云大文件直传链路,补齐失败重试、断点续传与异常上报,大文件投稿失败率显著下降。',
          '·  国际化:基于 Umi 内置 locale,在 PUBGM、AOV 用户端维护近 20 个国家与地区语言包,落地路由级语言切换与翻译灰度,与产品、翻译协作完成节奏排期与验收。',
        ],
      },
    ],
  },
  {
    title: '游戏提审系统',
    blocks: [
      {
        type: 'paragraph',
        label: '项目描述:',
        text: '多应用商店上架场景:资料预校验与提报流程,降低驳回与排期风险。',
      },
      {
        type: 'paragraph',
        label: '技术栈:',
        text: 'React、dva、Umi、react-hook-form、tea-component、Sass、腾讯云 COS、IndexedDB',
      },
      {
        type: 'bullets',
        label: '工作内容:',
        items: [
          '·  核心页面与模块端到端实现;基于 react-hook-form 抽象动态校验与跨字段联动,支撑多游戏类型差异化资料填写。',
          '·  IndexedDB 缓存菜单与操作态,支持断网回填;基于腾讯云 COS 分片上传 + 客户端校验,解决大文件直传 App Store Connect 场景。',
        ],
      },
    ],
  },
  {
    title: 'Ko咖啡(小程序)',
    blocks: [
      {
        type: 'paragraph',
        label: '项目描述:',
        text: '为自动咖啡设备提供微信扫码点单:进店、选品、下单与分享等基础闭环,对接线下设备点单场景。',
      },
      {
        type: 'paragraph',
        label: '技术栈:',
        text: 'React、Taro(微信小程序)、TypeScript',
      },
      {
        type: 'bullets',
        label: '项目职责:',
        items: [
          '·  基于 Taro 搭建工程(页面、tabBar、权限等),登录、支付、分享走微信原生能力与 Taro 封装 API,完成核心点单闭环。',
          '·  通过 subpackages 拆分主包与分包并做懒加载,主包体积控制在 2MB 内,首屏加载耗时降低约 40%。',
          '·  在复杂跳转场景结合 getCurrentPages 与 reLaunch,规避小程序路由栈深度上限带来的异常返回。',
          '·  列表页基于 IntersectionObserver 驱动分页请求与图片懒加载,减少首屏数据量与无效请求。',
        ],
      },
    ],
  },
  {
    title: 'UMI intl Hover(编辑器插件)',
    blocks: [
      {
        type: 'link',
        text: '项目地址:https://open-vsx.org/extension/umiintlhover/umi-intl-hover',
        href: 'https://open-vsx.org/extension/umiintlhover/umi-intl-hover',
      },
      {
        type: 'paragraph',
        label: '项目描述:',
        text: '面向 Umi 国际化的 VS Code / Cursor 插件,为 formatMessage 及 t、useTranslate 等封装提供 Hover 与转到定义。文案从 src/locales 静态读取,已上架 VS Code Marketplace 与 Open VSX。',
      },
      {
        type: 'paragraph',
        label: '技术栈:',
        text: 'TypeScript、VS Code Extension API',
      },
      {
        type: 'bullets',
        label: '项目职责:',
        items: [
          '·  从 0 实现 Hover 与 F12,识别 formatMessage 及封装调用,沿 import 追溯到文案 key。',
          '·  静态扫描独立项目、Monorepo 与 UMI pack;保存后自动刷新,状态栏展示文案条数。',
          '·  发布至 VS Code Marketplace 与 Open VSX,v1.5.1,安装量 1,800。',
        ],
      },
    ],
  },
];

export type ResumeEducationItem = {
  school: string;
  major: string;
  degree: string;
  period: string;
};

export const education: ResumeEducationItem[] = [
  {
    school: '南昌教育学院',
    major: '工商企业管理',
    degree: '大专',
    period: '2017.9 - 2020.7',
  },
  {
    school: '南昌大学',
    major: '行政管理',
    degree: '本科',
    period: '2021.2 - 2024.1',
  },
];

export const selfEvaluation =
  '五年前端开发经验,聚焦 React / Vue 中后台与平台型产品;近三年专注微前端架构(Umi / Vite + qiankun)与 Monorepo 工程化,完整经历过组件库从 bisheng / Webpack 4 向 dumi / Webpack 5 / Vite 的迁移,构建耗时优化 80%。具备从 0 到 1 搭建前端基座、工程规范与组件体系的能力,擅长用类型系统、自动化校验与可复用组件降低协作成本;在多项目并行节奏下,能稳定承接需求拆解、技术评审与线上问题闭环。';
