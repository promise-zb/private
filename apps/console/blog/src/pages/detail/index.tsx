import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { Button, Card, Menu, Space, Typography } from 'antd';
import { BlogMarkdown } from '@/components/blog_markdown';
import { findSeries, guideHref } from '@/guides/catalog';
import './index.scss';

const { Title, Paragraph } = Typography;

function Detail() {
  const { series: seriesId = '', chapter: chapterParam } = useParams();
  const navigate = useNavigate();
  const series = findSeries(seriesId);
  const chapter = series?.chapters.find((item) => item.id === chapterParam) ?? series?.chapters[0];

  if (!series || !chapter) {
    return (
      <div className="blog-shell blog-empty">
        <Title level={3}>没有这篇教程</Title>
        <Paragraph>链接可能已失效。</Paragraph>
        <Button type="primary" ghost onClick={() => navigate('/blog/list')}>
          返回目录
        </Button>
      </div>
    );
  }

  const index = series.chapters.findIndex((item) => item.id === chapter.id);
  const prev = series.chapters[index - 1];
  const next = series.chapters[index + 1];
  const openChapter = (id: string) => navigate(`/blog/guide/${series.id}/${id}`);

  return (
    <div className="blog-shell blog-detail-shell">
      <div className="blog-detail-head">
        <Button type="link" icon={<ArrowLeftOutlined />} onClick={() => navigate('/blog/list')}>
          返回目录
        </Button>
        <Title level={2}>{series.title}</Title>
        <Paragraph type="secondary">{series.summary}</Paragraph>
      </div>
      <div className="blog-detail-split">
        <div className="blog-detail-nav">
          <Menu
            mode="inline"
            selectedKeys={[chapter.id]}
            items={series.chapters.map((item) => ({
              key: item.id,
              label: item.title,
            }))}
            onClick={({ key }) => openChapter(key)}
          />
        </div>
        <Card className="blog-detail-card" variant="borderless">
          <div className="blog-detail-article" key={chapter.id}>
            <BlogMarkdown markdown={chapter.markdown} resolveHref={(href) => guideHref(series.id, href)} />
          </div>
          <Space className="blog-detail-back">
            <Button disabled={!prev} icon={<ArrowLeftOutlined />} onClick={() => prev && openChapter(prev.id)}>
              上一篇
            </Button>
            <Button disabled={!next} type="primary" onClick={() => next && openChapter(next.id)}>
              下一篇 <ArrowRightOutlined />
            </Button>
          </Space>
        </Card>
      </div>
    </div>
  );
}

export default Detail;
