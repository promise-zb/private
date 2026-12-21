import type { PDFDocumentProxy } from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

export async function paintPdf(data: ArrayBuffer): Promise<HTMLElement> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;
  const task = pdfjs.getDocument({ data: new Uint8Array(data.slice(0)), verbosity: 0 });
  const pdf = await task.promise;
  const root = document.createElement('div');
  root.className = 'oe-pdf';
  let chain = Promise.resolve();
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const slot = entry.target as HTMLElement;
      const pageNumber = Number(slot.dataset.page);
      if (!pageNumber || slot.dataset.rendered) continue;
      slot.dataset.rendered = '1';
      observer.unobserve(slot);
      chain = chain.then(async () => {
        try {
          slot.replaceChildren(await paintPage(pdf, pageNumber));
          slot.style.minHeight = '';
        } catch (error) {
          slot.textContent = error instanceof Error ? error.message : '预览失败';
        }
      });
    }
  });
  for (let page = 1; page <= pdf.numPages; page++) {
    const slot = document.createElement('div');
    slot.className = 'oe-pdf-slot';
    slot.dataset.page = String(page);
    root.append(slot);
    observer.observe(slot);
  }
  return root;
}

async function paintPage(pdf: PDFDocumentProxy, pageNumber: number): Promise<HTMLElement> {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 1.25 });
  const canvas = document.createElement('canvas');
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(viewport.width * ratio);
  canvas.height = Math.floor(viewport.height * ratio);
  canvas.style.width = `${Math.floor(viewport.width)}px`;
  canvas.style.height = `${Math.floor(viewport.height)}px`;
  canvas.className = 'oe-pdf-page';
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建画布');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  return canvas;
}
