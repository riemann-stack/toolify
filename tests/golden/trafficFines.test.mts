/* 골든 테스트 — 교통 범칙금·과태료·벌점과 누산 벌점 처분 (lib/krTrafficFines.ts, finance/traffic-fine)
   근거(국가법령정보센터 원문, 2026-12-09 확인 — 도로교통법·시행령·시행규칙 모두 2026.12.3 시행본):
   · 범칙금: 시행령 별표 8(제93조①) <개정 2025.6.2> · 보호구역 범칙금: 별표 10(제93조②) <개정 2022.7.11>
   · 과태료: 시행령 별표 6(제88조④ 본문) <개정 2025.3.18> · 보호구역 과태료: 별표 7(제88조④ 단서 — 오전 8시~오후 8시, 법 제5조·제17조③·제32조~제34조) <개정 2020.12.1>
   · 벌점·누산 처분: 시행규칙 별표 28(제91조①) <개정 2025.12.2> · 과태료 감경: 시행규칙 별표 39(제146조) <개정 2021.12.31>
   · 납부: 도로교통법 제164조(10일, 다음 20일 +20%)·제165조(즉결심판 전 +50%), 시행령 제88조⑥(과태료 60일),
           질서위반행위규제법 제24조(가산금 3%, 중가산금 매달 1천분의 12, 60개월)
   · 형사처벌 과속: 도로교통법 제154조제9호(80km/h 초과 30만원 이하 벌금·구류)·제153조②2(100km/h 초과 100만원 이하)·제151조의2제2호(100km/h 초과 3회 이상 1년 이하 징역·500만원 이하 벌금)
   기대값은 위 별표의 칸을 손으로 옮긴 것 — lib 값을 다시 읽어 맞추지 않는다. */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import * as lib from '../../lib/krTrafficFines'
import { crimeText, fineStageRows, penaltyStageRows } from '../../app/tools/finance/traffic-fine/trafficFineUtils'

type Q = Parameters<typeof lib.quoteViolation>[0]
const q = (o: Partial<Q> & Pick<Q, 'id'>) =>
  lib.quoteViolation({ vehicle: 'car', zone: 'none', zoneHours: true, band: 'to40', long: false, ...o })
/** [범칙금, 과태료, 벌점] */
const fpp = (o: Partial<Q> & Pick<Q, 'id'>) => {
  const r = q(o)
  return [r.fine, r.penalty, r.points]
}

