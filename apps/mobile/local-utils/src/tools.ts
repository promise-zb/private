export const tools = [
  {
    id: 'floor-area',
    name: '图纸面积计算',
    summary: '识别图纸上的长度并计算面积',
  },
  {
    id: 'sign',
    name: '签名助手',
    summary: '给 PDF 手写签名，文件只在本机',
  },
  {
    id: 'cidr',
    name: 'CIDR 是否覆盖的对比',
    summary: '对比基准网段是否覆盖其他网段',
  },
  {
    id: 'sz-map',
    name: '深圳规划地图',
    summary: '把地籍图图例和法定图则公布标在深圳市地图上',
  },
] as const;

export type ToolId = (typeof tools)[number]['id'];

export type RootStack = { Home: undefined } & Record<ToolId, undefined>;
