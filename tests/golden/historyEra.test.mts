/* 골든 테스트 — 연호·연대 변환기 (app/tools/date/history-era/historyEraData.ts)
   기대값은 사료·공식 자료의 연도에서 옮긴 값이다(코드 출력 복사 아님).
   · 간지: 이름에 그해 간지가 든 사건(임진왜란·병자호란·갑오개혁·경술국치·기미독립선언 …)과 삼국사기 건국 기년
     (신라 기원전 57년 갑자·고구려 기원전 37년 갑신·백제 기원전 18년 계묘), 동국통감 단군 건국 무진년(기원전 2333년).
   · 조선 왕 기년: 조선왕조실록 연대목록(sillok.history.go.kr) — 원년·마지막 기년. 순종은 융희 기년(융희 4년 = 1910 경술국치).
   · 연호 첫 해·마지막 해: 일본 연호 개원(메이지 1868 … 레이와 2019 — 레이와는 元号を改める政令), 청 연호(광서 1875~1908, 선통 1909~1911),
     대한제국 광무 1897~1907·융희 1907~1910, 건양 1896~1897(한국민족문화대백과사전 '건양'·'광무'),
     대한민국 임시정부 기년(1919 = 대한민국 1년, 정부 수립 뒤 관보 제1호 1948-09-01 = 대한민국 30년).
   · 2026년: 단기 4359 · 불기 2570(2026 부처님오신날 보도) · 레이와 8 · 민국 115(대만 행정원 인사행정총처 달력).
   실행: npx tsx --test tests/golden/historyEra.test.mts */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  ERAS, EVENTS, JOSEON_KINGS, eraHeadline, eraToAD, erasOfYear, ganjjiName, isEraBoundary, kingToAD, searchEvents,
} from '../../app/tools/date/history-era/historyEraData'

/** 기원전 N년 → 천문학식 연도 */
const bc = (n: number) => 1 - n
const era = (id: string) => {
  const e = ERAS.find((x) => x.id === id)
  assert.ok(e, id)
  return e
}
const king = (name: string) => {
  const k = JOSEON_KINGS.find((x) => x.name === name)
  assert.ok(k, name)
  return k
}

describe('간지 — 이름에 그해 간지가 든 사건·건국 기년', () => {
  const NAMED: [number, string, string][] = [
    [bc(2333), '무진', '단군 고조선 건국(동국통감)'],
    [bc(57), '갑자', '신라 건국(삼국사기)'],
    [bc(37), '갑신', '고구려 건국(삼국사기)'],
    [bc(18), '계묘', '백제 건국(삼국사기)'],
    [1170, '경인', '무신정변(경인년)'],
    [1392, '임신', '조선 개국'],
    [1446, '병인', '훈민정음 반포(세종 28년 병인)'],
    [1453, '계유', '계유정난'],
    [1498, '무오', '무오사화'],
    [1504, '갑자', '갑자사화'],
    [1519, '기묘', '기묘사화'],
    [1545, '을사', '을사사화'],
    [1592, '임진', '임진왜란'],
    [1597, '정유', '정유재란'],
    [1627, '정묘', '정묘호란'],
    [1636, '병자', '병자호란'],
    [1801, '신유', '신유박해'],
    [1866, '병인', '병인양요'],
    [1871, '신미', '신미양요'],
    [1882, '임오', '임오군란'],
    [1884, '갑신', '갑신정변'],
    [1894, '갑오', '갑오개혁'],
    [1895, '을미', '을미사변'],
    [1905, '을사', '을사늑약'],
    [1910, '경술', '경술국치'],
    [1911, '신해', '신해혁명'],
    [1919, '기미', '기미독립선언'],
    [2026, '병오', '2026 병오년'],
  ]
  for (const [y, want, why] of NAMED) test(`${y > 0 ? y : `기원전 ${1 - y}`} = ${want} (${why})`, () => assert.equal(ganjjiName(y), want))
  test('서기 4년 = 갑자, 서기 1년 = 신유, 기원전 1년(0) = 경신 — 0년 없는 경계', () => {
    assert.equal(ganjjiName(4), '갑자')
    assert.equal(ganjjiName(1), '신유')
    assert.equal(ganjjiName(0), '경신')
  })
})

