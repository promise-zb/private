import { describe, expect, it } from 'vitest'
import { loadHistory, saveHistory } from './history'

describe('history', () => {
  it('stores the newest valid CIDR first and drops junk', () => {
    expect(saveHistory(['10.0.0.0/8'], '10.1.2.3/24')).toEqual(['10.1.2.0/24', '10.0.0.0/8'])
    expect(saveHistory(['10.0.0.0/8'], '10.0.0.1/8')).toEqual(['10.0.0.0/8'])
    expect(saveHistory(['10.0.0.0/8'], 'abc')).toEqual(['10.0.0.0/8'])
    expect(loadHistory(JSON.stringify(['10.1.2.3/24', 'nope', 1, '10.1.2.0/24']))).toEqual([
      '10.1.2.0/24',
    ])
    expect(loadHistory('not json')).toEqual([])
  })
})
