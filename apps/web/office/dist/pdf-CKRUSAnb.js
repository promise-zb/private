import e from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
//#region src/pdf/index.ts
async function t(t) {
	let r = await import("pdfjs-dist/legacy/build/pdf.mjs");
	r.GlobalWorkerOptions.workerSrc = e;
	let i = await r.getDocument({
		data: new Uint8Array(t.slice(0)),
		verbosity: 0
	}).promise, a = document.createElement("div");
	a.className = "oe-pdf";
	let o = Promise.resolve(), s = new IntersectionObserver((e) => {
		for (let t of e) {
			if (!t.isIntersecting) continue;
			let e = t.target, r = Number(e.dataset.page);
			!r || e.dataset.rendered || (e.dataset.rendered = "1", s.unobserve(e), o = o.then(async () => {
				try {
					e.replaceChildren(await n(i, r)), e.style.minHeight = "";
				} catch (t) {
					e.textContent = t instanceof Error ? t.message : "预览失败";
				}
			}));
		}
	});
	for (let e = 1; e <= i.numPages; e++) {
		let t = document.createElement("div");
		t.className = "oe-pdf-slot", t.dataset.page = String(e), a.append(t), s.observe(t);
	}
	return a;
}
async function n(e, t) {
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
export { t as paintPdf };
