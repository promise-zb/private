import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightOutlined } from '@ant-design/icons';
import { Card, Col, Row, Tabs, Typography } from 'antd';
import { GUIDE_GROUPS, seriesInGroup } from '@/guides/catalog';
import './index.scss';

const { Title, Paragraph, Text } = Typography;

function List() {
  const navigate = useNavigate();
  const [group, setGroup] = useState<(typeof GUIDE_GROUPS)[number]['key']>(GUIDE_GROUPS[0].key);
  const current = GUIDE_GROUPS.find((item) => item.key === group) ?? GUIDE_GROUPS[0];
  const list = seriesInGroup(current.series);

  return (
    <div className="blog-wrap">
      <div className="blog-shell">
        <header className="blog-hero">
          <Title level={2}>从 0 到 1</Title>
          <Text type="secondary">每张卡片是一套给新手的教程。点进去按章节阅读，从概念一直到能在项目里用。</Text>
        </header>

        <Tabs
          className="blog-category-tabs"
          activeKey={group}
          onChange={(key) => setGroup(key as (typeof GUIDE_GROUPS)[number]['key'])}
          items={GUIDE_GROUPS.map((item) => ({ key: item.key, label: item.label }))}
        />

        <Row gutter={[16, 16]}>
          {list.map((series) => (
            <Col key={series.id} xs={24} sm={12} lg={8}>
              <Card
                hoverable
                className="blog-card"
                title={series.title}
                onClick={() => navigate(`/blog/guide/${series.id}`)}
              >
                <Paragraph className="blog-card-summary" ellipsis={{ rows: 3 }}>
                  {series.summary}
                </Paragraph>
                <Text type="secondary">{series.chapters.length} 篇</Text>
                <div className="blog-list-footer">
                  <span>
                    开始阅读 <ArrowRightOutlined />
                  </span>
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      </div>
    </div>
  );
}

export default List;
