# judo ippon : 뉴비를 위한 영상자료실

유도 -90kg급 기술 설명과 시합 영상을 모아 보는 웹앱.

- 이 PC에서 열기: `유도90 열기.bat` 더블클릭 (검은 창을 닫으면 꺼짐)
- 웹과 휴대폰에서 열기: https://judo-ippon.github.io/judo-ippon/
- 새 영상 모으기: GitHub이 6시간마다 자동으로 찾아 목록을 고치고 앱을 다시 올린다(`.github/workflows/site.yml`). PC 앱은 그 목록을 받아 쓴다.
  - API 키는 저장소의 Secrets에 `YOUTUBE_API_KEY`로 넣는다. PC에서 직접 수집하려면 `node tools/collect.mjs`.
- 영상 빼기: `public/videos.json`에서 지우고 `excluded`에 영상 ID를 넣으면 다시 추가되지 않는다.
- 선수·체급 규칙: `tools/rules.mjs`, 시험: `node --test tools/rules.test.mjs`
- 웹에 올릴 폴더: `public` (빌드 과정 없음)

## 공통 기술

체급과 상관없는 기술 강의는 `tools/rules.mjs`의 `LESSON_CHANNELS`에 적힌 채널에서만 모읍니다. 채널을 더하거나 빼려면 이 목록을 고치면 됩니다.

## 기술 이름과 검색

기술 이름(한국어·일본어·영어·발음)과 검색어는 `tools/rules.mjs`의 `TECHNIQUES`와 `ENGLISH`에서 관리합니다. 평소 수집은 일본어와 영어 기술명을 6개씩 돌아가며 검색합니다(약 3일에 한 바퀴).

한꺼번에 모으려면 PC에서 실행한 뒤 `public/videos.json`을 커밋해 올립니다.

- `node tools/collect.mjs --all-uploads --english`: 채널들의 예전 영상 전체 + 영어 기술명 34개 검색
- `node tools/collect.mjs --techniques`: 일본어·영어 기술명 71개 검색
- 유튜브 검색은 하루 100회까지 무료이고 한국 시간 오후 5시(여름에는 4시)에 다시 채워집니다. 예전 영상 훑기는 검색 횟수를 쓰지 않습니다.

## 디자인

- 색과 글꼴은 `public/app.css` 맨 위에 모여 있습니다. 흰 바탕의 블랙 앤 화이트이고, 포인트 컬러는 쓰지 않습니다.
- 글꼴 Pretendard(SIL OFL 1.1)는 `public/fonts`에 들어 있습니다.
- 예전 화면은 `이전 디자인` 폴더에 있습니다(`검정-노랑` 폴더가 바로 전 디자인). 파일을 `public`에 덮어쓰면 돌아갑니다.
