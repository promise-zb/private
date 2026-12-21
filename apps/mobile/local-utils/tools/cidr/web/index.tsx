import { useState } from 'react'
import { Button, Space, Tag, Typography } from 'antd'
import {
  compareCovers,
  coverMessage,
  historyKey,
  loadHistory,
  netMessage,
  netSideOf,
  saveHistory,
  type CoverStatus,
} from '../src/index'
import CidrField from './components/cidr_field'
import './index.css'

const coverColor: Record<CoverStatus, string> = {
  same: 'blue',
  covers: 'blue',
  covered: 'cyan',
  overlap: 'default',
  apart: 'default',
}

const netColor = {
  internal: 'green',
  external: 'blue',
  mixed: 'default',
} as const

function readHistory(): string[] {
  try {
    return loadHistory(localStorage.getItem(historyKey))
  } catch {
    return []
  }
}

export default function CidrPage() {
  const [base, setBase] = useState('')
  const [others, setOthers] = useState<string[]>([])
  const [history, setHistory] = useState<string[]>(readHistory)
  const rows = compareCovers(base, others)

  function remember(cidr: string) {
    const next = saveHistory(readHistory(), cidr)
    localStorage.setItem(historyKey, JSON.stringify(next))
    setHistory(next)
  }

  return (
    <main className="cidr">
      <Typography.Title level={4}>CIDR 是否覆盖的对比</Typography.Title>
      <Typography.Paragraph type="secondary">
        先确定基准网段，再加入要对比的网段。只接受网段，例如 10.0.0.0/8。测过的网段会留在这台浏览器里。
      </Typography.Paragraph>
      <CidrField
        label="基准"
        action="确定"
        history={history}
        keep
        onCommit={(cidr) => {
          setBase(cidr)
          remember(cidr)
        }}
      />
      {base ? (
        <CidrField
          label="对比"
          action="加入对比"
          history={history}
          onCommit={(cidr) => {
            setOthers((list) => (list.includes(cidr) ? list : [...list, cidr]))
            remember(cidr)
          }}
        />
      ) : null}
      {rows.length > 0 ? (
        <Space direction="vertical" size={8} style={{ display: 'flex' }}>
          {rows.map((row) => {
            const side = netSideOf(row.cidr)
            return (
              <Space key={row.cidr} className="cidr-row">
                <Typography.Text code>{row.cidr}</Typography.Text>
                {side ? <Tag color={netColor[side]}>{netMessage[side]}</Tag> : null}
                <Tag color={coverColor[row.status]}>{coverMessage[row.status]}</Tag>
                <Button
                  type="text"
                  onClick={() => setOthers((list) => list.filter((item) => item !== row.cidr))}
                >
                  移除
                </Button>
              </Space>
            )
          })}
        </Space>
      ) : null}
    </main>
  )
}
