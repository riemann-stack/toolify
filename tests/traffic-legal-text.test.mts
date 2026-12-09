/* 교통 과태료·범칙금·벌점 계산기 — 문구 속 법정 수치의 단일 소스(lib/krTrafficFines) 연결 회귀 테스트 (node:test)
   실행: npx tsx --test tests/traffic-legal-text.test.mts
   - 페이지·계산기·문구 조각 파일에 지금의 lib 값(시행령 별표 6·7·8·10 금액, 시행규칙 별표 28 벌점·처분 기준, 별표 39 감경율,
     법 제164조·제165조와 질서위반행위규제법 제24조의 기한·가산 비율, 보호구역 시간, 과속 형사처벌 구간)을 손으로 다시 치지 않는다 —
     법이 바뀌면 lib 한 파일만 고치게. 금지 문구도 lib 값으로 만든다.
   - 예시 문장의 계산 결과(신호위반 범칙금 가산 뒤 금액 등)도 lib 함수로 만들어 금지한다. (2026-12-09) */
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { noHandTyped, wonForms } from './legalText.mjs'
import * as T from '../lib/krTrafficFines'
import * as U from '../app/tools/finance/traffic-fine/trafficFineUtils'

const FILES = [
  'app/tools/finance/traffic-fine/page.tsx',
  'app/tools/finance/traffic-fine/TrafficFineClient.tsx',
  'app/tools/finance/traffic-fine/trafficFineUtils.ts',
]

/* ── lib의 법정 수치 모으기 ── */
const won3 = (w: T.Won3 | null | undefined) => (w ? w.filter((n): n is number => n !== null) : [])
const ruleAmounts = Object.values(T.RULES).flatMap(r => [
  ...won3(r.fine), ...won3(r.penalty), ...won3(r.penaltyLong),
  ...(r.fineZone ? [...won3(r.fineZone.child), ...won3(r.fineZone.senior)] : []),
  ...(r.penaltyZone ? [...won3(r.penaltyZone.child), ...won3(r.penaltyZone.senior)] : []),
  ...(r.penaltyZoneLong ? [...won3(r.penaltyZoneLong.child), ...won3(r.penaltyZoneLong.senior)] : []),
])
const speedAmounts = [T.SPEED_FINE, T.SPEED_FINE_ZONE, T.SPEED_PENALTY, T.SPEED_PENALTY_ZONE].flatMap(t => Object.values(t).flatMap(won3))
const crimeAmounts = [...Object.values(T.SPEED_CRIMES).map(c => c.fineWonMax), T.CENTERLINE_CRIME.fineWonMax]
/** 예시 문장에 나오는 계산 결과 — 승용 신호위반 범칙금 가산·과태료 가산, 20km/h 이하 과태료 감경 */
const sig = T.quoteViolation({ id: 'signal', vehicle: 'car', zone: 'none', zoneHours: true, band: 'to40', long: false })
const le20 = T.quoteViolation({ id: 'speed', vehicle: 'car', zone: 'none', zoneHours: true, band: 'le20', long: false })
const sigFine = T.fineStages(sig.fine!)
const sigPen = T.penaltyStages(sig.penalty!, false)
const le20Pen = T.penaltyStages(le20.penalty!, true)
const derived = [sigFine.late, sigFine.court, sigPen.late, sigPen.perMonth, le20Pen.early!]
const AMOUNTS = [...new Set([
  ...ruleAmounts, ...speedAmounts, ...crimeAmounts, ...derived,
  T.ZONE_SPEED_FINE_CAP, T.PASSENGER_BELT_PENALTY.under13, T.PASSENGER_BELT_PENALTY.from13, T.PASSENGER_HELMET_PENALTY.won,
  T.REPEAT_CAMERA_RULE.capWon,
])]

