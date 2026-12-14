import { useState } from 'react'
import { netMessage, netSideOf, readCidr } from '../src/index'

interface CidrFieldProps {
  label: string
  action: string
  history: string[]
  keep?: boolean
  onCommit: (cidr: string) => void
}

export default function CidrField({
  label,
  action,
  history,
  keep = false,
  onCommit,
}: CidrFieldProps) {
  const [text, setText] = useState('')
  const [hint, setHint] = useState('')
  const cidr = readCidr(text)
  const side = cidr ? netSideOf(cidr) : null

  function commit() {
    if (!cidr) {
      setHint('请输入网段，例如 10.0.0.0/8')
      return
    }
    setHint('')
    onCommit(cidr)
    setText(keep ? cidr : '')
  }

  function pickCidr(value: string) {
    const next = readCidr(value)
    if (!next) return
    setHint('')
    setText(next)
  }

  return (
    <div className="cidr-entry">
      <span className="cidr-label">{label}</span>
      <input
        className="cidr-input"
        aria-label={label}
        placeholder="例如 10.0.0.0/8"
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          setHint('')
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') commit()
        }}
      />
      <button type="button" className="cidr-confirm" disabled={!cidr} onClick={commit}>
        {action}
      </button>
      {side ? <strong className={`cidr-net ${side}`}>{netMessage[side]}</strong> : null}
      <select
        className="cidr-history"
        aria-label="选择已测网段"
        value=""
        onChange={(event) => {
          if (event.target.value) pickCidr(event.target.value)
        }}
      >
        <option value="">选择已测网段</option>
        {history.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
      {hint ? <p className="cidr-hint">{hint}</p> : null}
    </div>
  )
}
