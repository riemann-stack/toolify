/* 골든 테스트 — 양력↔음력·윤달·간지 (lib/krLunar.ts)
   기대값은 공식 발표·KASI 자료에서 옮긴 값이다(코드 출력 복사 아님).
   · 공휴일 2018~2027: 공공데이터포털 '특일 정보'(한국천문연구원) — @hyunbinseo/holidays-kr 5.2027.2 배포본에서 옮김.
     2027년은 우주항공청 「2027년도 월력요항」(공고 제2026-0078호, 2026-06-29)과 같다.
   · 윤달·간지 예: korean-lunar-calendar README(양력 2017-06-24 = 음력 2017년 윤5월 1일 · 정유년 병오월 임오일 '윤월',
     음력 1956년 1월 21일 = 양력 1956-03-03 · 병신년 경인월 기사일). 2033년 윤11월(KASI — 이른바 '2033년 문제').
   · 전수 대조: korean-lunar-calendar 0.4.0(KASI 음양력 자료, devDependency) — 양력 1900-01-31~2049-12-31 모든 날과 음력 모든 날.
   · 중국과 갈리는 날: lib/krLunar.ts KR_CN_* 주석의 출처(2027 춘절 2/6, 2023 홍콩 불탄일 5/26 등).
   실행: npx tsx --test tests/golden/lunar.test.mts */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import KoreanLunarCalendar from 'korean-lunar-calendar'
import {
  solarToLunar, lunarToSolar, leapMonth, lunarMonthDays, lunarYearDays, yearGanji, yearZodiac, monthGanji, dayGanji,
  lunarAnniversaries, leapMonthSpans, KR_CN_HOLIDAY_DIFF, KR_CN_LEAP_DIFF, LUNAR_FESTIVAL_DATE,
  LUNAR_FIRST_YEAR, LUNAR_LAST_YEAR, type SolarDate,
} from '../../lib/krLunar'
import { KOREAN_HOLIDAYS } from '../../lib/krHolidays'

const iso = (s: SolarDate | null) => (s ? `${s.y}-${String(s.m).padStart(2, '0')}-${String(s.d).padStart(2, '0')}` : 'null')
const dayNum = (s: SolarDate) => Date.UTC(s.y, s.m - 1, s.d) / 86_400_000

describe('공휴일 — 설날·부처님오신날·추석 2018~2027 (특일 정보)', () => {
  const OFFICIAL: Record<number, [string, string, string]> = {
    //     설날          부처님 오신 날   추석
    2018: ['2018-02-16', '2018-05-22', '2018-09-24'],
    2019: ['2019-02-05', '2019-05-12', '2019-09-13'],
    2020: ['2020-01-25', '2020-04-30', '2020-10-01'],
    2021: ['2021-02-12', '2021-05-19', '2021-09-21'],
    2022: ['2022-02-01', '2022-05-08', '2022-09-10'],
    2023: ['2023-01-22', '2023-05-27', '2023-09-29'],
    2024: ['2024-02-10', '2024-05-15', '2024-09-17'],
    2025: ['2025-01-29', '2025-05-05', '2025-10-06'],
    2026: ['2026-02-17', '2026-05-24', '2026-09-25'],
    2027: ['2027-02-07', '2027-05-13', '2027-09-15'],
  }
  for (const [y, [seol, buddha, chuseok]] of Object.entries(OFFICIAL).map(([k, v]) => [Number(k), v] as const)) {
    test(`${y}년`, () => {
      assert.equal(iso(lunarToSolar(y, 1, 1)), seol)
      assert.equal(iso(lunarToSolar(y, 4, 8)), buddha)
      assert.equal(iso(lunarToSolar(y, 8, 15)), chuseok)
    })
  }
})