describe('일반 도로 — 범칙금(별표 8)·과태료(별표 6)·벌점(별표 28 3.가)', () => {
  test('신호·지시 위반: 별표 8 제4호 7만·6만·4만 / 별표 6 제1호 8만·7만·5만 / 제14호 15점', () => {
    assert.deepEqual(fpp({ id: 'signal', vehicle: 'van' }), [70_000, 80_000, 15])
    assert.deepEqual(fpp({ id: 'signal', vehicle: 'car' }), [60_000, 70_000, 15])
    assert.deepEqual(fpp({ id: 'signal', vehicle: 'moto' }), [40_000, 50_000, 15])
  })
  test('속도위반 구간 — 승용: 20 이하 3만/4만/0 · 20~40 6만/7만/15 · 40~60 9만/10만/30 · 60~80 12만/13만/60', () => {
    // 별표 8 제46호·제6호·제2호·제1호 / 별표 6 제4호 라·다·나·가 / 별표 28 제15호·제9호·제3호의2(20 이하는 벌점 없음)
    assert.deepEqual(fpp({ id: 'speed', band: 'le20' }), [30_000, 40_000, 0])
    assert.deepEqual(fpp({ id: 'speed', band: 'to40' }), [60_000, 70_000, 15])
    assert.deepEqual(fpp({ id: 'speed', band: 'to60' }), [90_000, 100_000, 30])
    assert.deepEqual(fpp({ id: 'speed', band: 'to80' }), [120_000, 130_000, 60])
  })
  test('속도위반 — 승합·이륜 칸', () => {
    // 승합: 제46호 3만 · 제6호 7만 · 제2호 10만 · 제1호 13만 / 별표 6 4만·8만·11만·14만
    assert.deepEqual(fpp({ id: 'speed', band: 'le20', vehicle: 'van' }), [30_000, 40_000, 0])
    assert.deepEqual(fpp({ id: 'speed', band: 'to80', vehicle: 'van' }), [130_000, 140_000, 60])
    // 이륜: 2만·4만·6만·8만 / 3만·5만·7만·9만
    assert.deepEqual(fpp({ id: 'speed', band: 'le20', vehicle: 'moto' }), [20_000, 30_000, 0])
    assert.deepEqual(fpp({ id: 'speed', band: 'to60', vehicle: 'moto' }), [60_000, 70_000, 30])
  })
  test('80km/h 초과는 범칙금 대상 아님 — 형사처벌 + 과태료는 별표 6 제4호가목(60 초과) 한 칸, 벌점 80·100', () => {
    const a = q({ id: 'speed', band: 'to100' })
    assert.equal(a.fine, null)
    assert.equal(a.crime?.ref, '도로교통법 제154조제9호')
    assert.equal(a.penalty, 130_000)
    assert.equal(a.points, 80) // 별표 28 제3호
    const b = q({ id: 'speed', band: 'over100' })
    assert.equal(b.fine, null)
    assert.equal(b.crime?.ref, '도로교통법 제153조제2항제2호')
    assert.equal(b.penalty, 130_000)
    assert.equal(b.points, 100) // 별표 28 제1호
    assert.deepEqual(fineStageRows(a), [])
  })
  test('그 밖의 위반 — 승용 기준 범칙금·과태료·벌점', () => {
    assert.deepEqual(fpp({ id: 'center' }), [60_000, 90_000, 30])       // 별표 8 제5호 · 별표 6 제2호가목 · 제8호
    assert.deepEqual(fpp({ id: 'uturn' }), [60_000, 70_000, 0])         // 제7호 · 제4호의2가목 · 벌점 표에 없음
    assert.deepEqual(fpp({ id: 'overtake' }), [60_000, 70_000, 10])     // 제8호 · 제4호의2나목 · 제24호
    assert.deepEqual(fpp({ id: 'noOvertake' }), [60_000, 70_000, 15])   // 제9호 · 제4호의2다목 · 제16호
    assert.deepEqual(fpp({ id: 'busLane' }), [40_000, 50_000, 10])      // 제22호 · 제3호 · 제22호
    assert.deepEqual(fpp({ id: 'laneChange' }), [30_000, 40_000, 10])   // 제47호 · 제2호의3라목 · 제23호
    assert.deepEqual(fpp({ id: 'solidLine' }), [30_000, 40_000, 10])    // 제45호 · 제2호의3다목 · 제21호
    assert.deepEqual(fpp({ id: 'cutIn' }), [30_000, 40_000, 0])         // 제49호 · 제4호의3
    assert.deepEqual(fpp({ id: 'turnSignal' }), [30_000, 40_000, 0])    // 제52호 · 제2호의3마목
    assert.deepEqual(fpp({ id: 'crosswalk' }), [60_000, 70_000, 10])    // 제11호 · 제4호의5가목 · 제25호
    assert.deepEqual(fpp({ id: 'junction' }), [40_000, 50_000, 0])      // 제25호 · 제4호의4
    assert.deepEqual(fpp({ id: 'hwShoulder' }), [60_000, 90_000, 30])   // 제19호 · 제2호다목 · 제11호
    assert.deepEqual(fpp({ id: 'hwBusLane' }), [60_000, 90_000, 30])    // 제20호 · 제2호라목 · 제12호
    assert.deepEqual(fpp({ id: 'hwLane' }), [40_000, 50_000, 10])       // 제39호 · 제11호의8 · 제21호
    assert.deepEqual(fpp({ id: 'phone' }), [60_000, 70_000, 15])        // 제15호 · 제8호의2가목 · 제17호
    assert.deepEqual(fpp({ id: 'parking' }), [40_000, 40_000, 0])       // 제29호~제31호 · 제6호
    assert.deepEqual(fpp({ id: 'parking', long: true }), [40_000, 50_000, 0]) // 별표 6 비고 4: 같은 곳 2시간 이상 → 괄호 금액
    assert.deepEqual(fpp({ id: 'parking', vehicle: 'van', long: true }), [50_000, 60_000, 0])
  })
  test('과태료가 없는 위반 — 법 제160조제3항 목록 밖(law) · 표에 차종 칸 없음(row)', () => {
    const d = q({ id: 'distance' }) // 별표 8 제60호 2만 · 제23호 10점 · 제19조①은 제160조③에 없음
    assert.deepEqual([d.fine, d.penalty, d.points, d.penaltyMissing], [20_000, null, 10, 'law'])
    const hd = q({ id: 'hwDistance' }) // 별표 8 제23호 4만 · 제23호 10점
    assert.deepEqual([hd.fine, hd.penalty, hd.points, hd.penaltyMissing], [40_000, null, 10, 'law'])
    const belt = q({ id: 'seatbelt' }) // 별표 8 제56호 3만 · 벌점 없음 · 운전자 본인 미착용은 과태료 없음
    assert.deepEqual([belt.fine, belt.penalty, belt.points, belt.penaltyMissing], [30_000, null, 0, 'law'])
    const park = q({ id: 'parking', vehicle: 'moto' }) // 별표 8 제29호 3만 · 별표 6 제6호에 이륜 칸 없음
    assert.deepEqual([park.fine, park.penalty, park.penaltyMissing], [30_000, null, 'row'])
    const helmet = q({ id: 'helmet', vehicle: 'moto' }) // 별표 8 제57호 2만 · 별표 6 제10호의2 3만
    assert.deepEqual([helmet.fine, helmet.penalty, helmet.points], [20_000, 30_000, 0])
  })
  test('차종에 따라 고를 수 없는 위반 — 이륜은 고속도로 통행 불가(법 제63조)·안전띠 항목 없음, 승합·승용은 안전모 항목 없음', () => {
    assert.equal(lib.violationAllowed('hwShoulder', 'moto'), false)
    assert.equal(lib.violationAllowed('hwLane', 'moto'), false)
    assert.equal(lib.violationAllowed('seatbelt', 'moto'), false)
    assert.equal(lib.violationAllowed('helmet', 'car'), false)
    assert.equal(lib.violationAllowed('helmet', 'moto'), true)
    assert.equal(lib.violationAllowed('signal', 'moto'), true)
  })
})