describe('조선 왕 기년 — 실록 연대목록', () => {
  // [왕, 원년(1년), 마지막 기년] — 유년칭원(즉위 이듬해 원년)이 원칙, 태조·세조·중종·인조는 즉위한 해가 원년
  const SILLOK: [string, number, number][] = [
    ['태조', 1392, 1398], ['정종', 1399, 1400], ['태종', 1401, 1418], ['세종', 1419, 1450], ['문종', 1451, 1452],
    ['단종', 1453, 1455], ['세조', 1455, 1468], ['예종', 1469, 1469], ['성종', 1470, 1494], ['연산군', 1495, 1506],
    ['중종', 1506, 1544], ['인종', 1545, 1545], ['명종', 1546, 1567], ['선조', 1568, 1608], ['광해군', 1609, 1623],
    ['인조', 1623, 1649], ['효종', 1650, 1659], ['현종', 1660, 1674], ['숙종', 1675, 1720], ['경종', 1721, 1724],
    ['영조', 1725, 1776], ['정조', 1777, 1800], ['순조', 1801, 1834], ['헌종', 1835, 1849], ['철종', 1850, 1863],
    ['고종', 1864, 1907], ['순종', 1907, 1910], // 순종: 융희 기년(실록 기년은 1908 원년)
  ]
  test('27대 모두 — 원년·마지막 기년', () => {
    assert.equal(JOSEON_KINGS.length, 27)
    for (const [n, won, end] of SILLOK) {
      const k = king(n)
      assert.equal(kingToAD(k, 1), won, `${n} 1년`)
      assert.equal(kingToAD(k, end - won + 1), end, `${n} 마지막 기년`)
      assert.equal(kingToAD(k, end - won + 2), null, `${n} 마지막 기년 다음`)
    }
  })
  test('재위가 끊기지 않고 이어진다(앞 왕의 마지막 해 = 다음 왕의 즉위 해)', () => {
    for (let i = 1; i < JOSEON_KINGS.length; i++) assert.equal(JOSEON_KINGS[i - 1].endAD, JOSEON_KINGS[i].accAD, JOSEON_KINGS[i].name)
  })
  const FAMOUS: [string, number, number, string][] = [
    ['세종', 28, 1446, '훈민정음 반포'], ['성종', 16, 1485, '경국대전 완성'], ['연산군', 10, 1504, '갑자사화'],
    ['중종', 14, 1519, '기묘사화'], ['선조', 25, 1592, '임진왜란'], ['인조', 14, 1636, '병자호란'],
    ['영조', 26, 1750, '균역법'], ['영조', 52, 1776, '영조 승하'], ['정조', 20, 1796, '수원 화성 완공'],
    ['순조', 11, 1811, '홍경래의 난'], ['고종', 13, 1876, '강화도 조약'], ['고종', 31, 1894, '갑오개혁'],
    ['순종', 4, 1910, '경술국치(융희 4년)'],
  ]
  for (const [n, yr, ad, why] of FAMOUS) test(`${n} ${yr}년 = ${ad} (${why})`, () => assert.equal(kingToAD(king(n), yr), ad))
  test('즉위한 해(유년칭원)는 즉위년 — 1450 = 세종 32년·문종 즉위년, 1545 = 인종 1년·명종 즉위년', () => {
    const j1450 = erasOfYear(1450).filter((m) => m.group === 'joseon').map((m) => m.short)
    assert.deepEqual(j1450, ['세종 32년', '문종 즉위년'])
    const j1545 = erasOfYear(1545).filter((m) => m.group === 'joseon').map((m) => m.short)
    assert.deepEqual(j1545, ['인종 1년', '명종 즉위년'])
  })
})

