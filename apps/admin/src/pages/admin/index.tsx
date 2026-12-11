import { fetchVisitors, readAdminToken, type VisitorRow } from '@/api/adminAuth';
import { getAntdLocale, useLocale } from '@packages/i18n';
import { Card, Statistic, Table, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useEffect, useState } from 'react';
import './index.scss';

function formatTime(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('zh-CN', { hour12: false });
}

function Admin() {
  const { locale } = useLocale();
  const pagerLocale = getAntdLocale(locale).Pagination;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [total, setTotal] = useState(0);
  const [ipCount, setIpCount] = useState(0);
  const [visitors, setVisitors] = useState<VisitorRow[]>([]);

  useEffect(() => {
    const token = readAdminToken();
    if (!token) {
      window.location.replace('/login');
      return;
    }
    let cancelled = false;
    fetchVisitors(token)
      .then((data) => {
        if (cancelled) return;
        setTotal(data.total);
        setIpCount(data.ip_count);
        setVisitors(data.visitors);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof Error && err.message === 'unauthorized') {
          window.location.replace('/login');
          return;
        }
        setError(err instanceof Error ? err.message : '访客列表加载失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const columns: ColumnsType<VisitorRow> = [
    { title: '访客 IP', dataIndex: 'ip' },
    {
      title: '城市地址',
      dataIndex: 'city',
      render: (city: string | null) => city || '未知',
    },
    {
      title: '最近访问',
      dataIndex: 'last_seen_at',
      render: (value: string | null) => formatTime(value),
    },
    {
      title: '首次访问',
      dataIndex: 'first_seen_at',
      render: (value: string | null) => formatTime(value),
    },
    {
      title: '该 IP 访问次数',
      dataIndex: 'hit_count',
      align: 'right',
    },
  ];

  return (
    <div className="admin-shell">
      <Card className="admin-panel" variant="outlined" title="管理后台">
        <div className="admin-stats">
          <Statistic title="总访问次数" value={total} />
          <Statistic title="独立访客 IP" value={ipCount} />
        </div>
        {error ? <Typography.Paragraph type="danger">{error}</Typography.Paragraph> : null}
        <Table<VisitorRow>
          className="admin-table"
          rowKey="ip"
          loading={loading}
          columns={columns}
          dataSource={visitors}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            showTotal: (count) => (locale === 'en' ? `Total ${count}` : `共 ${count} 条`),
            hideOnSinglePage: false,
            locale: pagerLocale,
          }}
          locale={{ emptyText: locale === 'en' ? 'No visitors yet' : '还没有访客记录' }}
        />
      </Card>
    </div>
  );
}

export default Admin;
