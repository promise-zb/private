import { useEffect, useState } from 'react';
import { Alert, Button, Modal, Typography, Upload } from 'antd';
import { areaStatus, calcAreas, formatResult, type AreaResult } from '../src/index';
import { recognize } from './ocr';
import './index.css';

export default function FloorAreaPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [result, setResult] = useState<AreaResult | null>(null);
  const [notice, setNotice] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) return undefined;
    const next = URL.createObjectURL(file);
    setPreview(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  async function onFile(next: File) {
    setFile(next);
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const boxes = await recognize(next);
      const areas = calcAreas(boxes);
      setResult(areas);
      setNotice(areas.status !== areaStatus.ok);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '识别失败');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="floor-area">
      <Typography.Title level={4}>图纸面积计算</Typography.Title>
      <Typography.Paragraph type="secondary">选择图纸后自动识别。只计算标了长度或面积的区域。</Typography.Paragraph>
      <Upload
        accept="image/*"
        showUploadList={false}
        disabled={loading}
        beforeUpload={(next) => {
          void onFile(next);
          return false;
        }}
      >
        <Button type="primary" disabled={loading}>
          {loading ? '识别中…' : '选择图纸'}
        </Button>
      </Upload>
      {error ? <Alert type="error" showIcon title={error} style={{ marginTop: 16 }} /> : null}
      {preview || result ? (
        <section className="floor-layout">
          {preview ? <img src={preview} alt="图纸预览" /> : <span />}
          {result ? <pre className="report">{formatResult(result)}</pre> : null}
        </section>
      ) : null}
      <Modal
        open={notice && !!result}
        title="计算结果"
        onCancel={() => setNotice(false)}
        footer={
          <Button type="primary" onClick={() => setNotice(false)}>
            知道了
          </Button>
        }
      >
        {result?.message}
      </Modal>
    </main>
  );
}
