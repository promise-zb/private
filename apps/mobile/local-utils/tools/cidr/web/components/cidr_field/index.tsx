import { useState } from 'react';
import { Button, Input, Select, Space, Tag, Typography } from 'antd';
import { netMessage, netSideOf, readCidr } from '../../../src/index';

const netColor = {
  internal: 'green',
  external: 'blue',
  mixed: 'default',
} as const;

interface CidrFieldProps {
  label: string;
  action: string;
  history: string[];
  keep?: boolean;
  onCommit: (cidr: string) => void;
}

export default function CidrField({ label, action, history, keep = false, onCommit }: CidrFieldProps) {
  const [text, setText] = useState('');
  const [hint, setHint] = useState('');
  const cidr = readCidr(text);
  const side = cidr ? netSideOf(cidr) : null;

  function commit() {
    if (!cidr) {
      setHint('请输入网段，例如 10.0.0.0/8');
      return;
    }
    setHint('');
    onCommit(cidr);
    setText(keep ? cidr : '');
  }

  function pickCidr(value: string) {
    const next = readCidr(value);
    if (!next) return;
    setHint('');
    setText(next);
  }

  return (
    <Space wrap align="center" style={{ marginBottom: 16 }}>
      <Typography.Text type="secondary">{label}</Typography.Text>
      <Input
        aria-label={label}
        placeholder="例如 10.0.0.0/8"
        value={text}
        status={hint ? 'error' : undefined}
        style={{ width: 320 }}
        onChange={(event) => {
          setText(event.target.value);
          setHint('');
        }}
        onPressEnter={commit}
      />
      <Button type="primary" disabled={!cidr} onClick={commit}>
        {action}
      </Button>
      {side ? <Tag color={netColor[side]}>{netMessage[side]}</Tag> : null}
      <Select
        aria-label="选择已测网段"
        placeholder="选择已测网段"
        value={null}
        style={{ width: 220 }}
        options={history.map((item) => ({ value: item, label: item }))}
        onChange={pickCidr}
      />
      {hint ? <Typography.Text type="danger">{hint}</Typography.Text> : null}
    </Space>
  );
}
