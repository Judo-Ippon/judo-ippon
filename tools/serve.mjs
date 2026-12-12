// 이 PC에서 앱을 미리 보는 작은 서버: node tools/serve.mjs
import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { exec } from 'node:child_process';
const URL_ = 'http://localhost:5190';
const open = () => { if (process.argv.includes('--open')) exec(`start "" ${URL_}`); };
const root = path.join(import.meta.dirname, '..', 'public');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
http.createServer(async (req, res) => {
  try {
    const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path.join(root, name === '/' ? 'index.html' : name);
    if (!file.startsWith(root + path.sep)) throw new Error('outside');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).on('error', (e) => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.log('이미 켜져 있습니다.', URL_);
  open();
}).listen(5190, '127.0.0.1', () => { console.log(URL_); open(); syncList(); });

// 새 영상은 GitHub이 6시간마다 찾는다(.github/workflows/site.yml).
// 이 PC는 그 목록을 받아 오기만 해서 API 무료 한도를 이중으로 쓰지 않는다.
const SITE_LIST = 'https://judo-ippon.github.io/judo-ippon/videos.json';
async function syncList() {
  const file = path.join(root, 'videos.json');
  try {
    const res = await fetch(SITE_LIST, { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status);
    const text = await res.text();
    const latest = JSON.parse(text);
    const mine = JSON.parse(await readFile(file, 'utf8').catch(() => '{}'));
    if (!latest.videos?.length || !(Date.parse(latest.checkedAt) > (Date.parse(mine.checkedAt) || 0))) return;
    await writeFile(file, text);
    console.log(`영상 목록을 새로 받았습니다. 전체 ${latest.videos.length}개`);
  } catch (e) { console.warn('영상 목록을 받지 못해 저장된 목록을 씁니다:', e.message); }
}
setInterval(syncList, 60 * 60 * 1000).unref();