describe('윤달', () => {
  test('2017년 윤5월 (중국은 윤6월) — README 예', () => {
    assert.deepEqual(solarToLunar(2017, 6, 24), { y: 2017, m: 5, d: 1, isLeap: true })
    assert.equal(leapMonth(2017), 5)
    assert.equal(iso(lunarToSolar(2017, 5, 1, true)), '2017-06-24')
  })
  test('2028년 윤5월 — 5월 10일과 윤5월 10일은 한 달 차이', () => {
    assert.equal(iso(lunarToSolar(2028, 5, 10)), '2028-06-02')
    assert.equal(iso(lunarToSolar(2028, 5, 10, true)), '2028-07-02')
  })
  test('2033년 윤11월 (이른바 2033년 문제)', () => {
    assert.deepEqual(solarToLunar(2033, 12, 22), { y: 2033, m: 11, d: 1, isLeap: true })
    assert.equal(leapMonth(2033), 11)
  })
  test('그해에 없는 윤달·없는 30일은 null', () => {
    assert.equal(leapMonth(2026), 0)
    assert.equal(lunarToSolar(2026, 5, 1, true), null)
    assert.equal(lunarMonthDays(2026, 1), 30)
    assert.equal(iso(lunarToSolar(2026, 1, 30)), '2026-03-18')
    assert.equal(lunarMonthDays(2027, 1), 29)
    assert.equal(lunarToSolar(2027, 1, 30), null)
  })
  test('윤달 기간 2025~2047 (가이드 표)', () => {
    const rows = leapMonthSpans(2025, 2047).map(s => `${s.year} 윤${s.month} ${iso(s.start)}~${iso(s.end)} ${s.days}`)
    assert.deepEqual(rows, [
      '2025 윤6 2025-07-25~2025-08-22 29',
      '2028 윤5 2028-06-23~2028-07-21 29',
      '2031 윤3 2031-04-22~2031-05-20 29',
      '2033 윤11 2033-12-22~2034-01-19 29',
      '2036 윤6 2036-07-23~2036-08-21 30',
      '2039 윤5 2039-06-22~2039-07-20 29',
      '2042 윤2 2042-03-22~2042-04-19 29',
      '2044 윤7 2044-08-23~2044-09-20 29',
      '2047 윤5 2047-06-23~2047-07-22 30',
    ])
  })
  test('1900~2049 윤달 55번 — 윤5월 13번, 윤9·10·11월 1번씩, 윤12·윤1월 0번 (가이드 문구)', () => {
    const count: Record<number, number> = {}
    for (const s of leapMonthSpans(LUNAR_FIRST_YEAR, LUNAR_LAST_YEAR)) count[s.month] = (count[s.month] ?? 0) + 1
    assert.deepEqual(count, { 2: 7, 3: 6, 4: 8, 5: 13, 6: 8, 7: 6, 8: 4, 9: 1, 10: 1, 11: 1 })
    assert.equal(leapMonthSpans(2021, 2049).filter(s => s.month === 4).length, 0) // 2020 윤4월 다음 윤4월은 2049년까지 없다
  })
  test('한 해 일수 354~355일, 윤달 든 해 383~385일', () => {
    for (let y = LUNAR_FIRST_YEAR; y <= LUNAR_LAST_YEAR; y++) {
      const n = lunarYearDays(y)
      assert.ok(leapMonth(y) ? n >= 383 && n <= 385 : n >= 354 && n <= 355, `${y}: ${n}`)
    }
  })
})

describe('지원 범위', () => {
  test('양력 1900-01-31 ~ 2049-12-31, 음력 2049년 12월 29일 = 양력 2050-01-22', () => {
    assert.equal(solarToLunar(1900, 1, 30), null)
    assert.deepEqual(solarToLunar(1900, 1, 31), { y: 1900, m: 1, d: 1, isLeap: false })
    assert.equal(solarToLunar(2050, 1, 1), null)
    assert.equal(solarToLunar(2026, 2, 30), null)
    assert.equal(iso(lunarToSolar(2049, 12, 29)), '2050-01-22')
    assert.equal(lunarToSolar(2049, 12, 30), null)
    assert.equal(lunarToSolar(1899, 12, 1), null)
  })
})

describe('간지·띠 (손계산 — 갑·기년 1월 = 병인월, 1970-01-01 = 신사일)', () => {
  test('세차·띠', () => {
    assert.equal(yearGanji(1984).hangul, '갑자')
    assert.equal(yearGanji(2026).hanja, '丙午')
    assert.equal(yearZodiac(2026), '말')
    assert.equal(yearGanji(2027).hangul, '정미')
    assert.equal(yearZodiac(2023), '토끼')
  })
  test('월건 — 연상기월법, 윤달은 같은 이름 평달과 같음', () => {
    assert.equal(monthGanji(2026, 1).hangul, '경인') // 병·신년 1월 = 경인
    assert.equal(monthGanji(2026, 10).hangul, '기해')
    assert.equal(monthGanji(2025, 11).hangul, '무자') // 을·경년 1월 = 무인 → 11월 무자
    assert.equal(monthGanji(2017, 5).hangul, '병오') // README: 2017 윤5월 1일 = 병오월
    assert.equal(monthGanji(1956, 1).hangul, '경인') // README: 음력 1956-01-21 = 경인월
  })
  test('일진', () => {
    assert.equal(dayGanji(1970, 1, 1).hangul, '신사')
    assert.equal(dayGanji(2017, 6, 24).hangul, '임오') // README
    assert.equal(dayGanji(1956, 3, 3).hangul, '기사') // README
    assert.equal(dayGanji(2026, 12, 3).hangul, '신해')
  })
})

describe('음력 기념일 해마다 (lunarAnniversaries)', () => {
  test('윤5월생 — 윤5월이 있는 해만 윤달, 없는 해는 평달 5월', () => {
    const r = lunarAnniversaries(5, 10, true, 2027, 3)
    assert.deepEqual(r.map(a => [a.year, iso(a.solar), a.lunar.isLeap, a.leapToRegular]), [
      [2027, iso(lunarToSolar(2027, 5, 10)), false, true],
      [2028, '2028-07-02', true, false],
      [2029, iso(lunarToSolar(2029, 5, 10)), false, true],
    ])
  })
  test('30일생 — 29일까지인 해는 29일', () => {
    const r = lunarAnniversaries(1, 30, false, 2026, 2)
    assert.deepEqual(r.map(a => [a.year, iso(a.solar), a.lunar.d, a.clamped]), [
      [2026, '2026-03-18', 30, false],
      [2027, '2027-03-07', 29, true],
    ])
  })
  test('2049년에서 끊긴다', () => {
    assert.equal(lunarAnniversaries(8, 15, false, 2045, 10).length, 5)
  })
})

