import { useState } from 'react'
import {
  compareCovers,
  coverMessage,
  historyKey,
  loadHistory,
  netMessage,
  netSideOf,
  saveHistory,
} from '../src/index'
import CidrField from './CidrField'
import './page.css'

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
      <h1>CIDR 是否覆盖的对比</h1>
      <p>
        先确定基准网段，再加入要对比的网段。只接受网段，例如
        10.0.0.0/8。测过的网段会留在这台浏览器里。
      </p>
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
        <ul className="cidr-rows">
          {rows.map((row) => {
            const side = netSideOf(row.cidr)
            return (
              <li key={row.cidr}>
                <span>{row.cidr}</span>
                {side ? <strong className={`cidr-net ${side}`}>{netMessage[side]}</strong> : null}
                <strong className={row.status}>{coverMessage[row.status]}</strong>
                <button
                  type="button"
                  onClick={() => setOthers((list) => list.filter((item) => item !== row.cidr))}
                >
                  移除
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
    </main>
  )
}
