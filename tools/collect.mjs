// 새 -90kg 영상을 찾아 public/videos.json에 더한다.
//   node tools/collect.mjs              평소 수집(GitHub이 6시간마다 실행)
//   node tools/collect.mjs --techniques  기술명 검색을 한 번에 모두 실행(하루 검색 한도 100회 중 71회를 쓴다)
//   node tools/collect.mjs --english     영어 기술명 검색만 모두 실행(34회)
//   node tools/collect.mjs --all-uploads 채널들의 예전 영상까지 훑는다(검색 한도를 쓰지 않는다). 다른 옵션과 함께 쓸 수 있다
// 1) 유도 채널의 공개 피드(채널별 최근 15개)는 API 키 없이 읽는다.
// 2) youtube-key.txt 파일(또는 환경 변수 YOUTUBE_API_KEY)에 키가 있으면 유튜브 전체 검색도 한다.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { classify, classifyLesson, classifySearchLesson, LESSON_CHANNELS, TECHNIQUE_SEARCHES, ENGLISH_SEARCHES, techniqueNames, techniquesIn, eventIn } from './rules.mjs';

const FILE = path.join(import.meta.dirname, '..', 'public', 'videos.json');
const KEY_FILE = path.join(import.meta.dirname, '..', 'youtube-key.txt'); // public 밖이라 웹에 공개되지 않는다
const CHANNELS = {
  'International Judo Federation': 'UCeYa3QaP2n7I8SpGSqD-kUQ',
  'Beauty Judo': 'UCspTz8cFs1xRy8pLAtpRNww',
  'Judo Royal': 'UC_q8vcN87W80wiJOxsw79cA',
  'Ippon & Beyond': 'UCjKd2k2vZnYzRdeRJjecknA',
  'Judo Highlights': 'UCp8CjNQGroW5l3jxQYPIj9w',
  '柔道 練習、試合の動画': 'UCOxbSUT0YVhpWHJjtNGhzeA',
  'Judo Cloud': 'UC_6R5v_HeQa_Kc12pLb8NwA',
  'Judo ki vines': 'UCyKbzW-BIrUqRZLF8F32CwA',
  'JudoFanatics': 'UCPu7I6loSKoRu0Bt3pyiMOQ',
  'Palantir JUDO Japan Channel': 'UC-na2pm38OmeLr36E6JNTjA',
};
// 기술 분석·강의만 올리는 채널은 제목과 상관없이 기술 설명으로 넣는다.
const TECH_CHANNELS = ['JudoFanatics', 'Palantir JUDO Japan Channel'];
const SEARCHES = [
  'judo 90kg final', 'judo 90kg technique', '유도 90kg급 경기', '유도 90kg 기술', '柔道 90kg級', '柔道 90kg級 技術 解説',
  'Lasha Bekauri judo', '村尾三四郎 柔道', 'Ilias Iliadis judo technique', '곽동한 유도', '김종훈 유도',
];

const decode = (s) => s
  .replace(/&#(x?)([\da-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

async function fromFeed(name, id) {
  const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`);
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  return [...(await res.text()).matchAll(/<entry>[\s\S]*?<\/entry>/g)].map(([e]) => ({
    id: e.match(/<yt:videoId>([\w-]{11})</)[1],
    title: decode(e.match(/<title>([\s\S]*?)<\/title>/)[1]),
    channel: name,
    published: e.match(/<published>(\d{4}-\d\d-\d\d)/)[1],
  }));
}

// 채널의 올린 영상 목록(최근 것부터 최대 2,000개)
async function fromUploads(name, id, key) {
  const list = [];
  let pageToken = '';
  for (let page = 0; page < 40; page++) {
    const url = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
    url.search = new URLSearchParams({ part: 'snippet,contentDetails', playlistId: `UU${id.slice(2)}`, maxResults: '50', pageToken });
    const res = await fetch(url, { headers: { 'X-Goog-Api-Key': key } });
    if (!res.ok) throw new Error(`${name} 예전 영상: ${res.status}`);
    const body = await res.json();
    for (const i of body.items) if (i.contentDetails.videoPublishedAt) list.push({ id: i.contentDetails.videoId, title: i.snippet.title, channel: name, published: i.contentDetails.videoPublishedAt.slice(0, 10) });
    pageToken = body.nextPageToken;
    if (!pageToken) break;
  }
  return list;
}

async function fromSearch(q, key, order = 'relevance') {
  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.search = new URLSearchParams({ part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '50', q, order });
  const res = await fetch(url, { headers: { 'X-Goog-Api-Key': key } });
  if (!res.ok) {
    const reason = (await res.json().catch(() => null))?.error?.details?.find((d) => d.reason)?.reason ?? '';
    const hint = { API_KEY_INVALID: '키가 올바르지 않습니다', SERVICE_DISABLED: 'YouTube Data API v3를 사용 설정해야 합니다', API_KEY_SERVICE_BLOCKED: '키의 API 제한에 YouTube Data API v3가 없습니다' }[reason];
    throw new Error(`검색 "${q}": ${res.status} ${hint ?? reason}`);
  }
  return (await res.json()).items
    .map((i) => ({
      id: i.id.videoId, title: decode(i.snippet.title), channel: i.snippet.channelTitle,
      published: i.snippet.publishedAt.slice(0, 10), about: i.snippet.description,
    }))
    .filter((v) => /judo|柔道|유도/i.test(`${v.title} ${v.channel} ${v.about}`) && !/bjj|jiu|柔術|grappl|\bmma\b/i.test(v.channel));
}

// true: 재생 가능, false: 삭제·비공개·외부 재생 금지, null: 확인 못 함
async function playable(id) {
  try {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${id}`);
    if (res.ok) return true;
    return [400, 401, 403, 404].includes(res.status) ? false : null;
  } catch { return null; }
}

