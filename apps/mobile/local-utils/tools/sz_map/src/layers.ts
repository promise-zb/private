export interface LegendItem {
  name: string;
  kind: 'line' | 'fill';
  color: string;
  stroke: string;
  thick: number;
  note?: string;
}

export const cadastralLegend: LegendItem[] = [
  {
    name: '地籍区',
    kind: 'line',
    color: '#efbfff',
    stroke: '#efbfff',
    thick: 4,
    note: '按街道范围，结合道路、河流等明显地物划出的土地管理范围。只是工作界线，不是行政区界，也不是权属界。这张图没有单独画出。',
  },
  {
    name: '地籍子区',
    kind: 'line',
    color: '#efbfff',
    stroke: '#efbfff',
    thick: 2,
    note: '在一个地籍区里再划出的小范围。还没办用地审批或登记的地，查询结果给到地籍区和地籍子区。这张图没有单独画出。',
  },
  {
    name: '已供已发证宗地',
    kind: 'fill',
    color: '#e9ffbe',
    stroke: '#38aa00',
    thick: 1,
    note: '已经供应，并且办了登记发证。对照图里用这个绿色盖在底图上。',
  },
  {
    name: '已供未发证宗地',
    kind: 'fill',
    color: '#ffff73',
    stroke: '#e69800',
    thick: 1,
    note: '已经供应，还没有发证。图例是这个黄色。对照图里的黄色宗地是备案。',
  },
  {
    name: '国有未供应土地',
    kind: 'fill',
    color: '#ededed',
    stroke: '#d3d3d3',
    thick: 1,
    note: '仍是国有、还没有供应的土地。图例保留这项，这张图没有单独涂出。',
  },
];

export const queryNotice = {
  title: '查询须知',
  lead: '申请人在申请查询前需仔细阅读本须知：',
  items: [
    '一、查询范围：深圳市全市域（不含深汕合作区）。',
    '二、查询内容：对于已办理用地审批或不动产登记的，查询宗地的宗地边界、宗地号和宗地代码、土地面积、土地用途、土地位置；对于未办理用地审批及不动产权登记的，查询地块所在的地籍区和地籍子区信息。',
    '三、查询对象：任何人。',
    '四、数据更新情况：宗地信息实时更新。',
    '五、收费：不收取任何费用。',
    '六、开放时间：全天24小时。',
  ],
};

export const sources = {
  cadastral: 'https://pnr.sz.gov.cn/d-djtcx/djtcx/index.html',
};
