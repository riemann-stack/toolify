/* 군대 전역일 계산기 — app/tools/date/military/militaryUtils.ts 검산 (node:test)
   실행: npx tsx --test tests/military.test.mts
   근거
   · 「병역법 시행령」 제27조제1항: 복무기간은 입영일부터 기산(초일 산입)
   · 「행정기본법」 제6조제1항 → 「민법」 준용. 「민법」 제160조②: 해당일의 전일 만료 / ③: 해당일이 없으면 그 달의 말일
   · 「군인사법 시행규칙」 제32조제2항: 일병 2개월·상병 +6개월·병장 +6개월(누적 2·8·14개월), 병 진급은 매월 1일
     (현행 국방부령 제1217호 2026-08-04 시행 — 제32조의 마지막 개정은 제1191호 2025-10-24)
   · 국방개혁 2.0: 2020-06-15 입영자부터 육군·해병대 18개월(2021-12-14 전역) */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  SERVICE_TYPES, RANK_MONTHS,
  daysInMonth, addDays, diffDays, parseYmd, monthsBefore,
  dischargeDate, promotionDate, ddayLabel, servedLongerThanNow,
} from '../../app/tools/date/military/militaryUtils'

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const D = (s: string) => parseYmd(s)
const end = (s: string, months: number) => iso(dischargeDate(D(s), months))
const totalDays = (s: string, months: number) => diffDays(dischargeDate(D(s), months), D(s)) + 1

/* 독립 구현 — 민법 §160을 정수 연산으로(Date 없이) */
const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
const dim = (y: number, m: number) => [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]
function civilEnd(y: number, m: number, d: number, months: number): string {
  const total = (m - 1) + months
  const ty = y + Math.floor(total / 12), tm = (total % 12) + 1
  let r: [number, number, number]
  if (d > dim(ty, tm)) r = [ty, tm, dim(ty, tm)]                          // ③ 해당일 없음 → 그 달 말일
  else if (d > 1) r = [ty, tm, d - 1]                                     // ② 해당일의 전일
  else r = tm > 1 ? [ty, tm - 1, dim(ty, tm - 1)] : [ty - 1, 12, 31]      // ② 1일이면 전월 말일
  return `${r[0]}-${pad(r[1])}-${pad(r[2])}`
}

describe('전역일 — 민법 §160 (초일 산입)', () => {
  test('해당일이 있으면 그 전일', () => {
    assert.equal(end('2026-01-15', 18), '2027-07-14')       // 페이지 예시
    assert.equal(end('2026-01-01', 18), '2027-06-30')       // 1일 입대 → 전월 말일
    assert.equal(end('2026-03-01', 18), '2027-08-31')
    assert.equal(end('2026-08-29', 18), '2028-02-28')       // 2028-02-29가 있으니 그 전일
  })
  test('해당일이 없으면(월말 입영) 그 달의 말일 — 1일을 더 빼지 않는다', () => {
    assert.equal(end('2025-08-31', 18), '2027-02-28')
    assert.equal(end('2026-08-31', 18), '2028-02-29')       // 윤년
    assert.equal(end('2028-02-29', 36), '2031-02-28')
    assert.equal(end('2026-12-31', 21), '2028-09-30')
  })
  test('국방부 발표 사례와 같다', () => {
    assert.equal(end('2020-06-15', 18), '2021-12-14')       // 18개월 첫 적용 입영자
    assert.equal(end('2017-01-03', 21), '2018-10-02')       // 단축 전 21개월 원래 전역일
  })
  test('2015~2032 모든 입대일 × 복무 개월 — 독립 구현과 같다', () => {
    let n = 0
    for (let y = 2015; y <= 2032; y++) for (let m = 1; m <= 12; m++) for (let d = 1; d <= daysInMonth(y, m); d++) {
      for (const mo of [18, 20, 21, 23, 34, 36]) {
        const got = iso(dischargeDate(new Date(y, m - 1, d), mo))
        const exp = civilEnd(y, m, d, mo)
        if (got !== exp) assert.fail(`${y}-${pad(m)}-${pad(d)} +${mo}개월: ${got} ≠ ${exp}`)
        n++
      }
    }
    assert.ok(n > 39000)
  })
  test('총 복무 일수(입대일·전역일 포함) — 페이지 표의 범위와 같다', () => {
    const range = (mo: number) => {
      let lo = Infinity, hi = -Infinity
      for (let i = 0; i < 366 * 8; i++) {
        const e = addDays(new Date(2024, 0, 1), i)
        const t = diffDays(dischargeDate(e, mo), e) + 1
        lo = Math.min(lo, t); hi = Math.max(hi, t)
      }
      return [lo, hi]
    }
    assert.deepEqual(range(18), [546, 550])
    assert.deepEqual(range(20), [607, 611])
    assert.deepEqual(range(21), [638, 642])
    assert.deepEqual(range(23), [699, 703])
    assert.deepEqual(range(34), [1033, 1037])
    assert.deepEqual(range(36), [1095, 1096])
    assert.equal(totalDays('2026-01-15', 18), 546)
  })
})

