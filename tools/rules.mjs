// -90kg 영상인지, 기술 설명인지 시합인지 제목으로 가려내는 규칙.

// years: 이 선수가 -90kg급으로 확실한 기간. 이름만 나오고 체급이 없는 제목은 이 기간의 영상만 받는다.
export const ATHLETES = [
  { ko: '베카우리', match: /bekauri|ベカウリ|베카우리/i, years: [2018, 2099] },
  { ko: '무라오 산시로', match: /murao|村尾|무라오/i, years: [2018, 2099] },
  { ko: '마이수라제', match: /maisuradze|마이수라제/i, years: [2019, 2099] },
  { ko: '마이도프', match: /majdov|마이도프/i, years: [2017, 2099] },
  { ko: '김종훈', match: /jong-?hoon\s+kim|kim\s+jong-?hoon|김종훈/i, years: [2024, 2099] },
  { ko: '곽동한', match: /gwak\s*dong-?han|dong-?han\s+gwak|곽동한/i, years: [2013, 2022] },
  { ko: '한주엽', match: /han\s+ju-?yeop|ju-?yeop\s+han|한주엽/i, years: [2021, 2099] },
  { ko: '송대남', match: /song\s+dae-?nam|dae-?nam\s+song|송대남/i, years: [2011, 2012] },
  { ko: '일리아디스', match: /iliadis|일리아디스/i, years: [2005, 2016] },
  { ko: '베이커 마슈', match: /mashu\s+baker|baker\s+mashu|ベイカー|베이커 마슈/i, years: [2013, 2021] },
  { ko: '셰라자디슈빌리', match: /sherazadishvili|셰라자디슈빌리/i, years: [2015, 2021] },
  { ko: '판트 엔트', match: /van\s*'?t\s+end/i, years: [2013, 2024] },
  { ko: '클레르제', match: /clerget|클레르제/i, years: [2013, 2099] },
  { ko: '하위징아', match: /huizinga|하위징아/i, years: [1998, 2008] },
  { ko: '리파르텔리아니', match: /liparteliani|리파르텔리아니/i, years: [2009, 2016] },
  { ko: '다지마 고키', match: /goki\s+tajima|tajima\s+goki|田嶋剛希/i, years: [2018, 2099] },
];

const WEIGHT_90 = /(?<![\d.,+])-?\s?90\s?(?:kg|㎏|㌔|キロ|킬로)(?!\s?超)/i;
const ANY_WEIGHT = /(?<!\d)[-+]\s?\d{2,3}(?:\.\d)?\s?(?:kg|㎏)|(?<!\d)(?:48|52|57|60|63|66|70|73|78|81|90|100)\s?(?:kg|㎏|キロ|킬로)/i;
const TECH = /technique|techniek|tutorial|how to|explain|masterclass|lesson|drill|breakdown|analysis|uchi\s?-?mata with|技術|解説|分析|得意技|教室|기술|강의|설명|배우기|레슨|分解/i;
const OFF_TOPIC = /영상통화|fitline|피엠|후원협약|purple belt|blue belt|お茶の間ニュース|interview|podcast|reaction|インタビュー|인터뷰|국뽕|bjj only|what'?s in my bag|workout|topuria|사주|점집|얼짱|피트라인|독일피엠|복근|식스팩|웨이트|복서|톡톡|外国の反応|海外の反応|\+\s?90\s?kg/i;
// 기술 이름이 있어도 이런 말이 함께 있으면 시합 장면이다.
const CONTEST = /\bvs\b|対|final|決勝|결승|優勝|우승|一本|한판|절반|ippon|highlight|compilation|grand|GS|olympic|championship|선수권|올림픽|아시안|그랜드슬램|대회|컵|메달|예선|勝利|リベンジ|[0-9]강/i;

export function classify(title, published) {
  if (OFF_TOPIC.test(title)) return null;
  const year = Number(published?.slice(0, 4)) || null;
  const named = ATHLETES.filter((a) => a.match.test(title));
  const has90 = WEIGHT_90.test(title);
  const byName = !ANY_WEIGHT.test(title) && named.some((a) => year >= a.years[0] && year <= a.years[1]);
  if (!has90 && !byName) return null;
  const tech = TECH.test(title) || (techniquesIn(title).length > 0 && !CONTEST.test(title));
  return { type: tech ? 'tech' : 'match', athletes: named.map((a) => a.ko) };
}

// [한국어, 일본어, 일본어로 흔히 쓰는 다른 표기, 히라가나, 로마자, 한글 발음, 제목에서 찾는 규칙]
// 메치기 이름은 위키백과 기술별 문서의 한국어·일본어 표기와 대조했다.
const TECHNIQUES = [
  ['업어치기', '背負投', '背負い投げ', 'せおいなげ', 'seoi-nage', '세오이나게', /seoi|背負|업어치기/i],
  ['한팔업어치기', '一本背負投', '一本背負い投げ', 'いっぽんせおいなげ', 'ippon-seoi-nage', '잇폰세오이나게', /ippon[\s-]?seoi|一本背負|한\s?팔\s?(?:뽑아\s?)?업어치기/i],
  ['어깨로메치기', '肩車', '', 'かたぐるま', 'kata-guruma', '가타구루마', /kata[\s-]?guruma|肩車|어깨로\s?메치기/i],
  ['빗당겨치기', '体落', '体落とし', 'たいおとし', 'tai-otoshi', '다이오토시', /tai[\s-]?otoshi|体落|빗당겨/i],
  ['다리들어메치기', '掬投', '掬い投げ すくい投げ', 'すくいなげ', 'sukui-nage', '스쿠이나게', /sukui[\s-]?nage|掬い?投|すくい投|다리\s?들어\s?메치기/i],
  ['허벅다리걸기', '内股', '', 'うちまた', 'uchi-mata', '우치마타', /uchi[\s-]?mata(?![\s-]?gaeshi)|内股(?!すかし|透|返)|허벅다리/i],
  ['밭다리후리기', '大外刈', '大外刈り', 'おおそとがり', 'osoto-gari', '오소토가리', /(?<!k)o[\s-]?soto[\s-]?gari|大外(?!落|返|車|巻)|밭다리/i],
  ['밭다리걸기', '大外落', '大外落とし', 'おおそとおとし', 'osoto-otoshi', '오소토오토시', /o[\s-]?soto[\s-]?otoshi|大外落/i],
  ['안다리후리기', '大内刈', '大内刈り', 'おおうちがり', 'ouchi-gari', '오우치가리', /(?<!k)o[\s-]?uchi[\s-]?gari|大内刈|안다리/i],
  ['안뒤축후리기', '小内刈', '小内刈り', 'こうちがり', 'kouchi-gari', '고우치가리', /ko[\s-]?uchi|小内|안뒤축/i],
  ['발뒤축후리기', '小外刈', '小外刈り', 'こそとがり', 'kosoto-gari', '고소토가리', /ko[\s-]?soto[\s-]?gari|小外刈|발뒤축\s?후리기/i],
  ['발뒤축걸기', '小外掛', '小外掛け', 'こそとがけ', 'kosoto-gake', '고소토가케', /ko[\s-]?soto[\s-]?gake|小外掛|발뒤축\s?걸/i],
  ['모두걸기', '送足払', '送り足払い', 'おくりあしはらい', 'okuri-ashi-harai', '오쿠리아시하라이', /okuri[\s-]?ashi|送り?足|모두걸기/i],
  ['나오는발차기', '出足払', '出足払い', 'であしはらい', 'de-ashi-harai', '데아시하라이', /\bde[\s-]?ashi|出足|나오는\s?발/i],
  ['발목받치기', '支釣込足', '支え釣り込み足', 'ささえつりこみあし', 'sasae-tsurikomi-ashi', '사사에쓰리코미아시', /sasae|支え?釣|발목\s?받[치히]기/i],
  ['무릎받치기', '払釣込足', '払い釣り込み足', 'はらいつりこみあし', 'harai-tsurikomi-ashi', '하라이쓰리코미아시', /harai[\s-]?tsuri[\s-]?komi[\s-]?ashi|払い?釣り?込み?足|무릎\s?받치기/i],
  ['무릎대돌리기', '膝車', '', 'ひざぐるま', 'hiza-guruma', '히자구루마', /hiza[\s-]?guruma|膝車|무릎\s?대돌리기/i],
  ['허리후리기', '払腰', '払い腰', 'はらいごし', 'harai-goshi', '하라이고시', /harai[\s-]?goshi|払い?腰|허리후리기/i],
  ['허리튀기', '跳腰', '跳ね腰', 'はねごし', 'hane-goshi', '하네고시', /hane[\s-]?goshi|跳ね?腰|허리튀기/i],
  ['허리껴치기', '大腰', '', 'おおごし', 'o-goshi', '오고시', /(?<![a-z])o[\s-]?goshi(?!\w)|大腰(?!筋)|허리\s?껴치기/i],
  ['허리채기', '釣込腰', '釣り込み腰', 'つりこみごし', 'tsurikomi-goshi', '쓰리코미고시', /(?<!sode[\s-]?)tsuri[\s-]?komi[\s-]?goshi|(?<!袖)釣り?込み?腰|(?<!들어\s?)허리채기/i],
  ['소매들어허리채기', '袖釣込腰', '袖釣り込み腰', 'そでつりこみごし', 'sode-tsurikomi-goshi', '소데쓰리코미고시', /sode[\s-]?tsuri|袖釣|소매\s?들어/i],
  ['허리옮겨치기', '移腰', '移り腰', 'うつりごし', 'utsuri-goshi', '우쓰리고시', /utsuri[\s-]?goshi|移り?腰|허리\s?옮겨/i],
  ['뒤허리안아메치기', '後腰', '後ろ腰', 'うしろごし', 'ushiro-goshi', '우시로고시', /ushiro[\s-]?goshi|後ろ?腰|뒤허리/i],
  ['배대뒤치기', '巴投', '巴投げ', 'ともえなげ', 'tomoe-nage', '도모에나게', /tomoe|巴投|배대뒤/i],
  ['안오금띄기', '隅返', '隅返し', 'すみがえし', 'sumi-gaeshi', '스미가에시', /sumi[\s-]?gaeshi|隅返|안오금/i],
  ['누우면서던지기', '裏投', '裏投げ', 'うらなげ', 'ura-nage', '우라나게', /ura[\s-]?nage|裏投|누우면서\s?던지기/i],
  ['오금대떨어뜨리기', '谷落', '谷落とし', 'たにおとし', 'tani-otoshi', '다니오토시', /tani[\s-]?otoshi|谷落|오금\s?대/i],
  ['잡기', '組み手', '組手', 'くみて', 'kumite', '구미테', /grip|kumi[\s-]?kata|組み?手|잡기/i],
  ['굳히기', '寝技', '', 'ねわざ', 'ne-waza', '네와자', /ne[\s-]?waza|寝技|굳히기(?!\s?본)/i],
  ['누르기', '抑込技', '抑え込み 押さえ込み 抑え込み技', 'おさえこみわざ', 'osaekomi-waza', '오사에코미와자', /osae|抑え?込|押さ?え込|누르기|(?:袈裟|肩|四方)固/i],
  ['조르기', '絞技', '絞め技 締め技', 'しめわざ', 'shime-waza', '시메와자', /shime(?!\w)|jime(?!\w)|絞|締め技|조르기/i],
  ['꺾기', '関節技', '', 'かんせつわざ', 'kansetsu-waza', '간세쓰와자', /arm\s?bar|juji|関節技|十字固|꺾기/i],
  ['본', '形', '投の形 固の形', 'かた', 'kata', '가타', /[\s-]no[\s-]kata|投の形|固の形|(?:메치기|굳히기)\s?본/i],
];
// 영어 이름: [앱 검색에 걸릴 이름, 제목에서 찾는 규칙, 유튜브 검색어(없으면 로마자 이름)]
const ENGLISH = {
  업어치기: ['shoulder throw', /(?<!arm(?:ed)? )shoulder throw/i],
  한팔업어치기: ['one arm shoulder throw', /one[\s-]?arm(?:ed)? shoulder throw/i],
  어깨로메치기: ['shoulder wheel, fireman carry', /shoulder wheel|fireman'?s? carry/i],
  빗당겨치기: ['body drop', /body drop/i],
  다리들어메치기: ['scoop throw', /scoop(?:ing)? throw/i],
  허벅다리걸기: ['inner thigh throw', /inner thigh (?:throw|reap)/i],
  밭다리후리기: ['major outer reap', /(?:major|large|big) outer reap/i],
  밭다리걸기: ['major outer drop', /(?:major|large|big) outer drop/i],
  안다리후리기: ['major inner reap', /(?:major|large|big) inner reap/i],
  안뒤축후리기: ['minor inner reap', /(?:minor|small) inner reap/i],
  발뒤축후리기: ['minor outer reap', /(?:minor|small) outer reap/i],
  발뒤축걸기: ['minor outer hook', /(?:minor|small) outer hook/i],
  모두걸기: ['sliding foot sweep', /(?:sliding|side) foot sweep/i],
  나오는발차기: ['foot sweep', /(?<!(?:sliding|side|pull(?:ing)?) )foot\s?sweep/i, 'judo foot sweep tutorial'],
  발목받치기: ['propping ankle throw', /propping/i],
  무릎받치기: ['lifting pulling foot sweep', /lift(?:ing)?[\s-]pull(?:ing)? foot sweep/i],
  무릎대돌리기: ['knee wheel', /knee wheel/i],
  허리후리기: ['sweeping hip throw', /sweeping hip|hip sweep/i],
  허리튀기: ['spring hip throw', /spring(?:ing)? hip/i],
  허리껴치기: ['hip throw', /(?<!(?:sweeping|spring|springing|lifting|pulling|changing|rear|back) )hip throw/i],
  허리채기: ['lifting pulling hip throw', /lift(?:ing)?[\s-](?:and )?pull(?:ing)? hip/i],
  소매들어허리채기: ['sleeve lifting hip throw', /sleeve lift/i],
  허리옮겨치기: ['changing hip throw', /changing hip|hip shift/i],
  뒤허리안아메치기: ['rear hip throw', /(?:rear|back) hip throw/i],
  배대뒤치기: ['circle throw, stomach throw', /(?:circle|stomach) throw/i],
  안오금띄기: ['corner throw', /corner (?:throw|reversal)/i],
  누우면서던지기: ['rear throw', /rear throw/i],
  오금대떨어뜨리기: ['valley drop', /valley drop/i],
  잡기: ['grip fighting', /grip/i, 'judo grip fighting tutorial'],
  굳히기: ['groundwork, turnover', /ground\s?work|mat work|turnovers?\b/i, 'judo newaza turnover tutorial'],
  누르기: ['pin, hold down', /\bpins?\b|\bpinning\b|hold[\s-]?downs?\b/i, 'judo pin osaekomi tutorial'],
  조르기: ['choke, strangle', /\bchok(?:e|es|ing)\b|strangl/i, 'judo choke shime-waza tutorial'],
  꺾기: ['armbar, arm lock', /arm\s?lock/i, 'judo armbar juji gatame tutorial'],
  본: ['forms', /(?!)/, 'judo nage no kata explained'],
};
export const techniquesIn = (title) => TECHNIQUES.filter((t) => t.at(-1).test(title) || ENGLISH[t[0]][1].test(title)).map(([ko]) => ko);
// 앱에서 쓰는 이름표: { 업어치기: { ja: '背負投', also: '검색에 걸릴 다른 이름들' } }
export const techniqueNames = Object.fromEntries(TECHNIQUES.map(([ko, ja, ...rest]) => [ko, { ja, also: [...rest.slice(0, -1), ENGLISH[ko][0]].filter(Boolean).join(' ') }]));
// 기술명으로 찾는 검색어. 일본어와 영어를 번갈아 둔다.
export const ENGLISH_SEARCHES = TECHNIQUES.map((t) => ENGLISH[t[0]][2] ?? `judo ${t[4].replaceAll('-', ' ')} tutorial`);
export const TECHNIQUE_SEARCHES = [
  ...TECHNIQUES.flatMap(([ko, ja], i) => [ko === '본' ? '柔道 投の形 解説' : `柔道 ${ja} 解説`, ENGLISH_SEARCHES[i]]),
  '柔道 90kg級 背負投', '柔道 90kg級 内股', '柔道 90kg級 大外刈',
];

const PLACES = {
  Tokyo: '도쿄', 東京: '도쿄', Paris: '파리', パリ: '파리', Tbilisi: '트빌리시', Tashkent: '타슈켄트', 'Abu Dhabi': '아부다비',
  Antalya: '안탈리아', アンタルヤ: '안탈리아', Ulaanbaatar: '울란바토르', Budapest: '부다페스트', Baku: '바쿠', Doha: '도하',
  Lausanne: '로잔', Barysy: '바리시', Astana: '아스타나', Dushanbe: '두샨베', Linz: '린츠', Zagreb: '자그레브', Qazaqstan: '카자흐스탄',
};
const CONTESTS = [
  [/grand\s?slam|グランドスラム/i, '그랜드슬램'], [/grand\s?prix|グランプリ/i, '그랑프리'],
  [/european.*championships/i, '유럽선수권'], [/asian.*championships/i, '아시아선수권'],
  [/world.*championships|世界(?:柔道)?選手権|世界柔道/i, '세계선수권'], [/olympic games|olympics|オリンピック|올림픽/i, '올림픽'],
  [/masters/i, '마스터스'], [/講道館杯/, '고도칸컵'],
];
export function eventIn(title) {
  const contest = CONTESTS.find(([re]) => re.test(title))?.[1];
  if (!contest) return '';
  const place = Object.entries(PLACES).find(([name]) => title.toLowerCase().includes(name.toLowerCase()))?.[1];
  return [place, contest, title.match(/(?<!\d)20[0-3]\d(?!\d)/)?.[0]].filter(Boolean).join(' ');
}

// 체급과 상관없는 기술 강의를 모으는 채널. 강의를 주로 올리는 곳만 넣는다.
export const LESSON_CHANNELS = {
  'HanpanTV': 'UC96AlPckgsylI4jbVGXZreg', '유니크 유도': 'UCuhujXXe2MK-0uoegvueVWw', '화경유도관': 'UCdxZS2qVY5ju35oNvBe445g',
  '용용용 YYY': 'UCxsds5ogahesj9yyr-rGfAQ', '유도바보회': 'UC6CLl_JdSUbXJBJ6spRThlA', '용인대 하나유도': 'UCt_2AQTjDwukLxDUwK1-FmQ',
  '유도에 미친걸': 'UChDV04tg3KsuYwmukqJpcbg', '민앤마이노TV': 'UCPJQNWOPD1ayxHifN8aB6Zw', '갓균TV': 'UCj7fZVbvAqLcVrm8HcZMo2A',
  '외길유도': 'UCvDKYzkU0wZhzETE2RRxOgQ', '우아유도관': 'UClerW2LDfwOYWag7K88SjaA', '왼쪽유도': 'UCCLtleBM75iQy6em42PzleA',
  'あつし柔道チャンネル': 'UCVPzgJXz4gvvSHmRPz9ExTA', 'KODOKAN': 'UCtF6tu7GuZYkZzht5MIv8UQ', '柔道チャンネル': 'UCNrZRCZ3uiZnufdCQBchWhw',
  'オカピーチャンネル': 'UC4VLOaHnfLUaFpRmJU4AqFg', 'TSUKITA channel': 'UCihkJPsethQ3OrIFOuY3lOQ', '髙木海帆': 'UCNHcZeNcgUKEu0YWIRZ8d7g',
  'SportsDVD': 'UC5Apwe8ca7Xf1DAcraf8Ucg', 'J-ROAD': 'UCW9s8GP_WXDFl69mCOLpV6g', '丸山顕志': 'UCdpqPxuxtP_IbN0yoywpJ7A',
  '高藤直寿': 'UCUbG7n-4UIuiPw23rrc15kQ', '中村美里': 'UCNijJbWb7LUkzPHkQkjiT9g', '向井柔道': 'UC32SiUmBYYA1ZCntZRUDV1g',
  'Shintaro Higashi': 'UC70qwffU7qQvTVm26wziD8A', 'Travis Stevens': 'UC98L1AqW263q3ctkpU6CPKw', 'Efficient Judo': 'UC1CsWk5MTssfFt6rb7CXKKA',
  'Shintaro Nakano': 'UCJUEqkjxNgwJEefNpaMrwag', 'KENJUDO': 'UCMoJ0AislQLTaA7jbBB_Ufw', 'American Judo': 'UCOOOW4-CIEIN7Vscoxz2Pmw',
};
const NOT_LESSON = /\bvs\b|決勝|결승|優勝|우승|準決|大会|選手権|대회|선수권|한판승|highlight|하이라이트|DVD|vlog|브이로그|広告|bjj|jiu|mma|주짓수|podcast|live\b|\bno[\s-]?gi\b|노기|유짓수|체험|오픈매트|보조운동|trailer|sneak peek|審判規定|ルール(?:解説|改正|②)|申し合わせ/i;

// 강의 채널의 영상: 제목에 기술 이름이 있는 것만. -90kg급 선수가 가르치면 공통이 아니라 선수 영상으로 넣는다.
export function classifyLesson(title) {
  if (OFF_TOPIC.test(title) || NOT_LESSON.test(title) || !techniquesIn(title).length) return null;
  const athletes = ATHLETES.filter((a) => a.match.test(title)).map((a) => a.ko);
  return { type: 'tech', athletes, common: athletes.length === 0 };
}

// 검색으로 찾은 영상은 채널을 모르므로 더 엄격하게 본다: 해시태그를 뺀 제목에 기술 이름과 강의라는 말이 모두 있어야 한다.
const LESSON_CUE = /コツ|やり方|[掛か]け方|入り方|投げ方|極め方|取り方|逃げ方|返し方|使い方|基本|基礎|ポイント|講座|講習|セミナー|指導|教え|習得|上達|攻略|打ち?込み|練習|連絡技|バリエーション|初心者|하는\s?법|방법|꿀팁|비법|배우|요령|원리|tips|secret|fundamental|basics|variation|step by step|mistakes?|set[\s-]?ups?|entr(?:y|ies)\b|combinations?|combos?\b|counters?\b|guide|learn|improve|fix your|details?\b/i;
const NOT_JUDO_LESSON = /aikido|柔術|グラップリング|ノーギ|格闘技|プロレス|レスリング|相撲|合気道|空手|アニメ|ゲーム|筋トレ|ストレッチ|グランドスラム|インターハイ|名場面|一本集|一本勝ち|オリンピック|五輪|反則|誤審|no[\s-]?gi|wrestling|ufc|grappling/i;
export function classifySearchLesson(title) {
  const plain = title.replace(/[#＃][^\s#＃]+/g, ' ');
  if (!(TECH.test(plain) || LESSON_CUE.test(plain)) || NOT_JUDO_LESSON.test(title)) return null;
  return techniquesIn(plain).length ? classifyLesson(title) : null;
}
