import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, classifyLesson, classifySearchLesson, techniqueNames, techniquesIn, eventIn } from './rules.mjs';
const type = (t, d = '2026-01-01') => classify(t, d)?.type ?? null;
test('체급이 적힌 제목', () => {
  for (const t of ['🏆 Final -90Kg | A vs B', '男子90kg級 準々決勝', '90㎏級 村尾三四郎選手', '男子 90キロ級', 'BRONZE -90 kg I X vs Y']) assert.equal(type(t), 'match', t);
});
test('다른 체급은 제외', () => {
  for (const t of ['Final -100kg', 'Ryuga TANAKA (JPN) - Winner in the -73kg', '+90kg open', '柔道 一本背負い（90kg超級）', '오픈 -81.0kg / 김종훈 vs 조준현', '190kg deadlift', 'Final -60Kg', 'MURAO helps at -66kg final']) assert.equal(type(t), null, t);
});
test('이름만 있으면 -90kg급이던 시기만', () => {
  assert.equal(type('Sherazadishvili highlights', '2020-05-01'), 'match');
  assert.equal(type('Sherazadishvili highlights', '2025-05-01'), null);
  assert.deepEqual(classify('Sanshiro MURAO takes gold', '2026-12-06').athletes, ['무라오 산시로']);
});
test('기술 설명 구분', () => {
  assert.equal(type('Judo technique for -90kg'), 'tech');
  assert.equal(type('Bekauri interview -90kg'), null);
});
test('기술 이름', () => {
  assert.deepEqual(techniquesIn('大内刈から内股'), ['허벅다리걸기', '안다리후리기']);
  assert.deepEqual(techniquesIn('Kouchi gari basics'), ['안뒤축후리기']);
  assert.deepEqual(techniquesIn('Ouchi-gari to seoi nage'), ['업어치기', '안다리후리기']);
  assert.deepEqual(techniquesIn('Final -90Kg | A vs B'), []);
});
test('대회 이름', () => {
  assert.equal(eventIn('Final -90Kg | A vs B | Tashkent Grand Slam 2026'), '타슈켄트 그랜드슬램 2026');
  assert.equal(eventIn('グランドスラム・パリ2026 90kg級'), '파리 그랜드슬램 2026');
  assert.equal(eventIn('European JUDO Championships 2026'), '유럽선수권 2026');
  assert.equal(eventIn('Bekauri top ippons'), '');
});
test('헷갈리기 쉬운 이름', () => {
  assert.deepEqual(techniquesIn('Kosoto gari'), ['발뒤축후리기']);
  assert.equal(eventIn('Ilias Iliadis (Olympic Judo Champion)'), '');
});
test('무관한 영상과 기술 영상', () => {
  for (const t of ["What's in my Bag? 유도 국가대표 김종훈", '+90kg 결승 -90kg 제패', '유도선수 김종훈 사주']) assert.equal(type(t), null, t);
  assert.equal(type('Ilias Iliadis - Eri-seoi-nage', '2012-11-01'), 'tech');
  assert.equal(type('-90kg 순식간에 허리후리기 한판'), 'match');
});
test('공통 기술 강의', () => {
  assert.equal(classifyLesson('업어치기 이것만 알면 정말 쉬워집니다').common, true);
  assert.deepEqual(classifyLesson('송대남이 말하는 한팔업어치기'), { type: 'tech', athletes: ['송대남'], common: false });
  for (const s of ['유도관 일상', '내 첫 대회 업어치기', 'Uchi mata for BJJ']) assert.equal(classifyLesson(s), null, s);
  assert.deepEqual(techniquesIn('승단필수기술 Nage-no-kata 굳히기본'), ['본']);
});
test('일본어 기술명', () => {
  const cases = { '払い腰のコツ': ['허리후리기'], '袖釣り込み腰': ['소매들어허리채기'], '釣り込み腰': ['허리채기'], '支え釣り込み足': ['발목받치기'], '払釣込足': ['무릎받치기'],
    '出足払い': ['나오는발차기'], '送り足払い': ['모두걸기'], '裏投げ': ['누우면서던지기'], '谷落とし': ['오금대떨어뜨리기'], '小外掛け': ['발뒤축걸기'],
    'Ushiro goshi': ['뒤허리안아메치기'], 'O-goshi': ['허리껴치기'], '横四方固': ['누르기'], '一本背負投': ['업어치기', '한팔업어치기'] };
  for (const [title, want] of Object.entries(cases)) assert.deepEqual(techniquesIn(title), want, title);
  for (const [ko, n] of Object.entries(techniqueNames)) assert.ok(techniquesIn(ko === '본' ? '投の形' : n.ja).includes(ko), ko);
});
test('영어 기술명', () => {
  const cases = { 'Body Drop tutorial': ['빗당겨치기'], 'One-arm shoulder throw': ['한팔업어치기'], 'Major outer reap': ['밭다리후리기'], 'Minor outer reap': ['발뒤축후리기'],
    'Sweeping hip throw': ['허리후리기'], 'Basic hip throw': ['허리껴치기'], 'Judo foot sweep timing': ['나오는발차기'], 'Judo turnovers': ['굳히기'], 'Spinning around': [] };
  for (const [title, want] of Object.entries(cases)) assert.deepEqual(techniquesIn(title), want, title);
  assert.equal(classifySearchLesson('How to do Tai Otoshi').common, true);
  assert.equal(classifySearchLesson('Tai Otoshi for BJJ tutorial'), null);
});
test('검색으로 찾은 강의', () => {
  assert.equal(classifySearchLesson('【柔道】内股のコツを解説').common, true);
  for (const s of ['内股で一本！', '柔術の払腰の入り方', 'きれいな技 #内股 #解説', '2023年 全国大会 大外刈 解説']) assert.equal(classifySearchLesson(s), null, s);
});