describe('한국 vs 중국 음력 (lib 표)', () => {
  test('갈리는 명절은 모두 한국이 늦다 — 하루, 2012년 부처님오신날만 윤달 자리 때문에 한 달', () => {
    for (const { year, name, cn } of KR_CN_HOLIDAY_DIFF) {
      const { m, d } = LUNAR_FESTIVAL_DATE[name]
      const kr = lunarToSolar(year, m, d)!
      assert.equal(dayNum(kr) - dayNum(cn), year === 2012 ? 30 : 1, `${year} ${name}: 한국 ${iso(kr)} 중국 ${iso(cn)}`)
    }
  })
  test('발표·공개 자료로 확인되는 한국 날짜', () => {
    assert.equal(iso(lunarToSolar(2027, 1, 1)), '2027-02-07')   // 중국 춘절 2/6
    assert.equal(iso(lunarToSolar(2028, 1, 1)), '2028-01-27')   // 중국 춘절 1/26
    assert.equal(iso(lunarToSolar(2023, 4, 8)), '2023-05-27')   // 홍콩 불탄일 5/26
  })
  test('윤달이 갈리는 해 — 한국 쪽 윤달 번호', () => {
    for (const { year, kr } of KR_CN_LEAP_DIFF) assert.equal(leapMonth(year), kr)
  })
})

describe('lib/krHolidays와 같은 날 (2026~2030 설날·추석 연휴·부처님오신날)', () => {
  const shift = (s: SolarDate, n: number) => {
    const t = new Date(Date.UTC(s.y, s.m - 1, s.d + n))
    return iso({ y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() })
  }
  for (const y of Object.keys(KOREAN_HOLIDAYS).map(Number)) {
    test(`${y}년`, () => {
      const list = KOREAN_HOLIDAYS[y]
      const has = (date: string, re: RegExp) => list.some(h => h.date === date && re.test(h.name))
      const seol = lunarToSolar(y, 1, 1)!, chuseok = lunarToSolar(y, 8, 15)!
      for (const n of [-1, 0, 1]) assert.ok(has(shift(seol, n), /^설날/), `설날 ${n}`)
      for (const n of [-1, 0, 1]) assert.ok(has(shift(chuseok, n), /^추석/), `추석 ${n}`)
      assert.ok(has(iso(lunarToSolar(y, 4, 8)), /^부처님오신날$/), '부처님오신날')
    })
  }
})

describe('양력 1900-01-31 ~ 2049-12-31 전 날짜 = KASI (korean-lunar-calendar)', () => {
  test('양력 → 음력 + 세차·월건·일진', () => {
    const c = new KoreanLunarCalendar()
    let n = 0
    for (let t = Date.UTC(1900, 0, 31); t <= Date.UTC(2049, 11, 31); t += 86_400_000) {
      const dt = new Date(t), y = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1, d = dt.getUTCDate()
      assert.ok(c.setSolarDate(y, m, d))
      const k = c.getLunarCalendar(), g = c.getKoreanGapja(), r = solarToLunar(y, m, d)!
      const at = iso({ y, m, d })
      assert.deepEqual([r.y, r.m, r.d, r.isLeap], [k.year, k.month, k.day, !!k.intercalation], at)
      assert.equal(`${yearGanji(r.y).hangul}년`, g.year, at)
      assert.equal(`${monthGanji(r.y, r.m).hangul}월`, g.month, at)
      assert.equal(`${dayGanji(y, m, d).hangul}일`, g.day, at)
      n++
    }
    assert.equal(n, 54_757)
  })
  test('음력 → 양력 (모든 음력 날짜)', () => {
    const c = new KoreanLunarCalendar()
    let n = 0
    for (let y = LUNAR_FIRST_YEAR; y <= LUNAR_LAST_YEAR; y++) {
      for (let m = 1; m <= 12; m++) {
        for (const leap of leapMonth(y) === m ? [false, true] : [false]) {
          const len = lunarMonthDays(y, m, leap)
          for (let d = 1; d <= len; d++) {
            const r = lunarToSolar(y, m, d, leap)! // 음력 2049년 12월 8일부터는 양력 2050년 1월
            assert.ok(c.setLunarDate(y, m, d, leap), `${y}/${leap ? '윤' : ''}${m}/${d}`)
            const k = c.getSolarCalendar()
            assert.deepEqual([r.y, r.m, r.d], [k.year, k.month, k.day], `${y}/${leap ? '윤' : ''}${m}/${d}`)
            n++
          }
        }
      }
    }
    assert.equal(n, 54_779)
  })
})
