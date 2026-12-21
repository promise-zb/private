import { describe, expect, it } from 'vitest';
import { districts } from './districts';
import { cadastralLegend, queryNotice } from './layers';

describe('sz map layers', () => {
  it('keeps the cadastral legend and the query notice', () => {
    expect(cadastralLegend.map((item) => item.name)).toEqual([
      '地籍区',
      '地籍子区',
      '已供已发证宗地',
      '已供未发证宗地',
      '国有未供应土地',
    ]);
    expect(cadastralLegend.find((item) => item.name === '地籍区')?.note).toContain('不是权属界');
    expect(cadastralLegend.find((item) => item.name === '已供已发证宗地')?.note).toContain('绿色');
    expect(cadastralLegend.every((item) => item.note)).toBe(true);
    expect(queryNotice.title).toBe('查询须知');
    expect(queryNotice.items).toHaveLength(6);
    expect(queryNotice.items[0]).toContain('不含深汕合作区');
    expect(districts.map((item) => item.name)).toEqual([
      '罗湖区',
      '福田区',
      '南山区',
      '宝安区',
      '龙岗区',
      '盐田区',
      '龙华区',
      '坪山区',
      '光明区',
    ]);
  });
});
