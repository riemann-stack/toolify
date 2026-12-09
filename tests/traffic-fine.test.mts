/* 교통 과태료·범칙금·벌점 계산기 — 문구 조각·표 데이터·결과 판정 (app/tools/finance/traffic-fine/trafficFineUtils.ts)
   실행: npx tsx --test tests/traffic-fine.test.mts
   법정 금액·벌점 자체는 tests/golden/trafficFines.test.mts가, 손으로 친 숫자는 tests/traffic-legal-text.test.mts가 본다.
   여기서는 표의 모양(빠진 칸·구간 연속), 화면 문구의 분기, 결과 이름표(레일·보관함이 읽는 글자)를 확인한다. */
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../lib/krTrafficFines'
import * as U from '../app/tools/finance/traffic-fine/trafficFineUtils'

type Q = T.QuoteInput
const input = (o: Partial<Q> & Pick<Q, 'id'>): Q => ({ vehicle: 'car', zone: 'none', zoneHours: true, band: 'to40', long: false, ...o })
const quote = (o: Partial<Q> & Pick<Q, 'id'>) => T.quoteViolation(input(o))
const notes = (o: Partial<Q> & Pick<Q, 'id'>, today = '2026-12-09') => U.quoteNotes(input(o), quote(o), today).map(n => n.text)

describe('표 데이터의 모양', () => {
  test('속도 구간은 0부터 빈틈없이 이어지고 마지막만 위가 열려 있다', () => {
    T.SPEED_BANDS.forEach((b, i) => {
      if (i === 0) assert.equal(b.lo, 0)
      else assert.equal(b.lo, T.SPEED_BANDS[i - 1].hi)
      if (i === T.SPEED_BANDS.length - 1) assert.equal(b.hi, null)
      else assert.ok(b.hi !== null && b.hi > b.lo)
    })
  })
  test('위반 목록과 규칙 표가 맞물린다 — 속도위반 밖의 위반마다 RULES가 있고 묶음도 정해져 있다', () => {
    for (const v of T.VIOLATIONS) {
      if (v.id !== 'speed') assert.ok(T.RULES[v.id as Exclude<T.ViolationId, 'speed'>], v.id)
      assert.ok(T.VIOLATION_GROUPS.includes(v.group), v.id)
    }
    assert.equal(new Set(T.VIOLATIONS.map(v => v.id)).size, T.VIOLATIONS.length)
    assert.equal(Object.keys(T.RULES).length, T.VIOLATIONS.length - 1)
  })
  test('보호구역 금액·벌점은 일반 도로보다 작지 않다(가중이지 감경이 아님)', () => {
    for (const v of T.VIOLATIONS) {
      for (const veh of T.VEHICLE_CLASSES) {
        if (!T.violationAllowed(v.id, veh.id)) continue
        const bands = v.id === 'speed' ? T.SPEED_BANDS.map(b => b.id) : (['to40'] as T.SpeedBand[])
        for (const band of bands) for (const zone of ['child', 'senior'] as const) for (const long of [false, true]) {
          const base = quote({ id: v.id, vehicle: veh.id, band, long })
          const z = quote({ id: v.id, vehicle: veh.id, band, long, zone })
          const k = `${v.id}/${veh.id}/${band}/${zone}/${long}`
          if (base.fine !== null && z.fine !== null) assert.ok(z.fine >= base.fine, k)
          if (base.penalty !== null && z.penalty !== null) assert.ok(z.penalty >= base.penalty, k)
          assert.ok(z.points >= base.points, k)
        }
      }
    }
  })
  test('범칙금이 없는 경우는 80km/h 넘는 과속뿐 — 그때는 형사처벌 조항이 붙는다', () => {
    for (const v of T.VIOLATIONS) for (const veh of T.VEHICLE_CLASSES) for (const b of T.SPEED_BANDS) {
      if (!T.violationAllowed(v.id, veh.id)) continue
      const q = quote({ id: v.id, vehicle: veh.id, band: b.id })
      const crime = v.id === 'speed' && (b.id === 'to100' || b.id === 'over100')
      assert.equal(q.fine === null, crime, `${v.id}/${veh.id}/${b.id}`)
      assert.equal(q.crime !== null, crime, `${v.id}/${veh.id}/${b.id}`)
    }
  })
})

