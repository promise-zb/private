import { useRef, useState } from 'react';
import { Alert, Button, Modal, Space } from 'antd';
import SignaturePad, { type SignaturePadHandle } from '../signature_pad';

interface SignModalProps {
  png: Uint8Array | null;
  onClose: () => void;
  onSave: (png: Uint8Array) => void;
}

export default function SignModal({ png, onClose, onSave }: SignModalProps) {
  const padRef = useRef<SignaturePadHandle>(null);
  const [error, setError] = useState('');

  function restore() {
    const pad = padRef.current;
    if (!pad) return;
    pad.resize();
    if (!png) return;
    void pad.loadPng(png).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : '无法回显签名');
    });
  }

  async function save() {
    const pad = padRef.current;
    if (!pad || pad.isEmpty()) {
      setError('请先手写签名');
      return;
    }
    try {
      onSave(await pad.toPngBytes());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '无法导出签名');
    }
  }

  return (
    <Modal
      open
      rootClassName="sign-editor"
      width={960}
      title={png ? '修改签名' : '手写签名'}
      onCancel={onClose}
      afterOpenChange={(opened) => {
        if (opened) restore();
      }}
      footer={
        <Space>
          <Button onClick={onClose}>取消</Button>
          <Button
            onClick={() => {
              padRef.current?.clear();
              setError('');
            }}
          >
            清空
          </Button>
          <Button type="primary" onClick={() => void save()}>
            保存
          </Button>
        </Space>
      }
    >
      <div className="pad-wrap">
        <SignaturePad ref={padRef} className="pad" tall />
      </div>
      {error ? <Alert type="warning" showIcon title={error} /> : null}
    </Modal>
  );
}