// 올린 날짜, 길이, 한국에서 앱 안 재생이 되는지를 한 번에 50개씩 확인한다(검색 한도와 별개).
async function details(ids, key) {
  const found = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    const url = new URL('https://www.googleapis.com/youtube/v3/videos');
    url.search = new URLSearchParams({ part: 'snippet,contentDetails,status', id: ids.slice(i, i + 50).join() });
    const res = await fetch(url, { headers: { 'X-Goog-Api-Key': key } });
    if (!res.ok) throw new Error(`영상 정보: ${res.status}`);
    for (const v of (await res.json()).items) {
      const [, d = 0, h = 0, m = 0, s = 0] = v.contentDetails.duration?.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/) ?? [];
      const region = v.contentDetails.regionRestriction;
      found.set(v.id, {
        published: v.snippet.publishedAt.slice(0, 10),
        sec: d * 86400 + h * 3600 + m * 60 + Number(s),
        ok: v.status.embeddable && !region?.blocked?.includes('KR') && (!region?.allowed || region.allowed.includes('KR')),
      });
    }
  }
  return found;
}

const data = JSON.parse(await readFile(FILE, 'utf8'));
const jobs = Object.entries(CHANNELS).map(([name, id]) => fromFeed(name, id));
for (const [name, id] of Object.entries(LESSON_CHANNELS)) jobs.push(fromFeed(name, id).then((list) => list.map((v) => ({ ...v, lesson: true }))));
const key = process.env.YOUTUBE_API_KEY || (await readFile(KEY_FILE, 'utf8').catch(() => '')).replace(/^\uFEFF/, '').trim();
// 무료 한도가 하루 검색 100회라서, 기술명 검색은 한 번에 6개씩 돌아가며 한다(하루 4번 × 17회 = 68회).
const PER_RUN = 6;
const english = process.argv.includes('--english');
const allTechniques = english || process.argv.includes('--techniques');
const turn = data.nextTechnique ?? 0;
// 관련도순은 매번 같은 인기 영상만 돌려주므로, 기술명 검색은 한 바퀴(약 3일)마다 관련도순과 최신순을 바꾼다
const lap = data.techniqueLap ?? 0;
const techniqueOrder = !allTechniques && lap % 2 ? 'date' : 'relevance';
const techniqueSearches = english ? ENGLISH_SEARCHES : allTechniques ? TECHNIQUE_SEARCHES
  : Array.from({ length: PER_RUN }, (_, i) => TECHNIQUE_SEARCHES[(turn + i) % TECHNIQUE_SEARCHES.length]);
let searched = 0;
if (key) {
  if (process.argv.includes('--all-uploads')) {
    for (const [name, id] of Object.entries(CHANNELS)) jobs.push(fromUploads(name, id, key));
    for (const [name, id] of Object.entries(LESSON_CHANNELS)) jobs.push(fromUploads(name, id, key).then((list) => list.map((v) => ({ ...v, lesson: true }))));
  }
  if (!allTechniques) {
    // 고정 검색은 새로 올라온 영상을 잡으려고 최신순으로 한다
    jobs.push(...SEARCHES.map((q) => fromSearch(q, key, 'date')));
  }
  jobs.push(...techniqueSearches.map((q) => fromSearch(q, key, techniqueOrder).then((list) => {
    searched += 1;
    return list.map((v) => ({ ...v, searched: true }));
  })));
}
const results = await Promise.allSettled(jobs);
// 하루 검색 한도에 걸려 못 한 검색은 다음 차례에 다시 한다
if (!allTechniques && searched === PER_RUN) {
  data.nextTechnique = (turn + PER_RUN) % TECHNIQUE_SEARCHES.length;
  if (data.nextTechnique < turn) data.techniqueLap = lap + 1;
}
for (const r of results) if (r.status === 'rejected') console.warn('건너뜀 -', r.reason.message);
if (results.every((r) => r.status === 'rejected')) {
  console.error('아무 곳에서도 읽지 못해 목록을 그대로 둡니다.');
  process.exit(1);
}

