import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  absoluteUrl,
  clipText,
  collectionDescription,
  escapeHtml,
  pieceDescription,
  renderRobots,
  renderSitemap,
} from './seo.ts';

describe('站点元信息', () => {
  it('截断说明并保留整字', () => {
    assert.equal(clipText('短句。', 10), '短句。');
    assert.equal(clipText('一二三四五', 4), '一二三…');
  });

  it('篇目说明先用导语，没有导语就用正文', () => {
    assert.equal(
      pieceDescription({ title: '马上作', author: '戚继光', intro: '戚继光镇守蓟州。', body: '南北驱驰' }),
      '戚继光镇守蓟州。',
    );
    assert.match(
      pieceDescription({
        title: '马上作',
        author: '戚继光',
        intro: '',
        body: '《马上作》\n[明] 戚继光\n南北驱驰报主情，\n',
      }),
      /南北驱驰报主情/,
    );
  });

  it('文集说明带上篇目表里的简介', () => {
    assert.match(collectionDescription('宋词三百首', '共282首', 282), /^宋词三百首。共282首/);
  });

  it('转义标题里的符号', () => {
    assert.equal(escapeHtml(`甲 & 乙 <丙> "丁"`), '甲 &amp; 乙 &lt;丙&gt; &quot;丁&quot;');
  });

  it('有站点地址时写出绝对链接', () => {
    const xml = renderSitemap('https://shi.example', [{ path: '/poetry/songci300/001' }]);
    assert.match(xml, /<loc>https:\/\/shi\.example\/poetry\/songci300\/001<\/loc>/u);
    assert.match(renderRobots('https://shi.example'), /Sitemap: https:\/\/shi\.example\/poetry\/sitemap\.xml/u);
    assert.equal(absoluteUrl('', '/poetry/songci300'), '/poetry/songci300');
  });
});