const POINTS = [...new Set([
  ...Object.values(T.SPEED_POINTS), ...Object.values(T.SPEED_POINTS_ZONE.child), ...Object.values(T.SPEED_POINTS_ZONE.senior),
  ...Object.values(T.RULES).flatMap(r => [r.points, r.pointsZone ?? 0]),
  T.ZONE_POINTS_FIXED, T.SUSPEND_FROM, ...T.REVOKE_THRESHOLDS.map(t => t.points), T.COURT_NEGLECT.points,
  T.CREDITS.hitAndRunReport, T.CREDITS.pledgePoints, T.EDU_RELIEF.points, T.EXPIRE.under,
].filter(n => n > 0))]

const F = T.FINE_PAYMENT, P = T.PENALTY_PAYMENT
const DAYS = [...new Set([F.dueDays, F.lateDays, P.opinionMinDays, P.dueDays, T.COURT_NEGLECT.days, T.EDU_RELIEF.days, T.EDU_RELIEF.fieldExtraDays, T.DAYS_PER_POINT])]
const PCTS = [...new Set([F.latePct, F.courtPct, P.reducePct, P.latePct])]
const YEARS = [...new Set([T.POINTS_WINDOW_YEARS, T.EXPIRE.years, T.CREDITS.pledgeYears, T.COURT_NEGLECT.countYears,
  T.REPEAT_CAMERA_RULE.windowYears, ...T.REVOKE_THRESHOLDS.map(t => t.years), ...Object.values(T.SPEED_CRIMES).map(c => c.prisonYears ?? 0)].filter(n => n > 0))]
const KMH = [...new Set(T.SPEED_BANDS.flatMap(b => [b.lo, b.hi ?? 0]).filter(n => n > 0))]
const TIMES = [...new Set([T.REPEAT_CAMERA_RULE.count, T.COURT_NEGLECT.countTimes, ...Object.values(T.SPEED_CRIMES).map(c => c.times).filter(n => n > 1)])]
const h12 = (n: number) => (n < 12 ? `오전 ${n}시` : `오후 ${n - 12}시`)

const BAD = [
  ...AMOUNTS.flatMap(wonForms),
  ...POINTS.flatMap(n => [`${n}점`, `${n} 점`]),
  ...DAYS.flatMap(n => [`${n}일`, `${n} 일`]),
  ...PCTS.flatMap(n => [`${n}%`, `${n} %`]),
  U.permilleText(P.monthlyPermille), `1천분의 ${P.monthlyPermille}`, `${P.monthlyMaxMonths}개월`,
  ...YEARS.flatMap(n => [`${n}년`, `${n} 년`]),
  ...KMH.flatMap(n => [`${n}km`, `${n} km`, `${n}㎞`, `시속 ${n}`]),
  ...TIMES.flatMap(n => [`${n}회`, `${n}번`]),
  h12(T.ZONE_HOURS.from), h12(T.ZONE_HOURS.to), `${T.ZONE_HOURS.from}시`, `${T.ZONE_HOURS.to}시`,
  `${T.PASSENGER_BELT_PENALTY.ageCut}세`, `${T.PARKING_LONG_HOURS}시간`,
  `${T.ZONE_POINTS_MULTIPLIER}배`, `${T.MODEL_DRIVER_DIVISOR}분의 1`,
]

