import {
  ApiOutlined,
  ApartmentOutlined,
  EnvironmentOutlined,
  HighlightOutlined,
  LineChartOutlined,
  ScanOutlined,
} from '@ant-design/icons';
import { Card, Typography } from 'antd';
import { Link } from 'react-router-dom';
import './index.scss';

const UTIL_ITEMS = [
  {
    key: 'floor-area',
    title: '图纸面积计算',
    desc: '识别图纸上的长度并计算面积',
    path: '/utils/floor-area',
    icon: <ScanOutlined />,
  },
  {
    key: 'sign',
    title: '签名助手',
    desc: '给 PDF 手写签名，文件只在本机',
    path: '/utils/sign',
    icon: <HighlightOutlined />,
  },
  {
    key: 'cidr',
    title: 'CIDR 是否覆盖的对比',
    desc: '对比基准网段是否覆盖其他网段',
    path: '/utils/cidr',
    icon: <ApartmentOutlined />,
  },
  {
    key: 'sz-map',
    title: '深圳规划地图',
    desc: '把地籍图图例和法定图则公布标在深圳市地图上',
    path: '/utils/sz-map',
    icon: <EnvironmentOutlined />,
  },
  {
    key: 'openapi',
    title: 'OpenAPI SDK 说明',
    desc: '基于 api-server.yaml 展示 openapi-axios-sdk 接入步骤与调用示例（仅展示，不发起请求）。',
    path: '/utils/openapi',
    icon: <ApiOutlined />,
  },
  {
    key: 'stock-cost',
    title: '股票持仓成本',
    desc: '根据当前持仓与加仓信息，计算摊薄后的持仓成本（含默认 5 元佣金）。',
    path: '/utils/stock-cost',
    icon: <LineChartOutlined />,
  },
];

function UtilsList() {
  return (
    <div className="utils-page">
      <div className="utils-page__inner">
        <Typography.Title level={4} className="utils-page__title">
          工具箱
        </Typography.Title>
        <Typography.Paragraph type="secondary" className="utils-page__subtitle">
          实用小工具集合，后续可在此继续追加。
        </Typography.Paragraph>
        <div className="utils-page__grid">
          {UTIL_ITEMS.map((item) => (
            <Link key={item.key} to={item.path} className="utils-page__card-link">
              <Card hoverable className="utils-page__card">
                <div className="utils-page__card-icon">{item.icon}</div>
                <Typography.Title level={5} className="utils-page__card-title">
                  {item.title}
                </Typography.Title>
                <Typography.Paragraph type="secondary" className="utils-page__card-desc">
                  {item.desc}
                </Typography.Paragraph>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export default UtilsList;