describe('글자 조각', () => {
  test('금액 글자 — 만 원 단위와 아닌 것', () => {
    assert.equal(U.amountText(60_000), '6만 원')
    assert.equal(U.amountText(72_000), '72,000원')
    assert.equal(U.amountText(1_000_000), '100만 원')
    assert.equal(U.manCell(130_000), '13만')
    assert.equal(U.manCell(72_100), '72,100')
    assert.equal(U.manCell(null), '—')
    assert.equal(U.triText([70_000, 60_000, 40_000]), '7만·6만·4만')
    assert.equal(U.triText([60_000, 50_000, null]), '6만·5만·—')
    assert.equal(U.pointsCell(0), '없음')
    assert.equal(U.pointsCell(15), '15점')
    assert.equal(U.permilleText(12), '1.2%')
  })
  test('위반 이름 — 속도위반은 구간까지, 장소는 보호구역일 때 시간까지', () => {
    assert.equal(U.quoteTitle('speed', 'to40'), '속도위반 20km/h 초과 40km/h 이하')
    assert.equal(U.quoteTitle('speed', 'over100'), '속도위반 100km/h 초과')
    assert.equal(U.quoteTitle('signal', 'to40'), '신호·지시 위반')
    assert.equal(U.placeText('none', false), '일반 도로')
    assert.equal(U.placeText('child', true), '어린이보호구역 · 오전 8시~오후 8시')
    assert.equal(U.placeText('senior', false), '노인·장애인보호구역 · 그 밖의 시간')
  })
  test('결과 이름표(레일 미니 결과·보관함이 읽는 글자) — 숫자 없이 짧게', () => {
    for (const v of T.VIOLATIONS) {
      const t = U.shortTitle(v.id)
      assert.ok(t && !/\d/.test(t), v.id)
      assert.ok(`${t} 범칙금`.length <= 20, `${v.id}: ${t}`)
    }
  })
  test('차종별 고를 수 있는 위반 — 이륜은 고속도로·안전띠 빼고 안전모 넣고, 승용·승합은 그 반대', () => {
    const moto = U.allowedViolations('moto').map(v => v.id)
    assert.ok(!moto.some(id => id.startsWith('hw')))
    assert.ok(!moto.includes('seatbelt') && moto.includes('helmet'))
    for (const veh of ['car', 'van'] as const) {
      const ids = U.allowedViolations(veh).map(v => v.id)
      assert.ok(ids.includes('hwShoulder') && ids.includes('seatbelt') && !ids.includes('helmet'), veh)
    }
  })
})

describe('결과 한 줄 비교(verdictText)', () => {
  test('과태료가 더 많고 범칙금에 벌점이 붙는 흔한 경우', () => {
    assert.equal(U.verdictText(quote({ id: 'signal' })), '과태료가 1만 원 더 많지만, 범칙금을 내면 벌점 15점이 쌓입니다.')
  })
  test('벌점이 없으면 범칙금 쪽이 적다고만 말한다', () => {
    assert.equal(U.verdictText(quote({ id: 'uturn' })), '벌점이 없는 위반이라 범칙금 쪽이 1만 원 적습니다.')
  })
  test('보호구역 보행자 보호 위반은 범칙금이 더 많다', () => {
    assert.equal(U.verdictText(quote({ id: 'crosswalk', zone: 'child' })), '여기서는 범칙금이 5만 원 더 많고 벌점 20점도 붙습니다.')
  })
  test('주정차 승용은 금액이 같고 벌점도 없다', () => {
    assert.equal(U.verdictText(quote({ id: 'parking' })), '금액이 같고 벌점도 없습니다.')
  })
  test('과태료가 없는 위반(법 제160조제3항 밖)과 차종 칸이 없는 표', () => {
    assert.match(U.verdictText(quote({ id: 'distance' })), /^무인 단속 과태료가 없는 위반/)
    assert.match(U.verdictText(quote({ id: 'parking', vehicle: 'moto' })), /^과태료 표에 이 차종 칸이 없어/)
  })
  test('80km/h 넘는 과속은 형사처벌 안내와 벌점', () => {
    assert.equal(U.verdictText(quote({ id: 'speed', band: 'to100' })), '범칙금으로 끝나지 않는 과속입니다 — 운전한 사람은 형사처벌 대상이고 벌점 80점이 매겨집니다.')
  })
})