describe('보호구역 오전 8시~오후 8시 — 별표 10·별표 7·별표 28 (주)4', () => {
  test('가중 시간: 8시부터 20시까지(시행령 제88조④ 단서·제93조②)', () => {
    assert.deepEqual(lib.ZONE_HOURS, { from: 8, to: 20 })
    assert.equal(lib.zoneHoursText(), '오전 8시~오후 8시')
  })
  test('신호위반 승용: 범칙금 12만(별표 10 제1호) · 과태료 13만(별표 7 제1호) · 벌점 30(제14호 15점의 2배)', () => {
    assert.deepEqual(fpp({ id: 'signal', zone: 'child' }), [120_000, 130_000, 30])
    assert.deepEqual(fpp({ id: 'signal', zone: 'senior' }), [120_000, 130_000, 30])
    assert.deepEqual(fpp({ id: 'signal', zone: 'child', vehicle: 'van' }), [130_000, 140_000, 30])
    assert.deepEqual(fpp({ id: 'signal', zone: 'child', vehicle: 'moto' }), [80_000, 90_000, 30])
  })
  test('가중 시간 밖이면 일반 도로와 같다', () => {
    assert.deepEqual(fpp({ id: 'signal', zone: 'child', zoneHours: false }), [60_000, 70_000, 15])
    assert.equal(q({ id: 'signal', zone: 'child', zoneHours: false }).zoneApplied, 'none')
  })
  test('속도위반 승용 — 범칙금 별표 10 제3호 / 과태료 별표 7 제2호 / 벌점 (주)4', () => {
    // 20 이하: 6만 / 7만 / 어린이 15점(제15호의2), 노인·장애인 0점
    assert.deepEqual(fpp({ id: 'speed', band: 'le20', zone: 'child' }), [60_000, 70_000, 15])
    assert.deepEqual(fpp({ id: 'speed', band: 'le20', zone: 'senior' }), [60_000, 70_000, 0])
    // 20~40: 9만 / 10만 / 30점(15×2) · 40~60: 12만 / 13만 / 60점(30×2) · 60~80: 15만 / 16만 / 120점(60×2)
    assert.deepEqual(fpp({ id: 'speed', band: 'to40', zone: 'child' }), [90_000, 100_000, 30])
    assert.deepEqual(fpp({ id: 'speed', band: 'to60', zone: 'child' }), [120_000, 130_000, 60])
    assert.deepEqual(fpp({ id: 'speed', band: 'to80', zone: 'child' }), [150_000, 160_000, 120])
    // 80 초과: 범칙금 없음 / 별표 7 제2호가목 16만 / (주)4가 120점
    assert.deepEqual(fpp({ id: 'speed', band: 'to100', zone: 'senior' }), [null, 160_000, 120])
    assert.deepEqual(fpp({ id: 'speed', band: 'over100', zone: 'child' }), [null, 160_000, 120])
    // 이륜 20~40: 범칙금 6만 / 과태료 7만
    assert.deepEqual(fpp({ id: 'speed', band: 'to40', zone: 'child', vehicle: 'moto' }), [60_000, 70_000, 30])
  })
  test('보행자 보호 위반: 범칙금 12만(별표 10 제2호)·벌점 20(10×2), 과태료는 별표 7에 없어 일반 7만', () => {
    assert.deepEqual(fpp({ id: 'crosswalk', zone: 'child' }), [120_000, 70_000, 20])
  })
  test('주정차: 어린이 범칙금 12만·과태료 12만(2시간 이상 13만) · 노인·장애인 8만·8만(9만) — 벌점 없음', () => {
    assert.deepEqual(fpp({ id: 'parking', zone: 'child' }), [120_000, 120_000, 0])             // 별표 10 제6호가목 · 별표 7 제3호가목
    assert.deepEqual(fpp({ id: 'parking', zone: 'child', long: true }), [120_000, 130_000, 0])
    assert.deepEqual(fpp({ id: 'parking', zone: 'senior' }), [80_000, 80_000, 0])              // 별표 10 제6호나목 · 별표 7 제3호나목
    assert.deepEqual(fpp({ id: 'parking', zone: 'senior', long: true }), [80_000, 90_000, 0])
    assert.deepEqual(fpp({ id: 'parking', zone: 'child', vehicle: 'van', long: true }), [130_000, 140_000, 0])
    assert.deepEqual(fpp({ id: 'parking', zone: 'child', vehicle: 'moto' }), [90_000, null, 0]) // 별표 10 이륜 9만 · 별표 7 이륜 칸 없음
  })
  test('보호구역 표에 없는 위반은 그대로(중앙선 침범)', () => {
    const c = q({ id: 'center', zone: 'child' })
    assert.deepEqual([c.fine, c.penalty, c.points, c.zoneApplied, c.zoneMatters], [60_000, 90_000, 30, 'none', false])
  })
})

