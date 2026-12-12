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

## 기술 이름과 일본어 검색

기술 이름(한국어·일본어·발음)과 검색어는 `tools/rules.mjs`의 `TECHNIQUES` 한 곳에서 관리합니다. 평소 수집은 일본어 기술명을 6개씩 돌아가며 검색하고, `node tools/collect.mjs --techniques`는 전부 한 번에 검색합니다(무료 한도 하루 100회 중 37회 사용).

## 디자인

- 색과 글꼴은 `public/app.css` 맨 위에 모여 있습니다. 포인트 컬러는 `--mat`(매트 노랑) 하나입니다.
- 글꼴 Pretendard(SIL OFL 1.1)는 `public/fonts`에 들어 있습니다.
- `이전 디자인` 폴더의 파일 4개를 `public`에 덮어쓰면 예전 화면으로 돌아갑니다.
