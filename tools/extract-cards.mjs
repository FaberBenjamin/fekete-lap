// Extracts cards from the Hungarian card PDFs (4x4 grid per page) into cards/*.json.
// Usage: node tools/extract-cards.mjs <fekete.pdf> <feher.pdf>
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import fs from 'node:fs';

const COLS = [43, 177, 311, 446];

async function extract(file) {
  const doc = await getDocument({ data: new Uint8Array(fs.readFileSync(file)) }).promise;
  const cards = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const items = (await page.getTextContent()).items.filter((it) => it.str.trim());
    const cells = new Map();
    for (const it of items) {
      const x = it.transform[4], y = it.transform[5];
      const col = COLS.reduce((b, c, i) => (Math.abs(c - x) < Math.abs(COLS[b] - x) ? i : b), 0);
      const row = Math.floor((800 - y) / 181); // 4 rows of ~181pt from the top
      const key = row * 4 + col;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push({ y, str: it.str });
    }
    for (const key of [...cells.keys()].sort((a, b) => a - b)) {
      const lines = cells.get(key).sort((a, b) => b.y - a.y).map((l) => l.str.trim());
      let text = '';
      for (const l of lines) text = text.endsWith('-') ? text.slice(0, -1) + l : (text ? text + ' ' : '') + l;
      text = text.split(String.fromCharCode(92)).join('').replace(/\s+/g, ' ').trim();
      cards.push(text);
    }
  }
  return cards;
}

const [blackPdf, whitePdf] = process.argv.slice(2);

// "BLANK ra/re" in the PDF means a suffix attached to the blank: render it as "_____-ra/re".
const black = (await extract(blackPdf)).map((raw) => {
  const pick = Math.max(1, (raw.match(/BLANK/g) || []).length);
  const text = raw
    .replace(/BLANK\s+(t|et|ra\/re|ról\/ről|ból\/ből|ből\/ból|ben|kel)(?=[\s.,!?:]|$)/g, '_____-$1')
    .replace(/BLANK/g, '_____');
  return { text, pick };
});

// Reattach split suffixes ("110% ot" -> "110%-ot", "AK 47 es" -> "AK-47-es") and drop duplicates.
const white = [...new Set((await extract(whitePdf)).map((t) => t
  .replace(/AK 47/g, 'AK-47')
  .replace(/([0-9]%?|DNS) (ot|es|ű)(?=[\s.,!?]|$)/g, '$1-$2')))];

fs.mkdirSync('cards', { recursive: true });
fs.writeFileSync('cards/pdf-black.json', JSON.stringify(black, null, 2));
fs.writeFileSync('cards/pdf-white.json', JSON.stringify(white, null, 2));
console.log('black', black.length, 'pick2+', black.filter((b) => b.pick > 1).length, 'white', white.length);
