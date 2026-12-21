//#region src/pdf/index.ts
async function e(e) {
	let n = await import("pdfjs-dist/legacy/build/pdf.mjs"), r = await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url");
	n.GlobalWorkerOptions.workerSrc = r.default;
	let i = await n.getDocument({
		data: new Uint8Array(e.slice(0)),
		verbosity: 0
	}).promise, a = document.createElement("div");
	a.className = "oe-pdf";
	for (let e = 1; e <= i.numPages; e++) a.append(await t(i, e));
	return a;
}
async function t(e, t) {
	let n = await e.getPage(t), r = n.getViewport({ scale: 1.25 }), i = document.createElement("canvas"), a = Math.min(window.devicePixelRatio || 1, 2);
	i.width = Math.floor(r.width * a), i.height = Math.floor(r.height * a), i.style.width = `${Math.floor(r.width)}px`, i.style.height = `${Math.floor(r.height)}px`, i.className = "oe-pdf-page";
	let o = i.getContext("2d");
	if (!o) throw Error("无法创建画布");
	return o.setTransform(a, 0, 0, a, 0, 0), await n.render({
		canvasContext: o,
		viewport: r,
		canvas: i
	}).promise, i;
}
//#endregion
export { e as paintPdf };