describe('연호 — 첫 해·마지막 해와 2026년', () => {
  // id → [1년 서기(천문학식), 마지막 해(없으면 현행 null)]
  const SPAN: Record<string, [number, number | null]> = {
    dangi: [bc(2333), null], bulgi: [bc(544), null], hwanggi: [bc(660), null],
    geonyang: [1896, 1897], gwangmu: [1897, 1907], yunghui: [1907, 1910], imjeong: [1919, 1948],
    meiji: [1868, 1912], taisho: [1912, 1926], showa: [1926, 1989], heisei: [1989, 2019], reiwa: [2019, null],
    hongwu: [1368, 1398], yongle: [1403, 1424], kangxi: [1662, 1722], qianlong: [1736, 1795],
    guangxu: [1875, 1908], xuantong: [1909, 1911], minguo: [1912, null],
  }
  test('모든 연호에 기대값이 있다', () => assert.deepEqual(ERAS.map((e) => e.id).sort(), Object.keys(SPAN).sort()))
  for (const [id, [first, last]] of Object.entries(SPAN)) {
    test(`${era(id).name} 1년 = ${first > 0 ? first : `기원전 ${1 - first}`}, 마지막 = ${last ?? '현행'}`, () => {
      const e = era(id)
      assert.equal(eraToAD(e, 1), first)
      assert.equal(e.startAD, first)
      assert.equal(e.endAD ?? null, last)
      if (last !== null) assert.equal(eraToAD(e, last - first + 2), null)
    })
  }
  const YEARS: [string, number, number, string][] = [
    ['dangi', 4359, 2026, ''], ['bulgi', 2570, 2026, ''], ['hwanggi', 2686, 2026, ''], ['reiwa', 8, 2026, ''], ['minguo', 115, 2026, '대만 달력'],
    ['showa', 64, 1989, '1월 7일까지'], ['meiji', 43, 1910, '한국 병합'], ['taisho', 8, 1919, '3·1 운동'], ['showa', 20, 1945, '광복'],
    ['minguo', 34, 1945, ''], ['xuantong', 2, 1910, ''], ['guangxu', 20, 1894, '청일전쟁'], ['meiji', 27, 1894, '청일전쟁'],
    ['geonyang', 2, 1897, '광무 개원 전'], ['imjeong', 30, 1948, '관보 제1호'], ['imjeong', 27, 1945, ''], ['dangi', 4283, 1950, '6·25'],
  ]
  for (const [id, n, ad, why] of YEARS) test(`${era(id).name} ${n}년 = ${ad}${why ? ` (${why})` : ''}`, () => assert.equal(eraToAD(era(id), n), ad))
  test('없는 해 — 선통 4년·융희 5년·건양 3년·대한민국(임정) 31년', () => {
    assert.equal(eraToAD(era('xuantong'), 4), null)
    assert.equal(eraToAD(era('yunghui'), 5), null)
    assert.equal(eraToAD(era('geonyang'), 3), null)
    assert.equal(eraToAD(era('imjeong'), 31), null)
  })
})

describe('서기 → 연호 — 결과 제목·경계 연도', () => {
  const HEAD: [number, string][] = [
    [1592, '선조 25년 · 임진년'],
    [1450, '세종 32년 · 문종 즉위년 · 경오년'],
    [1898, '고종 35년 · 무술년'], // 조선 왕 기년이 있으면 왕 기년(광무 2년은 표에)
    [1910, '순종 4년 · 경술년'],
    [1919, '대한민국 1년 · 기미년'], // 조선 왕 기년이 끝난 뒤엔 한국 연호(임시정부 기년)
    [1945, '대한민국 27년 · 을유년'],
    [1911, '단기 4244년 · 신해년'], // 한국 연호가 없는 해는 단기
    [2026, '단기 4359년 · 병오년'],
    [bc(2333), '단기 1년 · 무진년'],
  ]
  for (const [y, want] of HEAD) test(`${y > 0 ? y : `기원전 ${1 - y}`} → ${want}`, () => assert.equal(eraHeadline(y), want))
  test('1897년엔 건양 2년과 광무 1년이 함께 — 둘 다 결과 표에', () => {
    const shorts = erasOfYear(1897).filter((m) => m.group === 'korean' && !m.epoch).map((m) => m.short)
    assert.deepEqual(shorts, ['건양 2년', '광무 1년'])
  })
  test('경계 연도 — 개원·폐지·즉위가 있던 해만(단기·불기·황기의 1년은 아님)', () => {
    for (const y of [1989, 2019, 1897, 1919, 1948, 1910, 1450]) assert.equal(isEraBoundary(y), true, String(y))
    for (const y of [bc(2333), bc(544), bc(660), 2026, 1592]) assert.equal(isEraBoundary(y), false, String(y))
  })
})

describe('역사 연표 — 자료·검색', () => {
  test('연도가 오름차순이고 겹치지 않는다(목록 key)', () => {
    for (let i = 1; i < EVENTS.length; i++) assert.ok(EVENTS[i - 1][0] < EVENTS[i][0], String(EVENTS[i][0]))
  })
  const years = (q: string) => searchEvents(EVENTS, q).map(([y]) => y)
  test("'6.25'·'6-25'·'한국전쟁' → 1950·1953", () => {
    assert.deepEqual(years('6.25'), [1950, 1953])
    assert.deepEqual(years('6-25'), [1950, 1953])
    assert.deepEqual(years('한국전쟁'), [1950, 1953])
  })
  test("'3·1'·'3.1'·'삼일운동' → 1919만(1231년에 걸리지 않음)", () => {
    assert.deepEqual(years('3·1'), [1919])
    assert.deepEqual(years('3.1'), [1919])
    assert.deepEqual(years('삼일운동'), [1919])
  })
  test("연도·기원전 검색 — '1592', '기원전 2333'", () => {
    assert.deepEqual(years('1592'), [1592])
    assert.deepEqual(years('기원전 2333'), [bc(2333)])
    assert.deepEqual(years('  '), EVENTS.map(([y]) => y))
  })
})
