import './viewer/index.css';
import { paintExcel } from './excel/paint.ts';
import { readExcel } from './excel/read.ts';
import { paintPpt } from './ppt/paint.ts';
import { readPpt } from './ppt/read.ts';
import { paintWord } from './word/paint.ts';
import { readWord } from './word/read.ts';
import { openZip, zipHas } from './zip.ts';

export type OfficeKind = 'docx' | 'xlsx' | 'pptx' | 'pdf';

export function kindOf(name: string, data?: ArrayBuffer): OfficeKind | null {
  const lower = name.toLowerCase();
  if (lower.endsWith('.docx')) return 'docx';
  if (lower.endsWith('.xlsx')) return 'xlsx';
  if (lower.endsWith('.pptx')) return 'pptx';
  if (lower.endsWith('.pdf')) return 'pdf';
  if (!data) return null;
  const head = new Uint8Array(data.slice(0, 5));
  if (head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46) return 'pdf';
  try {
    const zip = openZip(data);
    if (zipHas(zip, 'word/document.xml')) return 'docx';
    if (zipHas(zip, 'xl/workbook.xml')) return 'xlsx';
    if (zipHas(zip, 'ppt/presentation.xml')) return 'pptx';
  } catch {
    return null;
  }
  return null;
}

export async function mountPreview(host: HTMLElement, data: ArrayBuffer, filename: string): Promise<void> {
  host.replaceChildren();
  const root = document.createElement('div');
  root.className = 'oe';
  const bar = document.createElement('div');
  bar.className = 'oe-bar';
  const name = document.createElement('span');
  name.className = 'oe-name';
  name.textContent = filename;
  const zoomLabel = document.createElement('span');
  let zoom = 1;
  const stage = document.createElement('div');
  stage.className = 'oe-stage';
  const zoomBy = (delta: number) => {
    zoom = Math.min(2, Math.max(0.5, Math.round((zoom + delta) * 10) / 10));
    stage.style.zoom = String(zoom);
    zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
  };
  bar.append(
    name,
    button('缩小', () => zoomBy(-0.1)),
    zoomLabel,
    button('放大', () => zoomBy(0.1)),
  );
  zoomBy(0);
  root.append(bar, stage);
  host.append(root);
  try {
    const kind = kindOf(filename, data);
    if (!kind) throw new Error('只支持 docx、xlsx、pptx、pdf');
    if (kind === 'docx') stage.append(paintWord(readWord(openZip(data))));
    else if (kind === 'xlsx') stage.append(paintExcel(readExcel(openZip(data))));
    else if (kind === 'pptx') stage.append(paintPpt(readPpt(openZip(data))));
    else {
      const { paintPdf } = await import('./pdf/index.ts');
      stage.append(await paintPdf(data));
    }
  } catch (error) {
    const message = document.createElement('p');
    message.className = 'oe-error';
    message.textContent = error instanceof Error ? error.message : '预览失败';
    stage.replaceChildren(message);
  }
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = label;
  el.addEventListener('click', onClick);
  return el;
}