describe('납부 단계 — 법 제164조·제165조, 별표 10 비고 5, 질서위반행위규제법 제24조, 별표 39', () => {
  test('범칙금 6만: 10일 안 60,000 · 다음 20일 안 72,000(+20%) · 즉결심판 전 90,000(+50%)', () => {
    assert.deepEqual(lib.fineStages(60_000), { onTime: 60_000, late: 72_000, court: 90_000 })
    assert.deepEqual(fineStageRows(q({ id: 'signal' })).map(r => r.value), ['60,000원', '72,000원', '90,000원'])
  })
  test('보호구역 60km/h 초과 범칙금은 가산 뒤 최대 20만원(별표 10 비고 5)', () => {
    // 승용 15만: +20% = 18만(한도 안) · +50% = 22.5만 → 20만
    const car = q({ id: 'speed', band: 'to80', zone: 'child' })
    assert.equal(car.fineCap, 200_000)
    assert.deepEqual(lib.fineStages(car.fine!, car.fineCap), { onTime: 150_000, late: 180_000, court: 200_000 })
    // 승합 16만: +20% = 19.2만 · +50% = 24만 → 20만
    const van = q({ id: 'speed', band: 'to80', zone: 'child', vehicle: 'van' })
    assert.deepEqual(lib.fineStages(van.fine!, van.fineCap), { onTime: 160_000, late: 192_000, court: 200_000 })
    // 이륜 10만: +50% = 15만(한도 안)
    const moto = q({ id: 'speed', band: 'to80', zone: 'child', vehicle: 'moto' })
    assert.deepEqual(lib.fineStages(moto.fine!, moto.fineCap), { onTime: 100_000, late: 120_000, court: 150_000 })
    // 일반 도로·다른 구간에는 한도가 없다
    assert.equal(q({ id: 'speed', band: 'to80' }).fineCap, null)
    assert.equal(q({ id: 'speed', band: 'to60', zone: 'child' }).fineCap, null)
  })
  test('과태료 7만(감경 대상 아님): 기한 뒤 72,100(+3%) · 매달 840(1천분의 12) · 60개월 뒤 122,500', () => {
    assert.deepEqual(lib.penaltyStages(70_000, false), { early: null, onTime: 70_000, late: 72_100, perMonth: 840, max: 122_500 })
    const rows = penaltyStageRows(q({ id: 'signal' }))
    assert.equal(rows[0].value, '감경 없음')
    assert.deepEqual(rows.slice(1).map(r => r.value), ['70,000원', '72,100원', '+840원'])
  })
  test('별표 39 감경(20%) 대상: 20km/h 이하 속도위반 4만 → 32,000 · 주정차 4만 → 32,000(2시간 이상 5만 → 40,000)', () => {
    assert.deepEqual(lib.penaltyStages(40_000, true), { early: 32_000, onTime: 40_000, late: 41_200, perMonth: 480, max: 70_000 })
    assert.equal(q({ id: 'speed', band: 'le20' }).reducible, true)          // 별표 39 제10호
    assert.equal(q({ id: 'speed', band: 'le20', zone: 'child' }).reducible, true) // 제9호(보호구역 7만 → 56,000)
    assert.equal(lib.penaltyStages(70_000, true).early, 56_000)
    assert.equal(q({ id: 'parking' }).reducible, true)                       // 제12호
    assert.equal(lib.penaltyStages(50_000, true).early, 40_000)
    assert.equal(q({ id: 'parking', zone: 'child' }).reducible, true)        // 제11호 12만 → 96,000
    assert.equal(lib.penaltyStages(120_000, true).early, 96_000)
    // (주)1: 표 밖의 위반은 감경하지 않는다
    assert.equal(q({ id: 'speed', band: 'to40' }).reducible, false)
    assert.equal(q({ id: 'signal' }).reducible, false)
    assert.equal(q({ id: 'helmet', vehicle: 'moto' }).reducible, false)      // 별표 6 제10호의2(고용주등)는 별표 39에 없음
  })
  test('동승자 안전띠(별표 6 제9호) 13세 미만 6만 → 48,000 · 13세 이상 3만 → 24,000(별표 39 제3호)', () => {
    assert.deepEqual(lib.PASSENGER_BELT_PENALTY, { under13: 60_000, from13: 30_000, ageCut: 13, ref: '별표 6 제9호' })
    assert.equal(lib.penaltyStages(60_000, true).early, 48_000)
    assert.equal(lib.penaltyStages(30_000, true).early, 24_000)
    assert.equal(lib.penaltyStages(lib.PASSENGER_HELMET_PENALTY.won, true).early, 16_000) // 별표 6 제10호 2만 → 별표 39 제4호 16,000
  })
})

