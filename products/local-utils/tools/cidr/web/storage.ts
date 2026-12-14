import { historyKey, loadHistory, saveHistory } from '../src/index'

export function readStoredHistory(): string[] {
  try {
    return loadHistory(localStorage.getItem(historyKey))
  } catch {
    return []
  }
}

export function storeCidr(value: string): string[] {
  const next = saveHistory(readStoredHistory(), value)
  localStorage.setItem(historyKey, JSON.stringify(next))
  return next
}
