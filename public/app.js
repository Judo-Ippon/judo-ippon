const $ = (id) => document.getElementById(id);
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 저장 공간이 막힌 브라우저 */ }
  },
};

const TABS = { home: '오늘', match: '시합', tech: '기술', fav: '즐겨찾기' };
const state = { tab: 'home', today: store.get('today', ''), page: 0, wholeMat: false, athlete: '', tech: '', scope: 'all', allTechs: false, q: '', autoNext: store.get('autoNext', true), rate: 1 };
const favs = new Set(store.get('favs', []));
const progress = store.get('progress', {}); // { 영상ID: { t: 본 위치, d: 길이, at: 본 시각 } }
const notes = store.get('notes', {});       // { 영상ID: 메모 }
const clips = store.get('clips', {});       // { 영상ID: [{ a, b, name }] }
let videos = [];
let techniques = {}; // { 업어치기: { ja: '背負投', also: '다른 표기와 발음' } }
let queue = [];
let current = null;
let listScroll = 0;

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};
const HANGUL = /[가-힣]/;
// 제목에서 해시태그와 그림 문자를 걷어 낸다(검색은 원래 제목으로 한다)
const tidy = (title) => title.replace(/🆚/gu, ' vs ').replace(/[#＃][^\s#＃]+/g, ' ')
  .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]/gu, ' ').replace(/\s+/g, ' ').trim() || title;
const nameOf = (v) => v.ko || (v.tidy ??= tidy(v.title));
const langOf = (text) => (HANGUL.test(text) ? 'ko' : /[぀-ヿ一-鿿]/.test(text) ? 'ja' : 'en');
const titleNode = (v) => {
  const node = el('span', 'name', nameOf(v));
  node.lang = langOf(nameOf(v));
  return node;
};
const subOf = (v) => [v.athletes.join(', '), v.event, v.channel].filter(Boolean).join(' · ');
// 기술 이름을 한국어와 일본어로 함께 적는다
const techNode = (ko, cls) => {
  const node = el('span', cls, ko);
  if (techniques[ko]) {
    const ja = el('span', 'ja', techniques[ko].ja);
    ja.lang = 'ja';
    node.append(' ', ja);
  }
  return node;
};
const techLine = (v, max) => {
  const line = el('span', 'techline');
  for (const t of v.tech.slice(0, max)) line.append(techNode(t, 'techname'));
  return line;
};
const isSeen = (id) => Boolean(progress[id]?.done);
const within = (date, days) => Date.now() - Date.parse(date) < days * 864e5;
const isFresh = (v) => v.added && within(v.added, 7) && within(v.published, 14) && !progress[v.id];

/* ---------- 목록 ---------- */
const inScope = (v, scope) => scope === 'all' || (scope === 'common') === Boolean(v.common);
const inTab = (v, tab) => (tab === 'fav' ? favs.has(v.id) : v.type === tab);
const inView = (v) => inTab(v, state.tab) && (state.tab !== 'tech' || inScope(v, state.scope));