describe('lib 값 — 교통 범칙금·과태료·벌점(lib/krTrafficFines)', () => {
  test('납부 기한·가산 — 범칙금 10일·다음 20일 +20%·즉결심판 전 +50% / 과태료 의견 10일 이상·감경 20%·60일·가산 3%·매달 1천분의 12·60개월', () => {
    assert.deepEqual({ ...F }, { dueDays: 10, lateDays: 20, latePct: 20, courtPct: 50 })
    assert.deepEqual({ ...P }, { opinionMinDays: 10, reducePct: 20, dueDays: 60, latePct: 3, monthlyPermille: 12, monthlyMaxMonths: 60 })
  })
  test('보호구역 시간·주정차 2시간·동승자 13세·보호구역 벌점 120점·2배·과속 범칙금 상한 20만', () => {
    assert.deepEqual([T.ZONE_HOURS.from, T.ZONE_HOURS.to, T.PARKING_LONG_HOURS, T.PASSENGER_BELT_PENALTY.ageCut], [8, 20, 2, 13])
    assert.deepEqual([T.ZONE_POINTS_FIXED, T.ZONE_POINTS_MULTIPLIER, T.ZONE_SPEED_FINE_CAP], [120, 2, 200_000])
  })
  test('문구 조각 — 시간·취소 기준·납부 단계 이름·형사처벌·감경', () => {
    assert.equal(U.ZONE_HOURS_TEXT, '오전 8시~오후 8시')
    assert.equal(U.REVOKE_TEXT, '1년 121점 · 2년 201점 · 3년 271점')
    assert.deepEqual(U.WINDOW_LABELS, ['최근 1년', '1~2년 전', '2~3년 전'])
    assert.deepEqual({ ...U.FINE_STAGE_LABELS }, { onTime: '통고서 받고 10일 안', late: '그 뒤 20일 안 (+20%)', court: '즉결심판 전까지 (+50%)' })
    assert.deepEqual({ ...U.PENALTY_STAGE_LABELS }, {
      early: '의견 제출 기한 안 자진납부 (−20%)', onTime: '고지서 받고 60일 안', late: '기한을 넘기면 (+3%)', perMonth: '그 뒤 매달 (+1.2%, 최대 60개월)',
    })
    assert.deepEqual([U.CRIME_80, U.CRIME_100, U.CRIME_100X3, U.CRIME_CENTER], [
      '30만원 이하의 벌금 또는 구류', '100만원 이하의 벌금 또는 구류', '1년 이하의 징역 또는 500만원 이하의 벌금', '100만원 이하의 벌금 또는 구류',
    ])
    assert.equal(U.ZONE_FINE_CAP_TEXT, '20만 원')
    assert.deepEqual(U.ZONE_POINTS_TEXT, { fixed: '120점', multiplier: '2배' })
    assert.equal(U.EXPIRE_TEXT, '처분벌점이 40점 미만이면 마지막 위반·사고일부터 1년 동안 위반·사고가 없을 때 사라집니다')
    assert.equal(U.COURT_TEXT, '범칙금을 끝내 안 내고 납부기간 만료일부터 60일이 지나도록 즉결심판을 받지 않으면 벌점 40점이 매겨져 면허가 정지될 수 있습니다')
    assert.match(U.COURT_COUNT_TEXT, /지난 3년 동안 .* 2회 이상/)
    assert.match(U.PLEDGE_TEXT, /^무위반·무사고 서약을 1년 지키면 10점씩/)
  })
  test('2027.6.3 상습 가중 안내 — 시행 전·뒤 문구를 날짜로 가른다', () => {
    const before = U.repeatRuleText('2026-12-09')
    const after = U.repeatRuleText('2027-06-03')
    assert.match(before, /^2027년 6월 3일부터 첫 과태료 처분을 받은 날부터 1년 안에 .* 3회 이상이면 100만원 이하에서/)
    assert.match(before, /가중 금액은 시행령으로 정해질 예정입니다\.$/)
    assert.doesNotMatch(after, /2027년 6월 3일부터/)
    assert.match(after, /가중 금액표는 이 계산기에 아직 반영하지 않았습니다\.$/)
  })
})

describe('손으로 다시 친 법정 수치 없음 — 교통 과태료·범칙금·벌점', () => {
  test('금지 목록이 lib 값을 모두 담는다', () => {
    for (const must of ['6만원', '13만 원', '20만', '72,000원', '15점', '121점', '271점', '10일', '60일', '20%', '50%', '3%', '1.2%', '60개월',
      '20km', '80km', '100km', '오전 8시', '오후 8시', '13세', '2시간', '2배', '3회', '3년', '2분의 1']) {
      assert.ok(BAD.includes(must), must)
    }
  })
  noHandTyped(FILES, BAD)
})