describe('납부 단계 줄', () => {
  test('보호구역 60km/h 초과 승합 — 즉결심판 전 금액이 상한에 걸리면 그 줄에 근거를 단다', () => {
    const rows = U.fineStageRows(quote({ id: 'speed', band: 'to80', zone: 'child', vehicle: 'van' }))
    assert.deepEqual(rows.map(r => r.value), ['160,000원', '192,000원', '200,000원'])
    assert.equal(rows[2].note, '가산 뒤 최대 20만 원(별표 10 비고 5)')
    assert.equal(rows[1].note, undefined)
  })
  test('상한에 걸리지 않으면(이륜 10만) 근거 줄도 없다', () => {
    const rows = U.fineStageRows(quote({ id: 'speed', band: 'to80', zone: 'child', vehicle: 'moto' }))
    assert.equal(rows[2].note, undefined)
  })
  test('감경 대상 과태료는 첫 줄이 감경 금액, 아니면 감경 없음', () => {
    assert.deepEqual(U.penaltyStageRows(quote({ id: 'speed', band: 'le20' })).map(r => r.value), ['32,000원', '40,000원', '41,200원', '+480원'])
    assert.equal(U.penaltyStageRows(quote({ id: 'phone' }))[0].value, '감경 없음')
    assert.deepEqual(U.penaltyStageRows(quote({ id: 'distance' })), [])
  })
})

describe('결과 아래 안내(quoteNotes)', () => {
  test('보호구역 시간 밖이면 일반 도로 기준이라고 알린다', () => {
    assert.ok(notes({ id: 'signal', zone: 'child', zoneHours: false }).some(t => t.startsWith('보호구역의 무거운 금액·벌점은 오전 8시~오후 8시에만')))
  })
  test('보호구역 표에 없는 위반은 그 사실을 알린다', () => {
    assert.ok(notes({ id: 'phone', zone: 'senior' }).some(t => t.includes('보호구역 표(시행령 별표 7·10)에 없어 노인·장애인보호구역에서도')))
  })
  test('노인·장애인보호구역 20km/h 이하 과속 — 벌점 규정은 어린이보호구역에만', () => {
    assert.ok(notes({ id: 'speed', band: 'le20', zone: 'senior' }).some(t => t.includes('어린이보호구역에만 있습니다')))
    assert.ok(!notes({ id: 'speed', band: 'le20', zone: 'child' }).some(t => t.includes('어린이보호구역에만 있습니다')))
  })
  test('80·100km/h 초과 과속 — 형사처벌 조문과 과태료 한 칸 안내', () => {
    const a = notes({ id: 'speed', band: 'to100' })
    assert.ok(a.some(t => t.includes('30만원 이하의 벌금 또는 구류(도로교통법 제154조제9호)')))
    assert.ok(a.some(t => t.includes("'60km/h 초과' 한 칸 금액")))
    const b = notes({ id: 'speed', band: 'over100' })
    assert.ok(b.some(t => t.includes('100만원 이하의 벌금 또는 구류(도로교통법 제153조제2항제2호)')))
    assert.ok(b.some(t => t.startsWith('3회 이상이면 1년 이하의 징역 또는 500만원 이하의 벌금')))
  })
  test('동승자 안전띠·안전모 과태료와 감경 금액', () => {
    assert.ok(notes({ id: 'seatbelt' }).some(t => t.includes('6만 원(13세 미만)·3만 원(13세 이상)') && t.includes('48,000원·24,000원')))
    assert.ok(notes({ id: 'helmet', vehicle: 'moto' }).some(t => t.includes('과태료 2만 원, 의견 제출 기한 안에 내면 16,000원')))
  })
  test('주정차 — 2시간 이상 안내, 이륜은 과태료 칸 없음, 소방시설 주변은 제외', () => {
    assert.ok(notes({ id: 'parking' }).some(t => t.includes('2시간 이상이면 과태료가 표의 괄호 금액으로')))
    assert.ok(notes({ id: 'parking', long: true }).some(t => t.includes('2시간 이상 세워 둔 경우의 과태료')))
    assert.ok(notes({ id: 'parking', vehicle: 'moto' }).some(t => t.includes('이륜자동차등 칸이 없습니다')))
    assert.ok(notes({ id: 'parking' }).some(t => t.startsWith('소방시설 주변 주정차')))
  })
  test('상습 가중 안내는 그 네 가지 위반에만, 날짜에 따라 문구가 바뀐다', () => {
    const before = notes({ id: 'signal' }, '2026-12-09').find(t => t.includes('제160조제3항 후단'))
    const after = notes({ id: 'signal' }, '2027-06-03').find(t => t.includes('제160조제3항 후단'))
    assert.ok(before?.startsWith('2027년 6월 3일부터'))
    assert.ok(after && !after.startsWith('2027년'))
    assert.ok(!notes({ id: 'phone' }).some(t => t.includes('제160조제3항 후단')))
    // 과태료가 없는 경우(80km/h 초과도 과태료는 있다)에는 붙지 않는다
    assert.ok(notes({ id: 'speed', band: 'over100' }).some(t => t.includes('제160조제3항 후단')))
  })
})