describe('형사처벌 과속 — 도로교통법 벌칙', () => {
  test('80km/h 초과 · 100km/h 초과 · 100km/h 초과 3회 이상', () => {
    assert.equal(crimeText(lib.SPEED_CRIMES.over80), '30만원 이하의 벌금 또는 구류')
    assert.equal(crimeText(lib.SPEED_CRIMES.over100), '100만원 이하의 벌금 또는 구류')
    assert.equal(crimeText(lib.SPEED_CRIMES.over100x3), '1년 이하의 징역 또는 500만원 이하의 벌금')
    assert.equal(lib.SPEED_CRIMES.over100x3.times, 3)
  })
})

describe('누산 벌점 → 면허 정지·취소 — 시행규칙 별표 28 1. 일반기준', () => {
  const st = (o: Partial<lib.PointsInput>) => lib.pointsStatus({ y1: 0, y2: 0, y3: 0, executed: 0, pledge: 0, ...o })
  test('기준값: 취소 1년 121·2년 201·3년 271 이상, 정지 40점부터 1점 = 1일, 3년 누산', () => {
    assert.deepEqual(lib.REVOKE_THRESHOLDS.map(t => [t.years, t.points]), [[1, 121], [2, 201], [3, 271]])
    assert.equal(lib.SUSPEND_FROM, 40)
    assert.equal(lib.DAYS_PER_POINT, 1)
    assert.equal(lib.POINTS_WINDOW_YEARS, 3)
  })
  test('정지 경계: 39점은 정지 아님(벌점감경교육 뒤 19점) · 40점은 40일', () => {
    const a = st({ y1: 39 })
    assert.deepEqual([a.suspend, a.revoke, a.days, a.toSuspend, a.disposalEdu], [false, false, 0, 1, 19])
    const b = st({ y1: 40 })
    // 라.(1)(나) 20일 감경 → 20일, (다) 30일 더 → 0일(음수 없음), 라.(2) 모범운전자 2분의 1 → 20일
    assert.deepEqual([b.suspend, b.days, b.daysEdu, b.daysEduField, b.daysModel, b.disposalEdu], [true, 40, 20, 0, 20, null])
  })
  test('1년 취소 경계: 120점은 정지 120일 · 121점은 취소', () => {
    const a = st({ y1: 120 })
    assert.deepEqual([a.revoke, a.suspend, a.days, a.daysEdu, a.daysEduField, a.daysModel], [false, true, 120, 100, 70, 60])
    const b = st({ y1: 121 })
    assert.deepEqual([b.revoke, b.suspend, b.days], [true, false, 0])
    assert.deepEqual(b.windows.map(w => [w.total, w.reached]), [[121, true], [121, false], [121, false]])
  })
  test('2년 취소 경계: 1년 100 + 1~2년 전 100 = 200점은 정지 · 101이면 201점 취소', () => {
    const a = st({ y1: 100, y2: 100 })
    assert.deepEqual([a.revoke, a.suspend, a.days], [false, true, 200])
    const b = st({ y1: 100, y2: 101 })
    assert.deepEqual([b.revoke, b.windows[1].total, b.windows[1].reached], [true, 201, true])
  })
  test('3년 취소 경계: 90 + 90 + 90 = 270점은 정지 · 91이면 271점 취소', () => {
    const a = st({ y1: 90, y2: 90, y3: 90 })
    assert.deepEqual([a.revoke, a.suspend, a.days, a.windows[2].left], [false, true, 270, 1])
    const b = st({ y1: 90, y2: 90, y3: 91 })
    assert.deepEqual([b.revoke, b.windows[2].total], [true, 271])
  })
  test('처분벌점 = 누산점수 − 이미 집행된 벌점(1.가.(3)) — 취소 판단은 누산점수 그대로', () => {
    const a = st({ y1: 30, y2: 50, executed: 50 })
    assert.deepEqual([a.disposal, a.suspend, a.toSuspend, a.disposalEdu], [30, false, 10, 10])
    const b = st({ y1: 125, executed: 60 })
    assert.equal(b.revoke, true)
  })
  test('서약 특혜점수(1.나.(3)(나)): 10점 단위로 정지에만 공제, 취소에는 쓰지 않음', () => {
    assert.equal(st({ y1: 45, pledge: 10 }).suspend, false) // 처분벌점 35
    assert.equal(st({ y1: 45, pledge: 15 }).disposal, 35)   // 15 → 10점 단위로 내림
    assert.equal(st({ y1: 125, pledge: 30 }).revoke, true)
    assert.deepEqual(lib.CREDITS, { hitAndRunReport: 40, pledgePoints: 10, pledgeYears: 1 })
  })
  test('모범운전자 2분의 1 — 1일 미만은 버림(라.(3)): 45일 → 22일', () => {
    assert.equal(st({ y1: 45 }).daysModel, 22)
  })
  test('벌점 소멸(1.나.(2)): 40점 미만 · 1년 · 범칙금 미납 벌점(제7호) 60일·40점, 3년 안 2회 이상이면 누산', () => {
    assert.deepEqual(lib.EXPIRE, { under: 40, years: 1 })
    assert.deepEqual([lib.COURT_NEGLECT.days, lib.COURT_NEGLECT.points, lib.COURT_NEGLECT.countYears, lib.COURT_NEGLECT.countTimes], [60, 40, 3, 2])
    assert.deepEqual(lib.EDU_RELIEF, { points: 20, days: 20, fieldExtraDays: 30 })
    assert.equal(lib.MODEL_DRIVER_DIVISOR, 2)
  })
})

describe('2027.6.3 시행 — 무인 단속 상습 가중(법 제160조제3항 후단, 법률 제21728호)', () => {
  test('1년 안 신호·중앙선·속도·보행자 보호 위반 합산 3회 이상 → 100만원 이하 가중, 시행일 전후 판정', () => {
    const R = lib.REPEAT_CAMERA_RULE
    assert.deepEqual([R.from, R.windowYears, R.count, R.capWon], ['2027-06-03', 1, 3, 1_000_000])
    assert.deepEqual([...R.violations].sort(), ['center', 'crosswalk', 'signal', 'speed'])
    assert.equal(lib.repeatRuleActive('2027-06-02'), false)
    assert.equal(lib.repeatRuleActive('2027-06-03'), true)
  })
})
