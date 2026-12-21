import { describe, expect, it } from 'vitest';
import { compareCovers, coverStatus, readCidr } from './cover';

describe('readCidr', () => {
  it('accepts a prefix and clears host bits', () => {
    expect(readCidr(' 10.1.2.3/24 ')).toBe('10.1.2.0/24');
    expect(readCidr('2001:db8::1/64')).toBe('2001:db8::/64');
  });

  it('rejects a bare address, a bad prefix, and padded octets', () => {
    expect(readCidr('10.0.0.1')).toBeNull();
    expect(readCidr('10.0.0.0/33')).toBeNull();
    expect(readCidr('010.0.0.0/8')).toBeNull();
    expect(readCidr('网段')).toBeNull();
  });
});

describe('compareCovers', () => {
  it('tells whether the base covers each later network', () => {
    expect(compareCovers('10.0.0.0/8', ['10.1.0.0/16', '192.168.0.0/16', '10.0.0.0/7', '10.1.2.3/8'])).toEqual([
      { cidr: '10.1.0.0/16', status: coverStatus.covers },
      { cidr: '192.168.0.0/16', status: coverStatus.apart },
      { cidr: '10.0.0.0/7', status: coverStatus.covered },
      { cidr: '10.0.0.0/8', status: coverStatus.same },
    ]);
  });

  it('skips an empty base and repeated networks', () => {
    expect(compareCovers('', ['10.0.0.0/8'])).toEqual([]);
    expect(compareCovers('10.0.0.0/8', ['10.0.0.0/16', '10.0.0.1/16', '不是'])).toEqual([
      { cidr: '10.0.0.0/16', status: coverStatus.covers },
    ]);
  });
});