// 이미 있는 영상 점검. 한꺼번에 많이 막히면 일시적인 문제로 보고 지우지 않는다.
const checks = [];
// 키가 있으면 아래 details에서 한꺼번에 확인하므로 하나씩 열어 보지 않는다.
if (!key) for (const v of data.videos) checks.push(await playable(v.id));
const gone = data.videos.filter((_, i) => checks[i] === false);
if (gone.length > data.videos.length * 0.3) console.warn(`재생 확인 실패가 ${gone.length}개나 되어 이번에는 지우지 않습니다.`);
else {
  for (const v of gone) console.log('뺌 -', v.title);
  data.videos = data.videos.filter((v) => !gone.includes(v));
}

const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
const known = new Set([...data.videos.map((v) => v.id), ...(data.excluded ?? [])]);
const added = [];
// 같은 채널이 같은 제목으로 다시 올린 강의는 하나만 둔다
const sameTitle = (v) => `${v.channel}|${v.title.trim()}`;
const titles = new Set(data.videos.map(sameTitle));
for (const v of results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))) {
  if (known.has(v.id)) continue;
  const t = v.title.normalize('NFKC');
  const kind = classify(t, v.published) ?? (v.lesson ? classifyLesson(t) : v.searched ? classifySearchLesson(t) : null);
  if (!kind || (kind.common && titles.has(sameTitle(v)))) continue;
  titles.add(sameTitle(v));
  known.add(v.id);
  if (!key && !(await playable(v.id))) continue;
  added.push({ id: v.id, ...(kind.common && { common: true }), type: TECH_CHANNELS.includes(v.channel) ? 'tech' : kind.type, title: v.title, channel: v.channel, athletes: kind.athletes, tech: techniquesIn(t), event: eventIn(t), published: v.published, added: today });
  console.log('추가 -', v.title);
}
data.videos = [...added, ...data.videos];
if (key) {
  try {
    const info = await details(data.videos.map((v) => v.id), key);
    let blocked = data.videos.filter((v) => !info.get(v.id)?.ok);
    if (blocked.length > data.videos.length * 0.3) {
      console.warn(`재생 확인 실패가 ${blocked.length}개나 되어 이번에는 지우지 않습니다.`);
      blocked = [];
    }
    for (const v of blocked) console.log('삭제되었거나 한국에서 재생 불가라 뺌 -', v.title);
    data.videos = data.videos.filter((v) => !blocked.includes(v));
    // 새로 찾았는데 재생이 안 되는 영상은 다음에 다시 찾아오지 않게 적어 둔다
    const blockedNew = blocked.filter((v) => added.includes(v)).map((v) => v.id);
    data.excluded = [...(data.excluded ?? []), ...blockedNew];
    // 30초가 안 되는 강의는 빼고, 다음에 다시 찾아오지 않게 적어 둔다
    const tooShort = data.videos.filter((v) => v.common && info.get(v.id)?.sec < 30);
    data.excluded = [...(data.excluded ?? []), ...tooShort.map((v) => v.id)];
    data.videos = data.videos.filter((v) => !tooShort.includes(v));
    for (const v of data.videos) {
      const i = info.get(v.id);
      if (i) Object.assign(v, { published: i.published, sec: i.sec });
    }
  } catch (e) { console.warn('건너뜀 -', e.message); }
}
data.videos.sort((a, b) => (b.published ?? '').localeCompare(a.published ?? ''));
// 기술 이름 규칙을 고치면 이미 있는 영상에도 적용한다. 직접 제목을 붙인 영상은 손으로 단 이름도 남긴다.
for (const v of data.videos) v.tech = [...new Set([...(v.ko ? v.tech : []), ...techniquesIn(`${v.ko ?? ''} ${v.title}`.normalize('NFKC'))])];
data.techniques = techniqueNames;
data.updated = today;
data.checkedAt = new Date().toISOString();
await writeFile(FILE, JSON.stringify(data, null, 1) + '\n');
console.log(`새 영상 ${added.filter((v) => data.videos.includes(v)).length}개, 전체 ${data.videos.length}개${key ? '' : ' (API 키 없이 채널 피드만 확인)'}`);
