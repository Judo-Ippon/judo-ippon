// 앱 아이콘을 그린다: 흰 도복 깃과 검은 띠
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const INK = hex('#11151c'), GI = hex('#f3f0e8'), SEAM = hex('#c9c4b6'), MAT = hex('#f4c531'), BLUE = hex('#3c78dc');
function color(x, y) { // 0~1 좌표
  if (y > .64 && y < .80) return x > .60 && x < .70 ? MAT : INK;         // 띠와 노란 표시
  const right = x - (.5 + (.56 - y) * .62), left = (.5 - (.56 - y) * .62) - x; // 깃의 바깥쪽이면 양수
  if (y < .56 && right < -.0 && left < -.0) return BLUE;                  // 깃 안쪽
  const d = y < .56 ? Math.max(right, left) : (x - .5) + (y - .56) * .62;
  if (y < .56 ? d < .11 && d > .085 : Math.abs(d) < .0125) return SEAM;   // 깃 바느질 선
  return GI;
}
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};
for (const n of [192, 512]) {
  const raw = Buffer.alloc(n * (n * 3 + 1)), S = 4;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const sum = [0, 0, 0];
    for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) color((x + (i + .5) / S) / n, (y + (j + .5) / S) / n).forEach((c, k) => { sum[k] += c; });
    sum.forEach((c, k) => { raw[y * (n * 3 + 1) + 1 + x * 3 + k] = c / (S * S); });
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(n); head.writeUInt32BE(n, 4); head.set([8, 2], 8);
  writeFileSync(path.join(import.meta.dirname, '..', 'public', `icon-${n}.png`), Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
