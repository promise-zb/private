import { readCidr } from './cover'

export interface CidrParts {
  a: string
  b: string
  c: string
  d: string
  prefix: string
}

export const emptyParts: CidrParts = { a: '', b: '', c: '', d: '', prefix: '' }

const octetKeys = ['a', 'b', 'c', 'd'] as const

export function octetText(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 3)
  if (digits === '') return ''
  return String(Math.min(255, Number(digits)))
}

export function prefixText(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 2)
  if (digits === '') return ''
  return String(Math.min(32, Number(digits)))
}

export function cidrFromParts(parts: CidrParts): string | null {
  if ([parts.a, parts.b, parts.c, parts.d, parts.prefix].some((item) => item === '')) return null
  return readCidr(`${parts.a}.${parts.b}.${parts.c}.${parts.d}/${parts.prefix}`)
}

export function partsFromCidr(value: string): CidrParts | null {
  const cidr = readCidr(value)
  if (!cidr) return null
  const [ip, prefix] = cidr.split('/')
  const octets = ip.split('.')
  if (octets.length !== 4 || prefix === undefined) return null
  return { a: octets[0], b: octets[1], c: octets[2], d: octets[3], prefix }
}

export function partKey(index: number): keyof CidrParts {
  return index < 4 ? octetKeys[index] : 'prefix'
}

export function numberChoices(max: number): string[] {
  return Array.from({ length: max + 1 }, (_, index) => String(index))
}
