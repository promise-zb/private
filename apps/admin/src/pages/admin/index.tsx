import {
  clearAdminToken,
  fetchVisitors,
  readAdminToken,
  type VisitorRow,
} from '@/api/adminAuth';
import { Button, Card, Table, Typography } from 'antd';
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [total, setTotal] = useState(0);
  const [ipCount, setIpCount] = useState(0);
  const [visitors, setVisitors] = useState<VisitorRow[]>([]);

  useEffect(() => {
    const token = readAdminToken();
    if (!token) {
      window.location.replace('/admin/singin');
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
          window.location.replace('/admin/singin');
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
    { title: '访客 IP', dataIndex: 'ip', width: 156 },
    {
      title: '城市地址',
      dataIndex: 'city',
      width: 168,
      render: (city: string | null) => city || '未知',
    },
    {
      title: '最近访问',
      dataIndex: 'last_seen_at',
      width: 176,
      render: (value: string | null) => formatTime(value),
    },
    {
      title: '首次访问',
      dataIndex: 'first_seen_at',
      width: 176,
      render: (value: string | null) => formatTime(value),
    },
    {
      title: '该 IP 访问次数',
      dataIndex: 'hit_count',
      width: 128,
      align: 'right',
    },
  ];

  const logout = () => {
    clearAdminToken();
    window.location.assign('/home');
  };

  return (
    <div className="admin-shell">
      <Card
        className="admin-panel"
        variant="outlined"
        title="管理后台"
        extra={
          <Button type="link" onClick={logout}>
            退出
          </Button>
        }
      >
        <div className="admin-stats">
          <div>
            <Typography.Text type="secondary">总访问次数</Typography.Text>
            <div className="admin-stat-value">{total.toLocaleString('zh-CN')}</div>
          </div>
          <div>
            <Typography.Text type="secondary">独立访客 IP</Typography.Text>
            <div className="admin-stat-value">{ipCount.toLocaleString('zh-CN')}</div>
          </div>
        </div>
        {error ? <Typography.Paragraph type="danger">{error}</Typography.Paragraph> : null}
        <Table<VisitorRow>
          className="admin-table"
          rowKey="ip"
          size="small"
          loading={loading}
          columns={columns}
          dataSource={visitors}
          pagination={{ pageSize: 10, hideOnSinglePage: true, showSizeChanger: false }}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: '还没有访客记录' }}
        />
      </Card>
    </div>
  );
}

export default Admin;
