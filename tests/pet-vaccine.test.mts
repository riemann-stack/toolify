/* 반려동물 예방접종 일정 계산기(2026-12-09) — 일정 계산 검산
   ─ 기초 접종 주령: 6~8주 시작 · 2~4주 간격 · 16주 이상에서 끝(WSAVA 2024) — 손으로 센 주령표와 맞는지
   ─ 실제 날짜: 생후 8주 강아지(손계산 날짜), 16주 넘어 시작한 개 1회·고양이 2회, 이력 모르는 성견·성묘, 끊긴 접종·밀린 접종
   ─ 불변식: 날짜순, 오늘 이전 날짜 없음, 종합백신끼리 14일 이상 간격, 기초 접종의 마지막은 16주 이상, 26주 추가·3년 주기, 광견병 1년
   ─ .ics: 줄 75바이트 이하(접기)·CRLF·일정 수·쉼표 이스케이프 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  WSAVA, RABIES, seriesWeeks, planVaccines, estimateBirth, ageText, fmtDate, ddayText, parseYmd, addDays, diffDays, ymd,
  adviceFor, buildIcs, VACCINES,
  type VaccineInput, type VaccinePlanOk, type Species, type IntervalWeeks,
} from '../app/tools/health/pet-vaccine/petVaccineData'

const base = (o: Partial<VaccineInput>): VaccineInput => ({
  species: 'dog', birth: '2026-10-14', coreGiven: 0, coreLast: '', rabiesLast: '', interval: 3, today: '2026-12-09', ...o,
})
const ok = (inp: VaccineInput): VaccinePlanOk => {
  const p = planVaccines(inp)
  assert.ok(p.ok, `계산 실패: ${JSON.stringify(inp)} → ${JSON.stringify(p)}`)
  return p as VaccinePlanOk
}
const shift = (s: string, days: number): string => ymd(addDays(parseYmd(s)!, days))

test('기초 접종 주령 — 시작 6·8주 × 간격 2·3·4주(손으로 센 표)', () => {
  assert.deepEqual(seriesWeeks(6, 2), [6, 8, 10, 12, 14, 16])
  assert.deepEqual(seriesWeeks(6, 3), [6, 9, 12, 15, 18])
  assert.deepEqual(seriesWeeks(6, 4), [6, 10, 14, 18])
  assert.deepEqual(seriesWeeks(8, 2), [8, 10, 12, 14, 16])
  assert.deepEqual(seriesWeeks(8, 3), [8, 11, 14, 17])
  assert.deepEqual(seriesWeeks(8, 4), [8, 12, 16])
  for (let s = WSAVA.coreStartMinWeeks; s <= WSAVA.coreStartMaxWeeks; s++) {
    for (let i = WSAVA.intervalMinWeeks; i <= WSAVA.intervalMaxWeeks; i++) {
      const w = seriesWeeks(s, i)
      assert.equal(w[0], s)
      assert.ok(w[w.length - 1] >= WSAVA.finalMinWeeks, `${s}/${i} 마지막 ${w[w.length - 1]}주`)
      assert.ok(w[w.length - 2] < WSAVA.finalMinWeeks, `${s}/${i} 16주 넘어 한 번 더 맞히지 않음`)
      for (let k = 1; k < w.length; k++) assert.equal(w[k] - w[k - 1], i)
    }
  }
})

test('생후 8주 강아지(2026-10-14생, 오늘 2026-12-09, 3주 간격) — 손계산 날짜', () => {
  const p = ok(base({}))
  assert.equal(p.ageTextToday, '생후 8주')
  assert.equal(p.path, 'young')
  const got = p.doses.map(d => [d.id, d.date, d.ageText])
  assert.deepEqual(got, [
    ['core-1', '2026-12-09', '생후 8주'],          // 6주(11-25)가 지나 오늘로 — 첫 접종이라 '밀림' 아님
    ['core-2', '2026-12-30', '생후 11주'],
    ['rabies-1', '2027-01-14', '생후 3개월'],
    ['core-3', '2027-01-20', '생후 14주'],
    ['core-4', '2027-02-10', '생후 17주'],         // 16주 이상 — 마지막 기초 접종
    ['core-26w', '2027-04-14', '생후 26주(약 6개월)'],
    ['rabies-2', '2028-01-14', '1살 3개월'],
    ['core-3y', '2029-10-14', '3살'],
  ])
  const first = p.doses[0]
  assert.equal(first.clamped, true)
  assert.equal(first.overdue, false)
  assert.equal(first.planned, '2026-11-25')
  assert.equal(p.next.id, 'core-1')
  assert.equal(ddayText(p.next.dday), 'D-DAY')
  assert.match(p.doses.find(d => d.id === 'core-4')!.note, /마지막 기초 접종/)
  assert.equal(p.doses.find(d => d.id === 'core-3y')!.repeat, '이후 3년마다(그보다 자주 맞히지 않음)')
  assert.equal(p.doses.find(d => d.id === 'rabies-2')!.repeat, '이후 1년에 1회')
})

test('갓 태어난 강아지·고양이 — 기초 접종 주령이 seriesWeeks(6, 간격)와 같다', () => {
  for (const species of ['dog', 'cat'] as Species[]) {
    for (const interval of [2, 3, 4] as IntervalWeeks[]) {
      const p = ok(base({ species, birth: '2026-12-01', today: '2026-12-09', interval }))
      const series = p.doses.filter(d => d.stage === 'series')
      assert.deepEqual(series.map(d => d.ageWeeks), seriesWeeks(WSAVA.coreStartMinWeeks, interval), `${species}/${interval}`)
      assert.ok(series.every(d => !d.clamped))
      const b26 = p.doses.find(d => d.stage === 'booster26')!
      assert.equal(b26.date, shift('2026-12-01', WSAVA.boosterWeeks * 7))
      assert.equal(p.doses.find(d => d.stage === 'revaccinate')!.date, '2029-12-01')
      assert.equal(p.doses.find(d => d.id === 'rabies-1')!.date, '2027-03-01') // 생후 3개월
      assert.equal(p.doses.find(d => d.id === 'rabies-2')!.date, '2028-03-01')
      assert.equal(p.path, 'young')
    }
  }
})

test('16주 넘어 처음 맞히면 — 강아지 1회, 고양이 2~4주 간격 2회(WSAVA)', () => {
  const today = '2026-12-09'
  const birth = shift(today, -20 * 7) // 생후 20주
  const dog = ok(base({ species: 'dog', birth, today }))
  assert.equal(dog.path, 'late')
  assert.deepEqual(dog.doses.filter(d => d.kind === 'core').map(d => [d.id, d.date]), [
    ['core-1', today],
    ['core-26w', shift(birth, 182)],
    ['core-3y', '2029-07-22'],
  ])
  const cat = ok(base({ species: 'cat', birth, today, interval: 3 }))
  assert.deepEqual(cat.doses.filter(d => d.kind === 'core').map(d => [d.id, d.date]), [
    ['core-1', today],
    ['core-2', shift(today, 21)],
    ['core-26w', shift(birth, 182)],
    ['core-3y', '2029-07-22'],
  ])
  assert.match(cat.doses.find(d => d.id === 'core-2')!.note, /2회가 권장/)
  // 광견병 3개월이 이미 지났으면 오늘 — 첫 접종이라 밀림 표시 없음
  const r1 = dog.doses.find(d => d.id === 'rabies-1')!
  assert.equal(r1.date, today)
  assert.equal(r1.overdue, false)
  assert.equal(dog.doses.find(d => d.id === 'rabies-2')!.date, '2027-12-09')
})

test('접종 이력을 모르는 성견·성묘 — 개 1회, 고양이 2회 뒤 3년', () => {
  const today = '2026-12-09'
  const dog = ok(base({ species: 'dog', birth: '2024-05-01', today }))
  assert.equal(dog.path, 'adult')
  assert.deepEqual(dog.doses.filter(d => d.kind === 'core').map(d => [d.id, d.date, d.title]), [
    ['core-1', today, '종합백신 1차'],
    ['core-3y', '2029-12-09', '종합백신 추가(3년 뒤)'],
  ])
  // 같은 날이면 종합백신 먼저
  assert.deepEqual(dog.doses.slice(0, 2).map(d => d.id), ['core-1', 'rabies-1'])
  const cat = ok(base({ species: 'cat', birth: '2024-05-01', today, interval: 4 }))
  assert.deepEqual(cat.doses.filter(d => d.kind === 'core').map(d => [d.id, d.date]), [
    ['core-1', today],
    ['core-2', '2027-01-06'],
    ['core-3y', '2030-01-06'],
  ])
})

test('맞던 중 — 이어서 다음 차수, 날이 지났으면 오늘로 당기고 밀림 표시', () => {
  const birth = '2026-09-01'
  // 2회 맞음, 마지막 9주(11-03), 오늘 10주(11-10) → 3차 12주(11-24), 4차 15주, 5차 18주
  const p = ok(base({ birth, today: '2026-11-10', coreGiven: 2, coreLast: '2026-11-03', interval: 3 }))
  assert.deepEqual(p.doses.filter(d => d.stage === 'series').map(d => [d.title, d.ageWeeks]), [
    ['종합백신 3차', 12], ['종합백신 4차', 15], ['종합백신 5차', 18],
  ])
  assert.equal(p.lastCore?.count, 2)
  assert.equal(p.lastCore?.ageText, '생후 9주')
  // 1회 맞음, 마지막 8주(10-27), 오늘 14주(12-08) → 11주 예정이 지나 오늘(밀림) → 17주에 마지막
  const late = ok(base({ birth, today: '2026-12-08', coreGiven: 1, coreLast: '2026-10-27', interval: 3 }))
  const c2 = late.doses.find(d => d.id === 'core-2')!
  assert.equal(c2.planned, '2026-11-17')
  assert.equal(c2.date, '2026-12-08')
  assert.equal(c2.clamped, true)
  assert.equal(c2.overdue, true)
  assert.equal(late.doses.find(d => d.id === 'core-3')!.ageWeeks, 17)
})

test('광견병을 맞았으면 1년 뒤 한 번 — 지났으면 오늘(밀림)', () => {
  const p = ok(base({ birth: '2024-05-01', coreGiven: 5, coreLast: '2025-06-01', rabiesLast: '2026-03-02' }))
  const r = p.doses.filter(d => d.kind === 'rabies')
  assert.deepEqual(r.map(d => [d.id, d.date]), [['rabies-y', '2027-03-02']])
  assert.equal(p.lastRabies?.date, '2026-03-02')
  const over = ok(base({ birth: '2024-05-01', coreGiven: 5, coreLast: '2025-06-01', rabiesLast: '2025-10-01' }))
  const ry = over.doses.find(d => d.id === 'rabies-y')!
  assert.equal(ry.date, '2026-12-09')
  assert.equal(ry.overdue, true)
  // 기초 접종을 마친 성견: 26주 추가 없음, 마지막 접종 3년 뒤
  assert.deepEqual(p.doses.filter(d => d.kind === 'core').map(d => [d.id, d.date]), [['core-3y', '2028-06-01']])
  assert.equal(RABIES.repeatYears, 1)
})

test('입력 오류', () => {
  const err = (o: Partial<VaccineInput>) => { const p = planVaccines(base(o)); return p.ok ? 'ok' : p.error }
  assert.equal(err({ birth: '' }), 'birth')
  assert.equal(err({ birth: '2026-02-30' }), 'birth')
  assert.equal(err({ birth: '2026-12-10' }), 'future-birth')
  assert.equal(err({ birth: '1990-01-01' }), 'too-old')
  assert.equal(err({ coreGiven: 1, coreLast: '' }), 'core-last')
  assert.equal(err({ coreGiven: 1, coreLast: '2026-10-01' }), 'core-last-range')
  assert.equal(err({ coreGiven: 1, coreLast: '2026-12-10' }), 'core-last-range')
  assert.equal(err({ rabiesLast: '2026-12-10' }), 'rabies-last-range')
  assert.equal(err({ rabiesLast: '2026-10-13' }), 'rabies-last-range')
  assert.equal(err({ birth: '2026-12-09' }), 'ok') // 오늘 태어남
})

test('불변식 — 나이·이력·간격 조합 전체', () => {
  const today = '2026-12-09'
  let n = 0
  for (const species of ['dog', 'cat'] as Species[]) {
    for (const interval of [2, 3, 4] as IntervalWeeks[]) {
      for (let ageW = 0; ageW <= 160; ageW += 1) {
        const birth = shift(today, -ageW * 7 - (ageW % 5))
        const histories: Array<{ given: number; last: string }> = [{ given: 0, last: '' }]
        for (const given of [1, 2, 3, 5]) {
          for (const agoW of [0, 1, 2, 3, 4, 9, 30]) {
            const last = shift(today, -agoW * 7)
            if (diffDays(parseYmd(birth)!, parseYmd(last)!) >= 0) histories.push({ given, last })
          }
        }
        for (const h of histories) {
          const p = ok({ species, birth, today, interval, coreGiven: h.given, coreLast: h.last, rabiesLast: '' })
          n++
          const B = parseYmd(birth)!
          // 날짜순·오늘 이전 없음·D-day
          for (let k = 0; k < p.doses.length; k++) {
            const d = p.doses[k]
            assert.ok(d.dday >= 0)
            assert.equal(d.dday, diffDays(parseYmd(today)!, parseYmd(d.date)!))
            if (k) assert.ok(p.doses[k - 1].date <= d.date)
          }
          assert.equal(p.next, p.doses[0])
          // 종합백신(입력한 마지막 접종 포함) 사이 14일 이상
          const coreDates = [...(h.last ? [h.last] : []), ...p.doses.filter(d => d.kind === 'core').map(d => d.date)]
          for (let k = 1; k < coreDates.length; k++) {
            assert.ok(diffDays(parseYmd(coreDates[k - 1])!, parseYmd(coreDates[k])!) >= WSAVA.minGapDays, `${species} ${ageW}주 ${JSON.stringify(h)} ${coreDates}`)
          }
          // 기초 접종이 남아 있으면 마지막은 16주 이상
          const series = p.doses.filter(d => d.stage === 'series' || d.stage === 'late')
          if (series.length) assert.ok(series[series.length - 1].ageWeeks >= WSAVA.finalMinWeeks)
          // 26주 추가는 26주 이상, 3년 주기 한 번, 광견병 2회
          const b26 = p.doses.find(d => d.stage === 'booster26')
          if (b26) assert.ok(diffDays(B, parseYmd(b26.date)!) >= WSAVA.boosterWeeks * 7)
          assert.equal(p.doses.filter(d => d.stage === 'revaccinate').length, 1)
          assert.equal(p.doses.filter(d => d.kind === 'rabies').length, 2)
          // 처음 맞히는 고양이가 16주를 넘었으면 2회, 강아지는 1회
          if (h.given === 0 && ageW >= 17) {
            assert.equal(series.length, species === 'cat' ? 2 : 1, `${species} ${ageW}주`)
          }
        }
      }
    }
  }
  assert.ok(n > 3000)
})

test('추정 생일·나이·날짜 글자', () => {
  assert.equal(estimateBirth('2026-12-09', 8, 'week'), '2026-10-14')
  assert.equal(estimateBirth('2026-12-09', 3, 'month'), '2026-09-09')
  assert.equal(estimateBirth('2027-03-31', 1, 'month'), '2027-02-28') // 없는 날은 말일
  assert.equal(estimateBirth('2026-12-09', -1, 'week'), null)
  assert.equal(estimateBirth('2026-13-01', 2, 'week'), null)
  assert.equal(estimateBirth('2026-12-09', 400, 'month'), null)
  const b = parseYmd('2026-01-31')!
  assert.equal(ageText(b, parseYmd('2026-03-28')!), '생후 8주')
  assert.equal(ageText(b, parseYmd('2027-01-31')!), '1살')
  assert.equal(ageText(b, parseYmd('2027-02-28')!), '1살 1개월') // 2월 말일 = 생일 31일이 지난 것으로
  assert.equal(ageText(b, parseYmd('2028-01-30')!), '1살 11개월')
  assert.equal(fmtDate('2027-01-06'), '2027.01.06 (수)')
  assert.equal(fmtDate('2026-12-09'), '2026.12.09 (수)')
  assert.equal(ddayText(0), 'D-DAY')
  assert.equal(ddayText(12), 'D-12')
})

test('생활 환경 — 날짜 없이 상의할 백신 목록만 순서를 바꾼다', () => {
  const dog = adviceFor('dog', 'none')
  assert.deepEqual(dog.items.map(v => v.name), VACCINES.filter(v => v.species === 'dog' && v.cls !== 'core' && v.name !== '광견병').map(v => v.name))
  const social = adviceFor('dog', 'social')
  assert.ok(social.items[0].social && social.items[1].social)
  const cat = adviceFor('cat', 'social')
  assert.match(cat.items[0].name, /FeLV/)
  assert.ok(VACCINES.some(v => v.species === 'dog' && v.name === '코로나 장염' && v.cls === 'notrec'))
})

test('.ics — CRLF, 75바이트 접기, 일정 수, 쉼표 이스케이프', () => {
  const p = ok(base({}))
  const ics = buildIcs(p, new Date(Date.UTC(2026, 11, 9, 3, 4, 5)))
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'))
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'))
  assert.ok(!/[^\r]\n/.test(ics), '줄바꿈은 모두 CRLF')
  const enc = new TextEncoder()
  for (const line of ics.split('\r\n')) assert.ok(enc.encode(line).length <= 75, `75바이트 초과: ${line}`)
  assert.equal(ics.split('BEGIN:VEVENT').length - 1, p.doses.length)
  const unfolded = ics.replace(/\r\n /g, '')
  assert.match(unfolded, /DTSTAMP:20261209T030405Z/)
  for (const d of p.doses) {
    assert.ok(unfolded.includes(`DTSTART;VALUE=DATE:${d.date.replace(/-/g, '')}`), d.id)
    assert.ok(unfolded.includes(`SUMMARY:강아지 ${d.title} (예정)`), d.id)
  }
  for (const line of unfolded.split('\r\n')) {
    const value = line.slice(line.indexOf(':') + 1)
    assert.ok(!/(^|[^\\]),/.test(value) && !/(^|[^\\]);/.test(value), `이스케이프 안 된 쉼표·쌍반점: ${line}`)
  }
})