describe('진급일 — 최저복무기간 뒤 첫 매월 1일', () => {
  const promo = (s: string) => RANK_MONTHS.map(r => iso(promotionDate(D(s), r.months)))
  test('누적 2·8·14개월', () => {
    assert.deepEqual(RANK_MONTHS.map(r => r.months), [2, 8, 14])
  })
  test('1일 입대는 그대로, 2일 이후는 다음 1일 (페이지 예시)', () => {
    assert.equal(promo('2026-05-01')[0], '2026-07-01')
    assert.equal(promo('2026-05-02')[0], '2026-08-01')
    assert.deepEqual(promo('2026-03-15'), ['2026-06-01', '2026-12-01', '2027-06-01'])
    assert.equal(promo('2026-12-31')[0], '2027-03-01')
    assert.equal(promo('2027-01-01')[0], '2027-03-01')
  })
})

describe('빠른 입대일 — n개월 전은 달력 기준', () => {
  test('같은 날, 그 날이 없으면 말일', () => {
    assert.equal(iso(monthsBefore(D('2026-12-03'), 6)), '2026-06-03')   // 180일 전(06-06)이 아니다
    assert.equal(iso(monthsBefore(D('2026-12-03'), 1)), '2026-11-03')
    assert.equal(iso(monthsBefore(D('2026-12-03'), 12)), '2025-12-03')
    assert.equal(iso(monthsBefore(D('2026-03-31'), 1)), '2026-02-28')
    assert.equal(iso(monthsBefore(D('2028-03-31'), 1)), '2028-02-29')
    assert.equal(iso(monthsBefore(D('2026-12-31'), 6)), '2026-06-30')
    assert.equal(iso(monthsBefore(D('2026-01-15'), 1)), '2025-12-15')
  })
  test('parseYmd는 기기 로컬 0시', () => {
    const d = D('2026-12-03')
    assert.deepEqual([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()], [2026, 11, 3, 0])
  })
})

describe('D-day 표기 하나 (히어로·카드·복사·공유)', () => {
  test('남은 날 D-N · 당일 D-DAY · 지난 뒤 D+N', () => {
    assert.equal(ddayLabel(100), 'D-100')
    assert.equal(ddayLabel(1), 'D-1')
    assert.equal(ddayLabel(0), 'D-DAY')
    assert.equal(ddayLabel(-3), 'D+3')
  })
  test('D-100 카드 날짜 = 전역일 − 100 → 그날 히어로도 D-100', () => {
    const e = D('2026-01-15'), dis = dischargeDate(e, 18)
    assert.equal(ddayLabel(diffDays(dis, addDays(dis, -100))), 'D-100')
  })
})

describe('단계적 단축 전·중 입대자 안내 (육군·해병대 2020-06-14 이전)', () => {
  test('경계', () => {
    assert.equal(servedLongerThanNow('army', D('2020-06-14')), true)
    assert.equal(servedLongerThanNow('army', D('2020-06-15')), false)
    assert.equal(servedLongerThanNow('marine', D('2019-01-01')), true)
    assert.equal(servedLongerThanNow('army', D('2016-12-01')), true)    // 단축 전 21개월
  })
  test('다른 복무 형태에는 띄우지 않는다(일정이 달라 넣지 않음)', () => {
    for (const id of ['navy', 'airforce', 'social', 'reserve', 'custom']) assert.equal(servedLongerThanNow(id, D('2019-01-01')), false)
  })
})

describe('복무 형태 표 (병무청 병역이행안내, 2026년 7월 확인)', () => {
  test('개월 수·종료 용어', () => {
    const m = Object.fromEntries(SERVICE_TYPES.map(t => [t.id, [t.months, t.endTerm]]))
    assert.deepEqual(m, {
      army: [18, '전역'], marine: [18, '전역'], reserve: [18, '전역'], navy: [20, '전역'], airforce: [21, '전역'],
      social: [21, '소집해제'], 'industrial-supplement': [23, '복무만료'], 'industrial-active': [34, '복무만료'],
      research: [36, '복무만료'], alternative: [36, '소집해제'],
    })
  })
  test('계급(진급)은 현역·상근예비역만', () => {
    assert.deepEqual(SERVICE_TYPES.filter(t => t.ranked).map(t => t.id), ['army', 'marine', 'reserve', 'navy', 'airforce'])
  })
})
