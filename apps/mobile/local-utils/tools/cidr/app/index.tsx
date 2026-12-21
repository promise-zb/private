import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import {
  compareCovers,
  coverMessage,
  netMessage,
  netSideOf,
  readCidr,
  saveHistory,
} from '../src/index'

interface CidrFieldProps {
  label: string
  action: string
  history: string[]
  keep?: boolean
  onCommit: (cidr: string) => void
}

function CidrField({ label, action, history, keep = false, onCommit }: CidrFieldProps) {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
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

  function pick(value: string) {
    const next = readCidr(value)
    if (!next) return
    setHint('')
    setText(next)
    setOpen(false)
  }

  return (
    <View style={styles.entry}>
      <View style={styles.line}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          placeholder="例如 10.0.0.0/8"
          value={text}
          style={styles.input}
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={(value) => {
            setText(value)
            setHint('')
          }}
          onSubmitEditing={commit}
        />
        <Pressable onPress={commit} disabled={!cidr}>
          <Text style={[styles.confirm, !cidr ? styles.confirmOff : null]}>{action}</Text>
        </Pressable>
        {side ? <Text style={[styles.net, styles[side]]}>{netMessage[side]}</Text> : null}
        <Pressable
          accessibilityLabel="选择已测网段"
          style={styles.filter}
          onPress={() => setOpen((current) => !current)}
        >
          <Text style={styles.filterMark}>{history.length > 0 ? '选择已测网段' : '暂无记录'}</Text>
        </Pressable>
      </View>
      {open ? (
        <View style={styles.menu}>
          {history.length > 0 ? (
            history.map((item) => (
              <Pressable key={item} onPress={() => pick(item)}>
                <Text style={styles.option}>{item}</Text>
              </Pressable>
            ))
          ) : (
            <Text style={styles.empty}>还没有测过的网段</Text>
          )}
        </View>
      ) : null}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  )
}

export default function CidrScreen() {
  const [base, setBase] = useState('')
  const [others, setOthers] = useState<string[]>([])
  const [history, setHistory] = useState<string[]>([])
  const rows = compareCovers(base, others)

  function remember(cidr: string) {
    setHistory((list) => saveHistory(list, cidr))
  }

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={styles.desc}>
        先确定基准网段，再加入要对比的网段。只接受网段，例如 10.0.0.0/8。
      </Text>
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
      {rows.map((row) => {
        const side = netSideOf(row.cidr)
        return (
          <View key={row.cidr} style={styles.row}>
            <Text style={styles.cidr}>{row.cidr}</Text>
            {side ? <Text style={[styles.net, styles[side]]}>{netMessage[side]}</Text> : null}
            <Text style={styles[row.status]}>{coverMessage[row.status]}</Text>
            <Pressable
              onPress={() => setOthers((list) => list.filter((item) => item !== row.cidr))}
            >
              <Text>移除</Text>
            </Pressable>
          </View>
        )
      })}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 12, backgroundColor: '#f5f6f8' },
  desc: { color: '#666' },
  entry: { gap: 8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  label: { color: '#667085' },
  input: {
    flexGrow: 1,
    minWidth: 160,
    height: 40,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#d0d5dd',
    borderRadius: 6,
    backgroundColor: '#fff',
  },
  confirm: { color: '#e11d48', fontSize: 16 },
  confirmOff: { color: '#f0a3b0' },
  net: {
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: 999,
    fontSize: 12,
  },
  internal: { backgroundColor: '#ecfdf3', color: '#067647' },
  external: { backgroundColor: '#eff4ff', borderColor: '#b2ccff', color: '#175cd3' },
  mixed: { backgroundColor: '#f8f9fb', borderColor: '#d0d5dd', color: '#344054' },
  filter: {
    alignSelf: 'flex-start',
    height: 36,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#d0d5dd',
    borderRadius: 6,
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  filterMark: { color: '#667085' },
  menu: {
    borderWidth: 1,
    borderColor: '#d0d5dd',
    borderRadius: 8,
    backgroundColor: '#fff',
  },
  option: { paddingHorizontal: 10, paddingVertical: 8, fontFamily: 'Menlo' },
  empty: { padding: 10, color: '#98a2b3' },
  hint: { color: '#c2410c' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#fff',
  },
  cidr: { flex: 1, fontFamily: 'Menlo' },
  same: { color: '#1677ff' },
  covers: { color: '#1677ff' },
  covered: { color: '#0f766e' },
  overlap: { color: '#666' },
  apart: { color: '#666' },
})