describe('누적 벌점 결과 글자', () => {
  const st = (o: Partial<T.PointsInput>) => T.pointsStatus({ y1: 0, y2: 0, y3: 0, executed: 0, pledge: 0, ...o })
  test('머리 — 기준 아래 · 정지 · 취소', () => {
    assert.deepEqual(U.pointsHeadline(st({ y1: 25 })), { kind: 'ok', title: '정지·취소 기준 아래', sub: '정지 기준(40점)까지 15점 남았습니다' })
    assert.equal(U.pointsHeadline(st({ y1: 55 })).kind, 'suspend')
    assert.equal(U.pointsHeadline(st({ y1: 55 })).sub, '처분벌점 55점 — 40점부터 정지, 벌점 1점을 1일로 계산')
    const r = U.pointsHeadline(st({ y1: 60, y2: 150 }))
    assert.equal(r.kind, 'revoke')
    assert.equal(r.sub, '2년 누산 210점 — 기준 201점 이상(시행규칙 별표 28 1.다.(1))')
  })
  test('줄이기 — 정지면 교육·모범운전자 일수, 기준 아래면 벌점감경교육, 취소면 없음', () => {
    assert.deepEqual(U.reliefRows(st({ y1: 55 })).map(r => r.value), ['35일', '5일', '27일'])
    assert.deepEqual(U.reliefRows(st({ y1: 25 })).map(r => r.value), ['5점'])
    assert.deepEqual(U.reliefRows(st({ y1: 130 })), [])
  })
  test('입력 값이 비정상이면 0으로 본다', () => {
    const r = st({ y1: Number.NaN, y2: -5, y3: Infinity, executed: -1, pledge: Number.NaN })
    assert.deepEqual([r.disposal, r.revoke, r.suspend, r.toSuspend], [0, false, false, 40])
  })
})

describe('해설 표', () => {
  test('속도 구간 표 — 일반 도로는 80km/h 초과에 범칙금 칸이 비고, 벌점은 구간마다 오른다', () => {
    const rows = U.speedGuideRows('none')
    assert.equal(rows.length, T.SPEED_BANDS.length)
    assert.deepEqual(rows.map(r => r.fine === null), [false, false, false, false, true, true])
    for (let i = 1; i < rows.length; i++) assert.ok(rows[i].points >= rows[i - 1].points)
  })
  test('위반별 표(승용) — 속도위반과 안전모는 빠지고 나머지는 모두', () => {
    const ids = U.violationGuideRows('car').map(r => r.id)
    assert.ok(!ids.includes('speed') && !ids.includes('helmet'))
    assert.equal(ids.length, T.VIOLATIONS.length - 2)
  })
  test('보호구역 표(승용) — 신호·속도 4구간·보행자 보호·주정차', () => {
    const rows = U.zoneGuideRows('car')
    assert.equal(rows.length, 7)
    const sig = rows[0]
    assert.deepEqual([sig.base.fine, sig.child.fine, sig.base.points, sig.child.points], [60_000, 120_000, 15, 30])
    const cross = rows.find(r => r.label === '횡단보도 보행자 보호 위반')!
    assert.equal(cross.child.penalty, cross.base.penalty)
  })
})