function filtered() {
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  return videos.filter((v) => {
    if (!inView(v)) return false;
    if (state.athlete && !v.athletes.includes(state.athlete)) return false;
    if (state.tech && !v.tech.includes(state.tech)) return false;
    const hay = [v.ko, v.title, v.channel, v.event, notes[v.id], ...v.athletes,
      ...v.tech.flatMap((t) => [t, techniques[t]?.ja, techniques[t]?.also])].join(' ').toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

function thumb(v, withKind) {
  const box = el('span', 'thumb');
  const img = el('img');
  img.src = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`;
  img.alt = '';
  img.loading = 'lazy';
  box.append(img);
  if (withKind) box.append(el('span', `kind ${v.type}`, v.type === 'tech' ? '기술' : '시합'));
  if (v.sec) box.append(el('span', 'time', clock(v.sec)));
  if (v.common && !withKind) box.append(el('span', 'kind', '공통 기술'));
  if (isFresh(v)) box.append(el('span', 'fresh', '새 영상'));
  if (progress[v.id]) {
    const bar = el('span', 'bar');
    const fill = el('i');
    fill.style.width = isSeen(v.id) ? '100%' : `${Math.min(100, (progress[v.id].t / progress[v.id].d) * 100)}%`;
    bar.append(fill);
    box.append(bar);
  }
  return box;
}

function paintFav(button, id) {
  const on = favs.has(id);
  button.textContent = on ? '★' : '☆';
  button.setAttribute('aria-pressed', on);
  button.setAttribute('aria-label', '즐겨찾기');
}
function toggleFav(id) {
  favs.has(id) ? favs.delete(id) : favs.add(id);
  store.set('favs', [...favs]);
}

function renderTabs() {
  for (const b of $('tabs').children) {
    const { tab } = b.dataset;
    b.setAttribute('aria-pressed', !current && tab === state.tab);
    b.textContent = TABS[tab];
    if (tab !== 'home') b.append(el('small', '', videos.filter((v) => inTab(v, tab)).length));
  }
}
// 첫 화면이든 목록이든 지금 고른 화면을 그린다
function renderBrowse() {
  const home = state.tab === 'home';
  renderTabs();
  renderResume();
  $('home').hidden = !home;
  $('listing').hidden = home;
  if (home) { $('empty').hidden = true; renderHome(); } else { fillFilters(); renderList(); }
}
// 영상이 수천 개라 한 번에 다 그리지 않고, 아래로 내려가면 이어서 그린다.
const CARDS = 48;
let cards = { key: '', shown: CARDS };
function renderList() {
  const list = filtered();
  const key = JSON.stringify([state.tab, state.scope, state.athlete, state.tech, state.q]);
  if (key !== cards.key) cards = { key, shown: CARDS };
  renderTabs();
  $('grid').replaceChildren(...list.slice(0, cards.shown).map(card));
  $('gridEnd').hidden = cards.shown >= list.length;
  $('playAll').disabled = !list.length;
  $('empty').hidden = list.length > 0;
  $('empty').textContent = state.tab === 'fav' && !favs.size
    ? '아직 즐겨찾기가 없습니다. 영상 옆의 ☆을 누르면 여기에 모입니다.'
    : '조건에 맞는 영상이 없습니다. 검색어나 선수를 바꿔 보세요.';
}
function showMore() {
  const list = filtered();
  $('grid').append(...list.slice(cards.shown, cards.shown + CARDS).map(card));
  cards.shown += CARDS;
  $('gridEnd').hidden = cards.shown >= list.length;
}
$('gridEnd').onclick = showMore;
new IntersectionObserver((entries, watcher) => {
  if (!entries[0].isIntersecting) return;
  showMore();
  // 큰 화면에서 아직 자리가 남아 있으면 이어서 그리도록 다시 지켜본다
  watcher.unobserve($('gridEnd'));
  watcher.observe($('gridEnd'));
}, { rootMargin: '1200px' }).observe($('gridEnd'));
function card(v) {
  const li = el('li', isSeen(v.id) ? 'card done' : 'card');
  const a = el('a');
  a.href = `#/v/${v.id}`;
  const text = el('span', 'text');
  const sub = el('span', 'sub', subOf(v));
  if (isSeen(v.id)) sub.prepend(el('b', 'seen', '봤음 · '));
  text.append(titleNode(v));
  if (v.tech.length) text.append(techLine(v, 2));
  text.append(sub);
  a.append(thumb(v, state.tab === 'fav'), text);
  const fav = el('button', 'fav');
  paintFav(fav, v.id);
  fav.onclick = () => {
    toggleFav(v.id);
    if (state.tab === 'fav') fillFilters();
    renderList();
  };
  li.append(a, fav);
  return li;
}

/* ---------- 첫 화면: 오늘 익힐 기술 ---------- */
const PER_PAGE = 4;
const MAT_TILES = 16; // 매트 무늬 한 판이 8장이라 두 판
const MAT_PATTERN = ['wide', 'tall', 'tall', 'wide', 'tall', 'tall', 'wide', 'wide'];
const svg = (markup) => {
  const t = document.createElement('template');
  t.innerHTML = markup;
  return t.content.firstChild;
};
// 한국어 강의, 보기 좋은 길이(1분 반~20분), -90kg 선수의 강의 순으로 먼저 보여 준다
const rank = (v) => (HANGUL.test(nameOf(v)) ? 4 : 0) + (v.sec >= 90 && v.sec <= 1200 ? 3 : 0) + (v.athletes.length ? 2 : 0);
const newest = (a, b) => (b.published ?? '').localeCompare(a.published ?? '');
const lessonsOf = (tech) => videos.filter((v) => v.type === 'tech' && v.tech.includes(tech)).sort((a, b) => rank(b) - rank(a) || newest(a, b));
const newMatches = () => videos.filter((v) => v.type === 'match').sort(newest);
// 첫 화면에서 연 영상 다음에 이어질 목록
const homeQueue = (v) => [lessonsOf(state.today), newMatches(), lessonsOf('본')].find((list) => list.includes(v)) ?? [];

function toggleSeen(id) {
  if (isSeen(id)) delete progress[id];
  else progress[id] = { t: 0, d: 0, ...progress[id], at: Date.now(), done: true };
  store.set('progress', progress);
}
function videoItem(v, lead) {
  const box = el(lead ? 'article' : 'li', `${lead ? 'lead' : 'row'}${isSeen(v.id) ? ' done' : ''}`);
  const a = el('a');
  a.href = `#/v/${v.id}`;
  const pic = thumb(v, false);
  if (lead) {
    const play = el('span', 'play');
    play.append(svg('<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>'));
    pic.append(play);
  }
  const text = el('span', 'text');
  text.append(titleNode(v), el('span', 'sub', [v.type === 'match' ? v.event || v.channel : v.channel, v.published?.replaceAll('-', '.')].filter(Boolean).join(' · ')));
  a.append(pic, text);
  const seen = el('button', 'seenBtn');
  seen.setAttribute('aria-label', `본 영상으로 표시: ${nameOf(v)}`);
  seen.setAttribute('aria-pressed', isSeen(v.id));
  const dot = el('span');
  dot.append(svg('<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7"/></svg>'));
  seen.append(dot);
  seen.onclick = () => {
    toggleSeen(v.id);
    const fresh = videoItem(v, lead);
    box.replaceWith(fresh);
    fresh.querySelector('.seenBtn').focus();
    renderResume();
  };
  box.append(a, seen);
  return box;
}
// 좁은 칸에서 기술 이름이 어색하게 잘리지 않도록 줄이 바뀔 자리를 정해 준다
function tileName(t) {
  const b = el('b');
  const [, head, tail] = t.match(/^(.{2,}?)(업어치기|메치기|던지기|후리기|허리채기|받치기|돌리기|떨어뜨리기|발차기|뒤치기|걸기)$/) ?? [];
  if (head) b.append(head, el('wbr'), tail); else b.textContent = t;
  return b;
}
function renderHome() {
  const count = new Map();
  for (const v of videos) if (v.type === 'tech') for (const t of v.tech) count.set(t, (count.get(t) || 0) + 1);
  const names = [...count.keys()].sort((a, b) => count.get(b) - count.get(a) || a.localeCompare(b, 'ko'));
  if (!names.length) return;
  if (!count.has(state.today)) state.today = names[0];

  const lessons = lessonsOf(state.today);
  const pages = Math.ceil(lessons.length / PER_PAGE);
  if (state.page >= pages) state.page = 0;
  const [lead, ...rest] = lessons.slice(state.page * PER_PAGE, (state.page + 1) * PER_PAGE);
  $('todayTitle').replaceChildren('오늘은 ', ...techNode(state.today).childNodes);
  $('lead').replaceChildren(videoItem(lead, true));
  $('lessons').replaceChildren(...rest.map((v) => videoItem(v)));
  $('lessonsNext').hidden = pages < 2;
  $('lessonsAll').textContent = `강의 ${lessons.length}개 모두 보기`;

  if (names.indexOf(state.today) >= MAT_TILES) state.wholeMat = true;
  const shown = state.wholeMat ? names : names.slice(0, MAT_TILES);
  const even = shown.length - (shown.length % MAT_PATTERN.length); // 무늬가 딱 떨어지는 곳까지
  $('matSide').classList.toggle('open', state.wholeMat);
  $('mat').replaceChildren(...shown.map((t, i) => {
    const b = el('button', i < even ? MAT_PATTERN[i % MAT_PATTERN.length] : 'wide');
    b.dataset.tech = t;
    b.setAttribute('aria-pressed', t === state.today);
    b.setAttribute('aria-label', `${t}, 강의 ${count.get(t)}개`);
    const label = el('span');
    const ja = el('span', 'ja', techniques[t]?.ja);
    ja.lang = 'ja';
    label.append(tileName(t), ja);
    b.append(label, el('small', '', count.get(t)));
    return b;
  }));
  $('matMore').hidden = names.length <= MAT_TILES;
  $('matMore').textContent = state.wholeMat ? '접기' : `기술 ${names.length - MAT_TILES}개 더 보기`;
  $('matMore').setAttribute('aria-expanded', state.wholeMat);

  $('matches').replaceChildren(...newMatches().slice(0, 6).map((v) => videoItem(v)));
  const kata = lessonsOf('본').slice(0, 6);
  $('kataBox').hidden = !kata.length;
  $('kata').replaceChildren(...kata.map((v) => videoItem(v)));
}
$('mat').onclick = (e) => {
  const tech = e.target.closest('button')?.dataset.tech;
  if (!tech) return;
  state.today = tech;
  state.page = 0;
  store.set('today', tech);
  renderHome();
  [...$('mat').children].find((b) => b.dataset.tech === tech).focus({ preventScroll: true });
  // 휴대폰에서는 매트가 강의 아래에 있으므로, 바뀐 강의가 보이도록 올려 준다
  if ($('todayTitle').getBoundingClientRect().top < 0) $('todayTitle').scrollIntoView();
};
$('matMore').onclick = () => {
  state.wholeMat = !state.wholeMat;
  // 접을 때 고른 기술이 숨는 칸에 있으면 첫 기술로 돌아간다
  if (!state.wholeMat && [...$('mat').children].findIndex((b) => b.dataset.tech === state.today) >= MAT_TILES) {
    state.today = '';
    state.page = 0;
  }
  renderHome();
};
$('toMat').onclick = () => $('matSide').scrollIntoView();
$('lessonsNext').onclick = () => {
  state.page += 1;
  renderHome();
  $('todayTitle').scrollIntoView();
};
$('lessonsAll').onclick = () => {
  Object.assign(state, { tab: 'tech', tech: state.today, scope: 'all', athlete: '', q: '' });
  $('q').value = '';
  renderBrowse();
  scrollTo(0, 0);
};

function renderResume() {
  const v = videos.filter((x) => progress[x.id]?.t > 10 && !isSeen(x.id)).sort((a, b) => progress[b.id].at - progress[a.id].at)[0];
  $('resume').hidden = !v;
  if (!v) return;
  $('resume').href = `#/v/${v.id}`;
  $('resume').textContent = `이어서 보기: ${nameOf(v)} (${clock(progress[v.id].t)}부터)`;
}

function fillTechs() {
  const count = new Map();
  for (const v of videos) if (inView(v)) for (const t of v.tech) count.set(t, (count.get(t) || 0) + 1);
  if (!count.has(state.tech)) state.tech = '';
  const names = [...count.keys()].sort((a, b) => count.get(b) - count.get(a) || a.localeCompare(b, 'ko'));
  $('techs').hidden = !names.length;
  const buttons = ['', ...names].map((t) => {
    const b = el('button', '', t ? null : '모든 기술');
    if (t) b.append(...techNode(t).childNodes);
    b.setAttribute('aria-pressed', t === state.tech);
    b.onclick = () => {
      state.tech = t;
      for (const x of buttons) x.setAttribute('aria-pressed', x === b);
      renderList();
    };
    return b;
  });
  // 넓은 화면에서는 많이 나오는 기술만 먼저 보여 준다(휴대폰은 옆으로 밀어서 본다)
  const FIRST = 12;
  buttons.forEach((b, i) => b.classList.toggle('extra', i > FIRST));
  const more = el('button', 'moreTechs');
  const paint = () => {
    $('techs').classList.toggle('open', state.allTechs);
    more.textContent = state.allTechs ? '접기' : `기술 ${names.length - FIRST}개 더 보기`;
    more.setAttribute('aria-expanded', state.allTechs);
  };
  more.onclick = () => { state.allTechs = !state.allTechs; paint(); };
  if (names.indexOf(state.tech) >= FIRST) state.allTechs = true;
  paint();
  $('techs').replaceChildren(...buttons, ...(names.length > FIRST ? [more] : []));
}

function fillFilters() {
  $('scope').hidden = state.tab !== 'tech';
  for (const b of $('scope').children) {
    b.setAttribute('aria-pressed', b.dataset.scope === state.scope);
    const n = videos.filter((v) => v.type === 'tech' && inScope(v, b.dataset.scope)).length;
    b.textContent = `${{ all: '모두', athlete: '-90kg 선수', common: '공통 기술' }[b.dataset.scope]} ${n}`;
  }
  fillTechs();
  const count = new Map();
  for (const v of videos) if (inView(v)) for (const a of v.athletes) count.set(a, (count.get(a) || 0) + 1);
  const names = [...count.keys()].sort((a, b) => count.get(b) - count.get(a) || a.localeCompare(b, 'ko'));
  $('athlete').replaceChildren(new Option('모든 선수', ''), ...names.map((n) => new Option(`${n} (${count.get(n)})`, n)));
  if (!count.has(state.athlete)) state.athlete = '';
  $('athlete').value = state.athlete;
}

/* ---------- 재생 ---------- */
let player = null;
let playerReady = null;
const loop = { a: null, b: null };

function loadPlayer() {
  playerReady ??= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => {
      player = new YT.Player('player', {
        width: '100%', height: '100%',
        playerVars: { playsinline: 1, rel: 0, hl: 'ko' },
        events: {
          onReady: () => resolve(player),
          onStateChange: (e) => {
            if (e.data === YT.PlayerState.PLAYING) player.setPlaybackRate(state.rate);
            if (e.data === YT.PlayerState.PAUSED) saveProgress();
            if (e.data === YT.PlayerState.ENDED) {
              saveProgress();
              if (loop.b != null) { player.seekTo(loop.a, true); player.playVideo(); }
              else if (state.autoNext) step(1);
            }
          },
          onError: (e) => showError({
            100: '삭제되었거나 비공개로 바뀐 영상입니다. 다른 영상을 골라 주세요.',
            153: '브라우저가 유튜브에 앱 주소를 알려 주지 않아 재생할 수 없습니다. 추적 차단 확장 프로그램을 끄거나 "유튜브에서 보기"를 눌러 주세요.',
          }[e.data] ?? '이 영상은 앱 안에서 재생할 수 없습니다. 아래 "유튜브에서 보기"를 눌러 주세요.'),
        },
      });
    };
    const s = el('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { playerReady = null; reject(new Error('player')); };
    document.head.append(s);
  });
  return playerReady;
}
function showError(message) {
  $('playerError').textContent = message;
  $('playerError').hidden = !message;
}

function saveProgress() {
  // 다음 영상을 여는 중이면 플레이어에 아직 앞 영상이 들어 있다
  if (!current || player?.getVideoData?.()?.video_id !== current.id) return;
  const t = player.getCurrentTime();
  const d = player.getDuration();
  if (!(d > 0) || t < 3) return;
  const done = isSeen(current.id) || t >= d * 0.9;
  progress[current.id] = { t: Math.round(t), d: Math.round(d), at: Date.now(), done };
  store.set('progress', progress);
}
setInterval(() => { if (player?.getPlayerState?.() === 1) saveProgress(); }, 5000);
addEventListener('pagehide', saveProgress);

const clock = (s) => {
  const two = (n) => String(Math.floor(n)).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two((s % 3600) / 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
};
function setLoop(a, b) {
  loop.a = a;
  loop.b = b;
  $('loopA').textContent = a == null ? '반복 시작' : `시작 ${clock(a)}`;
  $('loopB').textContent = b == null ? '반복 끝' : `끝 ${clock(b)}`;
  $('loopA').setAttribute('aria-pressed', a != null);
  $('loopB').setAttribute('aria-pressed', b != null);
  $('loopB').disabled = a == null;
  $('loopMore').hidden = a == null;
  $('loopSave').disabled = b == null;
}
setInterval(() => {
  if (loop.b != null && player?.getCurrentTime?.() >= loop.b) player.seekTo(loop.a, true);
}, 150);

function renderClips() {
  const list = clips[current.id] ?? [];
  const save = () => {
    if (list.length) clips[current.id] = list; else delete clips[current.id];
    store.set('clips', clips);
  };
  $('clipBox').hidden = !list.length;
  $('clips').replaceChildren(...list.map((c) => {
    const li = el('li');
    const play = el('button', '', `▶ ${clock(c.a)}~${clock(c.b)}`);
    play.setAttribute('aria-label', `${clock(c.a)}부터 ${clock(c.b)}까지 반복 재생`);
    play.onclick = () => {
      if (!player?.seekTo) return;
      setLoop(c.a, c.b);
      player.seekTo(c.a, true);
      player.playVideo();
    };
    const name = el('input');
    name.value = c.name;
    name.placeholder = '구간 이름';
    name.setAttribute('aria-label', '구간 이름');
    name.oninput = () => { c.name = name.value; save(); };
    const del = el('button', '', '삭제');
    del.onclick = () => { list.splice(list.indexOf(c), 1); save(); renderClips(); };
    li.append(play, name, del);
    return li;
  }));
}

function setRate(rate) {
  state.rate = rate;
  for (const b of $('speeds').children) b.setAttribute('aria-pressed', Number(b.dataset.rate) === rate);
  player?.setPlaybackRate?.(rate);
}

function renderQueue() {
  const at = queue.findIndex((v) => v.id === current.id);
  $('queueCount').textContent = `${at + 1} / ${queue.length}`;
  $('prev').disabled = at <= 0;
  $('next').disabled = at >= queue.length - 1;
  // 지금 영상 앞 20개와 뒤 80개만 보여 준다(이어서 재생은 끝까지 된다)
  $('queue').replaceChildren(...queue.slice(Math.max(0, at - 20), at + 80).map((v) => {
    const li = el('li');
    const a = el('a');
    a.href = `#/v/${v.id}`;
    if (v.id === current.id) a.setAttribute('aria-current', 'true');
    const text = el('span');
    text.append(titleNode(v), el('span', 'sub', subOf(v)));
    a.append(thumb(v, false), text);
    li.append(a);
    return li;
  }));
  const box = $('queue');
  const row = box.children[Math.min(at, 20)];
  if (row && box.scrollHeight > box.clientHeight) box.scrollTop = row.offsetTop - box.offsetTop;
}

function step(by) {
  const target = queue[queue.findIndex((v) => v.id === current?.id) + by];
  if (target) location.hash = `#/v/${target.id}`;
}

async function openVideo(v) {
  saveProgress();
  const cameFromList = $('watch').hidden;
  if (cameFromList) {
    listScroll = scrollY;
    queue = state.tab === 'home' ? homeQueue(v) : filtered();
  }
  if (!queue.some((x) => x.id === v.id)) queue = [v, ...videos.filter((x) => x.id !== v.id && x.type === v.type)];
  current = v;
  $('browse').hidden = true;
  $('watch').hidden = false;
  showError('');
  setLoop(null, null);
  renderTabs();
  $('nowTitle').textContent = nameOf(v);
  $('nowTitle').lang = langOf(nameOf(v));
  $('nowTechs').replaceChildren(...techLine(v).childNodes);
  $('nowTechs').hidden = !v.tech.length;
  $('nowSub').textContent = [subOf(v), v.ko ? v.title : ''].filter(Boolean).join(' · ');
  $('nowLink').href = `https://www.youtube.com/watch?v=${v.id}`;
  paintFav($('nowFav'), v.id);
  document.title = `${nameOf(v)} - judo ippon`;
  $('note').value = notes[v.id] ?? '';
  renderClips();
  renderQueue();
  const from = progress[v.id]?.t > 10 && !isSeen(v.id) ? progress[v.id].t : 0;
  $('resumed').hidden = !from;
  $('resumed').firstElementChild.textContent = `지난번에 보던 ${clock(from)}부터 재생합니다.`;
  scrollTo(0, 0);
  try {
    const p = await loadPlayer();
    if (current === v) p.loadVideoById({ videoId: v.id, startSeconds: from });
  } catch {
    showError('유튜브 플레이어를 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.');
  }
}

function route() {
  const id = location.hash.match(/^#\/v\/([\w-]{11})$/)?.[1];
  const v = id && videos.find((x) => x.id === id);
  if (v) return openVideo(v);
  saveProgress();
  current = null;
  player?.stopVideo?.();
  $('watch').hidden = true;
  $('browse').hidden = false;
  document.title = 'judo ippon';
  renderBrowse();
  scrollTo(0, listScroll);
}

/* ---------- 버튼 ---------- */
const goTab = (tab) => {
  // 다른 탭에서 고른 조건이 남아 영상이 안 보이는 일이 없게 푼다
  if (tab !== state.tab) { Object.assign(state, { tech: '', athlete: '', q: '' }); $('q').value = ''; }
  state.tab = tab;
  listScroll = 0;
  if (current) location.hash = '#/'; else { renderBrowse(); scrollTo(0, 0); }
};
$('tabs').onclick = (e) => {
  const tab = e.target.closest('button')?.dataset.tab;
  if (tab) goTab(tab);
};
// 왼쪽 위 이름을 누르면 어디서든 첫 화면으로
document.querySelector('.brand').onclick = (e) => { e.preventDefault(); goTab('home'); };
$('scope').onclick = (e) => {
  if (!e.target.dataset.scope) return;
  state.scope = e.target.dataset.scope;
  fillFilters();
  renderList();
};
$('q').oninput = (e) => { state.q = e.target.value; renderList(); };
$('athlete').onchange = (e) => { state.athlete = e.target.value; renderList(); };
$('playAll').onclick = () => {
  const first = filtered()[0];
  if (first) location.hash = `#/v/${first.id}`;
};
$('speeds').onclick = (e) => { if (e.target.dataset.rate) setRate(Number(e.target.dataset.rate)); };
$('loopA').onclick = () => { if (player?.getCurrentTime) setLoop(player.getCurrentTime(), null); };
$('loopB').onclick = () => {
  const now = player.getCurrentTime();
  if (now > loop.a + 0.5) { setLoop(loop.a, now); player.seekTo(loop.a, true); }
};
$('loopX').onclick = () => setLoop(null, null);
$('loopSave').onclick = () => {
  (clips[current.id] ??= []).push({ a: loop.a, b: loop.b, name: '' });
  store.set('clips', clips);
  renderClips();
  $('clips').lastElementChild.querySelector('input').focus();
};
$('back5').onclick = () => { if (player?.seekTo) player.seekTo(Math.max(0, player.getCurrentTime() - 5), true); };
$('restart').onclick = () => { player?.seekTo?.(0, true); $('resumed').hidden = true; };
$('note').oninput = (e) => {
  if (e.target.value.trim()) notes[current.id] = e.target.value; else delete notes[current.id];
  store.set('notes', notes);
};
$('prev').onclick = () => step(-1);
$('next').onclick = () => step(1);
$('auto').setAttribute('aria-pressed', state.autoNext);
$('auto').onclick = () => {
  state.autoNext = !state.autoNext;
  store.set('autoNext', state.autoNext);
  $('auto').setAttribute('aria-pressed', state.autoNext);
};
$('nowFav').onclick = () => { toggleFav(current.id); paintFav($('nowFav'), current.id); };
addEventListener('hashchange', route);

// 다른 창에서 저장한 기록을 받아, 이 창이 옛 기록으로 덮어쓰지 않게 한다.
addEventListener('storage', (e) => {
  const kept = { progress, notes, clips }[e.key];
  if (kept) {
    for (const k of Object.keys(kept)) delete kept[k];
    Object.assign(kept, store.get(e.key, {}));
  } else if (e.key === 'favs') {
    favs.clear();
    for (const id of store.get('favs', [])) favs.add(id);
  } else return;
  if (!current) { renderBrowse(); return; }
  if (e.key === 'notes') $('note').value = notes[current.id] ?? '';
  if (e.key === 'clips') renderClips();
  if (e.key === 'favs') paintFav($('nowFav'), current.id);
});

/* ---------- 앱 설치 ---------- */
let installPrompt = null;
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  $('install').hidden = false;
});
$('install').onclick = async () => {
  await installPrompt?.prompt();
  installPrompt = null;
  $('install').hidden = true;
};
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

/* ---------- 시작 ---------- */
async function loadVideos() {
  const res = await fetch('videos.json');
  if (!res.ok) throw new Error(res.status);
  const data = await res.json();
  $('foot').textContent = `영상 ${data.videos.length}개 · ${data.updated} 확인 · 영상의 저작권은 각 유튜브 채널에 있습니다.`;
  const changed = data.videos.map((v) => v.id).join() !== videos.map((v) => v.id).join();
  techniques = data.techniques ?? {};
  videos = data.videos;
  return changed;
}
// 자동 수집으로 목록이 바뀌면 새로고침하지 않아도 화면에 나타난다.
setInterval(async () => {
  try {
    if (!document.hidden && await loadVideos() && !$('browse').hidden) renderBrowse();
  } catch { /* 다음 번에 다시 확인한다 */ }
}, 60_000);

try {
  await loadVideos();
  route();
} catch {
  $('empty').hidden = false;
  $('empty').textContent = '영상 목록을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.';
}
