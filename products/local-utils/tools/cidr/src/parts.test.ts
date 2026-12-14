import { describe, expect, it } from 'vitest'
import { loadHistory, saveHistory } from './history'
import {
  cidrFromParts,
  emptyParts,
  numberChoices,
  octetText,
  partsFromCidr,
  prefixText,
} from './parts'

describe('octet and prefix text', () => {
  it('keeps only a number in range', () => {
    expect(octetText('10a')).toBe('10')
    expect(octetText('010')).toBe('10')
    expect(octetText('999')).toBe('255')
    expect(prefixText('08')).toBe('8')
    expect(prefixText('40')).toBe('32')
    expect(prefixText('')).toBe('')
  })

  it('lists every legal octet and prefix', () => {
    expect(numberChoices(255)).toHaveLength(256)
    expect(numberChoices(255)[0]).toBe('0')
    expect(numberChoices(255)[255]).toBe('255')
    expect(numberChoices(32)).toHaveLength(33)
    expect(numberChoices(32)[32]).toBe('32')
  })
})

describe('parts', () => {
  it('builds a CIDR and clears host bits', () => {
    expect(cidrFromParts({ ...emptyParts, a: '10', b: '1', c: '2', d: '3', prefix: '24' })).toBe(
      '10.1.2.0/24',
    )
    expect(cidrFromParts(emptyParts)).toBeNull()
    expect(partsFromCidr('10.1.2.3/24')).toEqual({ a: '10', b: '1', c: '2', d: '0', prefix: '24' })
    expect(partsFromCidr('2001:db8::/32')).toBeNull()
  })
})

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
