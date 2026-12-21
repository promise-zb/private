import { Alert, Button, Card, Space, Typography, Upload } from 'antd';
import { createRoot } from 'react-dom/client';
import { useRef, useState } from 'react';
import { mountPreview } from '../src/index.ts';

const samples = ['sample.docx', 'sample.xlsx', 'sample.pptx', 'sample.pdf'];

function Demo() {
  const host = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  const open = async (name: string, data: ArrayBuffer) => {
    if (!host.current) return;
    setError('');
    try {
      await mountPreview(host.current, data, name);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '预览失败');
    }
  };
  return (
    <div
      style={{
        padding: 24,
        height: '100vh',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}
    >
      <Typography.Title level={3} style={{ margin: 0 }}>
        文档预览
      </Typography.Title>
      <Space wrap>
        {samples.map((name) => (
          <Button
            key={name}
            onClick={() => {
              void fetch(`/${name}`)
                .then((res) => res.arrayBuffer())
                .then((data) => open(name, data));
            }}
          >
            打开 {name}
          </Button>
        ))}
      </Space>
      <Card>
        <Upload.Dragger
          accept=".docx,.xlsx,.pptx,.pdf"
          showUploadList={false}
          beforeUpload={(file) => {
            void file.arrayBuffer().then((data) => open(file.name, data));
            return false;
          }}
        >
          <p>把 Word、Excel、PPT 或 PDF 拖到这里，只预览，不能编辑。</p>
        </Upload.Dragger>
      </Card>
      {error ? <Alert type="error" showIcon message={error} /> : null}
      <div ref={host} style={{ flex: 1, minHeight: 420, border: '1px solid #f0f0f0' }} />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Demo />);
