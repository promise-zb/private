import { describe, expect, it } from 'vitest';
import { netSide, netSideOf } from './net';

describe('netSideOf', () => {
  it('marks a network that sits inside a private range', () => {
    expect(netSideOf('10.1.2.3/24')).toBe(netSide.internal);
    expect(netSideOf('172.16.5.1/24')).toBe(netSide.internal);
    expect(netSideOf('192.168.1.0/24')).toBe(netSide.internal);
    expect(netSideOf('fd12::1/64')).toBe(netSide.internal);
  });

  it('marks a public network and a range that crosses the boundary', () => {
    expect(netSideOf('8.8.8.8/24')).toBe(netSide.external);
    expect(netSideOf('172.15.0.0/16')).toBe(netSide.external);
    expect(netSideOf('172.32.0.0/16')).toBe(netSide.external);
    expect(netSideOf('11.0.0.0/8')).toBe(netSide.external);
    expect(netSideOf('2001:db8::1/48')).toBe(netSide.external);
    expect(netSideOf('10.0.0.0/7')).toBe(netSide.mixed);
    expect(netSideOf('172.0.0.0/8')).toBe(netSide.mixed);
    expect(netSideOf('0.0.0.0/0')).toBe(netSide.mixed);
  });

  it('rejects a value that is not a cidr', () => {
    expect(netSideOf('10.0.0.1')).toBeNull();
    expect(netSideOf('网段')).toBeNull();
  });
});
