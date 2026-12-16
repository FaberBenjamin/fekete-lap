// Dumps text items with positions from a PDF, for figuring out card layout.
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import fs from 'node:fs';
const [file, maxPages = '2'] = process.argv.slice(2);
const doc = await getDocument({ data: new Uint8Array(fs.readFileSync(file)) }).promise;
console.log('pages', doc.numPages);
for (let p = 1; p <= Math.min(doc.numPages, +maxPages); p++) {
  const page = await doc.getPage(p);
  const vp = page.getViewport({ scale: 1 });
  console.log(`--- page ${p} ${vp.width}x${vp.height}`);
  const tc = await page.getTextContent();
  for (const it of tc.items) if (it.str.trim()) console.log(Math.round(it.transform[4]), Math.round(it.transform[5]), JSON.stringify(it.str));
}
