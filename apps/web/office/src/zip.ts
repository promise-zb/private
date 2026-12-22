import { strFromU8, unzipSync } from 'fflate';

export type Zip = Map<string, Uint8Array>;

export function openZip(data: ArrayBuffer): Zip {
  const files = unzipSync(new Uint8Array(data));
  const zip: Zip = new Map();
  for (const [name, bytes] of Object.entries(files)) {
    zip.set(name.replaceAll('\\', '/').replace(/^\//, ''), bytes);
  }
  return zip;
}

export function zipText(zip: Zip, path: string): string {
  const bytes = zip.get(path);
  return bytes ? strFromU8(bytes) : '';
}

export function zipHas(zip: Zip, path: string): boolean {
  return zip.has(path);
}
