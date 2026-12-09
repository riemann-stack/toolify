/* 국가건강검진·암검진 대상 계산기 — app/tools/health/health-checkup/healthCheckupUtils.ts 골든 검산 (node:test)
   실행: npx tsx --test tests/golden/healthCheckup.test.mts
   기대값은 아래 근거로 손으로 셈했다(계산 코드를 다시 부르지 않는다). 2026-12-09 국가법령정보센터·정책브리핑에서 확인.
   근거
   · 「국민건강보험법」 제52조②1: 일반건강검진 = 직장가입자, 세대주인 지역가입자, 20세 이상인 지역가입자·피부양자
   · 「국민건강보험법 시행령」 제25조①: 2년마다 1회 이상, 사무직에 종사하지 않는 직장가입자는 1년에 1회
   · 「건강검진 실시기준」 보건복지부고시 제2026-6호: 제2조(의료급여 일반건강검진 20~64세·의료급여생애전환기검진 66세 이상),
     제8조 표(나이별 검사), 제8조③(의료급여 2년마다). 2027년 판은 아직 없다 → 2027 검진 연도는 2026년 기준(fallback)
   · 출생연도 짝·홀: 정책브리핑 2024-05-20 카드뉴스(2024년 = 짝수년도 출생자), 2026-03-20 기사(짝수 해 = 짝수년도 출생자)
   · 나이 = 검진 연도 − 출생연도(질병관리청: C형간염 '2025년 56세 = 1969년생')
   · 「암관리법 시행령」 별표1: 위암 40세 이상 2년, 간암 40세 이상 고위험군 6개월, 대장암 50세 이상 1년, 유방암 40세 이상 여성 2년,
     자궁경부암 20세 이상 여성 2년, 폐암 54~74세 고위험군 2년. 폐암 고위험군 = 30갑년 이상 현재 흡연자(비고2)
   · 「암검진 실시기준」 제2025-220호(2026.1.1 시행)·제2026-214호(2027.1.1 시행): 제11조③ 공단 90%·수검자 10%(자궁경부암·대장암은
     공단 전액), 제10조2 보험료 하위 50% 지원, 별표1 주7 국가폐암검진 뒤 금연 15년 이내·74세까지 */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  cancerCheckup, evaluateCheckup, generalCheckup, healthCheckupQuickAnswer, type CheckupInput,
} from '../../app/tools/health/health-checkup/healthCheckupUtils'
import { cancerRulesFor, generalRulesFor, packYears, type CancerId } from '../../lib/krHealthCheckup'

const base = { sex: 'M', type: 'office' } as const
const gen = (i: Partial<CheckupInput> & { birthYear: number; year: number }) => generalCheckup({ ...base, ...i })
const can = (id: CancerId, i: Partial<CheckupInput> & { birthYear: number; year: number }) =>
  cancerCheckup(cancerRulesFor(i.year).rules.rules.find(r => r.id === id)!, { ...base, ...i })

describe('일반건강검진 — 2년마다, 출생연도 짝·홀', () => {
  test('2026년(짝수 해)은 짝수년생, 홀수년생은 2027년', () => {
    const a = gen({ birthYear: 1990, year: 2026, sex: 'F' })      // 2026 − 1990 = 36세, 짝·짝
    assert.equal(a.status, 'due'); assert.equal(a.cycleYears, 2); assert.equal(a.nextYear, null)
    assert.equal(a.reason, '2년마다 · 2026년(짝수 해)은 짝수년생 차례')
    const b = gen({ birthYear: 1991, year: 2026, sex: 'F' })      // 35세, 홀수년생 → 다음 해
    assert.equal(b.status, 'offYear'); assert.equal(b.nextYear, 2027)
    assert.equal(b.reason, '2년마다 · 홀수년생은 2027년(홀수 해) 차례')
  })
  test('2027년(홀수 해)은 홀수년생 — 2027년 고시 전이라 2026년 기준', () => {
    const a = gen({ birthYear: 1991, year: 2027, sex: 'F' })
    assert.equal(a.status, 'due'); assert.equal(a.basisYear, 2026); assert.equal(a.fallback, true)
    assert.equal(a.notice, '보건복지부고시 제2026-6호')
    const b = gen({ birthYear: 1990, year: 2027, sex: 'F' })
    assert.equal(b.status, 'offYear'); assert.equal(b.nextYear, 2028)
  })
  test('사무직이 아닌 직장가입자는 해마다(시행령 제25조①)', () => {
    for (const year of [2026, 2027]) {
      const r = gen({ birthYear: 1991, year, type: 'nonOffice' })
      assert.equal(r.status, 'due'); assert.equal(r.cycleYears, 1)
      assert.equal(r.reason, '사무직이 아닌 직장가입자는 해마다 받아요')
    }
  })
  test('세대주·직장가입자는 나이 제한 없음, 세대원·피부양자는 20세부터', () => {
    assert.equal(gen({ birthYear: 2008, year: 2026, type: 'regionalHead' }).status, 'due')   // 18세 세대주
    assert.equal(gen({ birthYear: 2008, year: 2026, type: 'office' }).status, 'due')         // 18세 직장가입자
    const m20 = gen({ birthYear: 2006, year: 2026, type: 'regionalMember' })                 // 20세 — 경계 안
    assert.equal(m20.status, 'due')
    const m19 = gen({ birthYear: 2007, year: 2026, type: 'regionalMember' })                 // 19세 — 2027년에 20세(홀·홀)
    assert.equal(m19.status, 'notEligible'); assert.equal(m19.nextYear, 2027)
    assert.equal(m19.reason, '지역가입자 세대원은 20세부터 — 2027년부터 대상')
    const d18 = gen({ birthYear: 2008, year: 2026, type: 'dependent' })                      // 18세 — 2028년에 20세(짝·짝)
    assert.equal(d18.status, 'notEligible'); assert.equal(d18.nextYear, 2028)
    assert.equal(d18.reason, '피부양자는 20세부터 — 2028년부터 대상')
  })
  test('의료급여: 20~64세 일반건강검진, 66세 이상 생애전환기검진, 65세는 공단 확인', () => {
    assert.equal(gen({ birthYear: 2006, year: 2026, type: 'medicalAid' }).status, 'due')      // 20세
    assert.equal(gen({ birthYear: 2007, year: 2026, type: 'medicalAid' }).nextYear, 2027)     // 19세 → 2027년 20세
    const g64 = gen({ birthYear: 1962, year: 2026, type: 'medicalAid' })                      // 64세 — 짝·짝
    assert.equal(g64.track, 'general'); assert.equal(g64.status, 'due')
    const g65 = gen({ birthYear: 1961, year: 2026, type: 'medicalAid' })                      // 65세 — 두 검진 사이
    assert.equal(g65.track, 'none'); assert.equal(g65.status, 'check'); assert.equal(g65.nextYear, 2027)
    const g66 = gen({ birthYear: 1960, year: 2026, type: 'medicalAid' })                      // 66세
    assert.equal(g66.track, 'aidTransition'); assert.equal(g66.status, 'check')
    assert.deepEqual([...g66.baseItems], ['문진·진찰', '신체계측', '시력·청력'])
  })
})

describe('나이별 검사(실시기준 제8조 표)', () => {
  test('36세 여성 — 우울증 검사(35~39세 중 1회)만', () => {
    const r = gen({ birthYear: 1990, year: 2026, sex: 'F' })
    assert.deepEqual(r.items.map(h => h.item.id), ['depression'])
    assert.equal(r.items[0].when, '35~39세 중 1회')
  })
  test('56세 여성 — 이상지질혈증(여 40세 이상 4년마다)·C형간염(56)·폐기능(56)·우울증(50~59 1회)', () => {
    const r = gen({ birthYear: 1970, year: 2026, sex: 'F' })
    assert.deepEqual(r.items.map(h => h.item.id), ['lipid', 'hepC', 'lung', 'depression'])
  })
  test('66세 여성 — 골밀도·폐기능·인지기능·우울증·노인신체기능 + 이상지질혈증', () => {
    const r = gen({ birthYear: 1960, year: 2026, sex: 'F' })
    assert.deepEqual(r.items.map(h => h.item.id), ['lipid', 'bone', 'lung', 'cognitive', 'depression', 'elderly'])
  })
  test('66세 의료급여 여성 — 생애전환기 표(우울증은 60~65세에 받지 않은 경우만)', () => {
    const r = gen({ birthYear: 1960, year: 2026, sex: 'F', type: 'medicalAid' })
    assert.deepEqual(r.items.map(h => h.item.id), ['bone', 'lung', 'cognitive', 'depression', 'elderly'])
    assert.equal(r.items.find(h => h.item.id === 'depression')!.when, '66~69세 중 1회(60~65세에 받지 않은 경우만)')
  })
  test('차례가 아닌 해면 다음 차례 해의 나이로 — 1977년생 2026년 → 2027년 50세(2026년 기준)', () => {
    const r = gen({ birthYear: 1977, year: 2026, type: 'regionalHead' })
    assert.equal(r.itemsYear, 2027); assert.equal(r.itemsAge, 50)
    assert.equal(r.itemsBasisYear, 2026); assert.equal(r.itemsFallback, true)
    assert.deepEqual(r.items.map(h => h.item.id), ['lipid', 'depression', 'lifestyle'])
    assert.deepEqual(r.notes, [])                                     // 50세는 흉부 방사선 변경 대상 나이 밖
  })
  test('2027년 50세 미만은 흉부 방사선 변경 예정 알림(고시 전)', () => {
    const r = gen({ birthYear: 1990, year: 2027, type: 'nonOffice' })  // 37세
    assert.equal(r.notes.length, 1)
    assert.match(r.notes[0], /2027년부터 50세 이상으로 바뀔 예정/)
    assert.deepEqual(gen({ birthYear: 1990, year: 2026, type: 'nonOffice' }).notes, [])  // 2026년은 고시 그대로
  })
})

describe('6대 암검진 — 나이·성별·주기', () => {
  test('위암 40세 이상 2년 — 39·40세 경계와 짝·홀', () => {
    assert.equal(can('stomach', { birthYear: 1986, year: 2026 }).status, 'due')               // 40세 짝·짝
    const u = can('stomach', { birthYear: 1987, year: 2026 })                                   // 39세 → 2027년 40세(홀·홀)
    assert.equal(u.status, 'notEligible'); assert.equal(u.nextYear, 2027); assert.equal(u.reason, '40세부터 — 2027년부터 대상')
    assert.equal(can('stomach', { birthYear: 1987, year: 2027 }).status, 'due')
    const off = can('stomach', { birthYear: 1985, year: 2026 })                                 // 41세 홀수년생
    assert.equal(off.status, 'offYear'); assert.equal(off.nextYear, 2027)
  })
  test('대장암 50세 이상 해마다 — 짝·홀 없음', () => {
    assert.equal(can('colorectal', { birthYear: 1976, year: 2026 }).status, 'due')            // 50세
    assert.equal(can('colorectal', { birthYear: 1975, year: 2026 }).status, 'due')            // 51세
    const u = can('colorectal', { birthYear: 1977, year: 2026 })                                // 49세
    assert.equal(u.status, 'notEligible'); assert.equal(u.nextYear, 2027)
    assert.equal(u.copay, '본인부담 없음')
  })
  test('유방암 40세 이상 여성, 자궁경부암 20세 이상 여성', () => {
    assert.equal(can('breast', { birthYear: 1986, year: 2026, sex: 'F' }).status, 'due')
    assert.equal(can('breast', { birthYear: 1986, year: 2026, sex: 'M' }).reason, '여성만 대상')
    assert.equal(can('cervical', { birthYear: 2006, year: 2026, sex: 'F' }).status, 'due')    // 20세
    const c19 = can('cervical', { birthYear: 2007, year: 2026, sex: 'F' })                     // 19세 → 2027년(홀·홀)
    assert.equal(c19.status, 'notEligible'); assert.equal(c19.nextYear, 2027)
    const c21 = can('cervical', { birthYear: 2006, year: 2027, sex: 'F' })                     // 짝수년생은 2028년
    assert.equal(c21.status, 'offYear'); assert.equal(c21.nextYear, 2028)
  })
  test('간암 40세 이상 고위험군 6개월', () => {
    assert.equal(can('liver', { birthYear: 1986, year: 2026 }).status, 'conditional')
    const h = can('liver', { birthYear: 1986, year: 2026, liverRisk: true })
    assert.equal(h.status, 'due'); assert.equal(h.cycle, '6개월마다'); assert.equal(h.reason, '간암 고위험군 · 6개월마다')
    const u = can('liver', { birthYear: 1987, year: 2026, liverRisk: true })                    // 39세 → 2027년 40세
    assert.equal(u.status, 'notEligible'); assert.equal(u.nextYear, 2027)
    assert.equal(u.reason, '40세 이상 고위험군만 대상 — 2027년(40세)부터 나이 해당')
  })
  test('폐암 54~74세, 30갑년 이상 현재 흡연자 — 29.9/30갑년, 53/54/74/75세 경계', () => {
    const cur = (birthYear: number, packsPerDay: number, smokeYears: number) =>
      can('lung', { birthYear, year: 2026, smoke: 'current', packsPerDay, smokeYears })
    const ok = cur(1972, 1, 30)                                                                // 54세, 1갑 × 30년 = 30갑년
    assert.equal(ok.status, 'due'); assert.equal(ok.reason, '흡연력 30갑년 · 2년마다 · 2026년은 짝수년생 차례')
    const low = cur(1972, 1.3, 23)                                                             // 1.3 × 23 = 29.9갑년
    assert.equal(low.status, 'notEligible'); assert.equal(low.reason, '흡연력 29.9갑년 — 30갑년 이상부터 대상')
    const u53 = cur(1973, 1, 30)                                                               // 53세 → 2027년 54세(홀·홀)
    assert.equal(u53.status, 'notEligible'); assert.equal(u53.reason, '54~74세 고위험군만 대상 — 2027년(54세)부터 나이 해당')
    assert.equal(cur(1952, 2, 20).status, 'due')                                               // 74세, 40갑년
    assert.equal(cur(1951, 2, 20).reason, '74세까지 대상')                                     // 75세
    assert.equal(can('lung', { birthYear: 1972, year: 2026 }).status, 'conditional')          // 흡연 정보 없음
    const quit = can('lung', { birthYear: 1960, year: 2026, smoke: 'quitAfterScreen' })        // 66세, 검진 뒤 금연
    assert.equal(quit.status, 'due'); assert.equal(quit.reason, '폐암검진 뒤 금연 15년 이내 · 2년마다 · 2026년은 짝수년생 차례')
  })
  test('갑년 = 하루 평균 갑 × 흡연 연수', () => {
    assert.equal(packYears(1, 30), 30)
    assert.equal(packYears(1.5, 20), 30)
    assert.equal(packYears(1.3, 23), 29.9)
    assert.equal(packYears(0.5, 40), 20)
    assert.equal(packYears(0, 10), 0)
    assert.equal(packYears(Number.NaN, 10), 0)
  })
  test('본인부담 — 위·간·유방·폐 10%(하위 50%는 없음), 대장·자궁경부 없음, 의료급여 없음', () => {
    assert.equal(can('stomach', { birthYear: 1986, year: 2026 }).copay, '본인부담 10%(보험료 하위 50%는 없음)')
    assert.equal(can('cervical', { birthYear: 1986, year: 2026, sex: 'F' }).copay, '본인부담 없음')
    assert.equal(can('stomach', { birthYear: 1986, year: 2026, type: 'medicalAid' }).copay, '본인부담 없음(의료급여)')
  })
})

describe('한 번에 — 그해 받는 검진 수', () => {
  test('1990년생 여성 사무직, 2026년 — 일반건강검진·자궁경부암 2가지', () => {
    const r = evaluateCheckup({ birthYear: 1990, sex: 'F', type: 'office', year: 2026 })
    assert.equal(r.age, 36); assert.equal(r.dueCount, 2)
    assert.deepEqual(r.dueNames, ['일반건강검진', '자궁경부암 검진'])
    assert.deepEqual(r.conditionalNames, [])                       // 36세 — 간암(40세)·폐암(54세) 나이 전이라 고위험군 조건도 아직
    const liver = r.cancers.find(c => c.rule.id === 'liver')!
    assert.equal(liver.reason, '40세 이상 고위험군만 대상 — 2030년(40세)부터 나이 해당')   // 1990 + 40 = 2030
    const r46 = evaluateCheckup({ birthYear: 1980, sex: 'F', type: 'office', year: 2026 })  // 46세 — 간암만 '고위험군이면'
    assert.deepEqual(r46.conditionalNames, ['간암 검진'])
  })
  test('1977년생 남성 지역 세대주 — 2026년 0가지, 2027년 일반·위암·대장암 3가지', () => {
    const a = evaluateCheckup({ birthYear: 1977, sex: 'M', type: 'regionalHead', year: 2026 })
    assert.equal(a.dueCount, 0)
    const b = evaluateCheckup({ birthYear: 1977, sex: 'M', type: 'regionalHead', year: 2027 })
    assert.deepEqual(b.dueNames, ['일반건강검진', '위암 검진', '대장암 검진'])
    assert.equal(b.cancerBasisYear, 2027); assert.equal(b.cancerFallback, false)
    assert.equal(b.cancerNotice, '보건복지부고시 제2026-214호')
    assert.equal(b.general.fallback, true)
  })
  test('1966년생 남성 비사무직, 간암 고위험군·30갑년 흡연, 2026년 — 5가지', () => {
    const r = evaluateCheckup({
      birthYear: 1966, sex: 'M', type: 'nonOffice', year: 2026, liverRisk: true, smoke: 'current', packsPerDay: 1, smokeYears: 30,
    })
    assert.deepEqual(r.dueNames, ['일반건강검진', '위암 검진', '간암 검진', '대장암 검진', '폐암 검진'])
  })
  test('1960년생 여성 의료급여, 2026년(66세) — 암검진 4가지 + 생애전환기검진은 공단 조회', () => {
    const r = evaluateCheckup({ birthYear: 1960, sex: 'F', type: 'medicalAid', year: 2026 })
    assert.deepEqual(r.dueNames, ['위암 검진', '대장암 검진', '유방암 검진', '자궁경부암 검진'])
    assert.deepEqual(r.checkNames, ['의료급여생애전환기검진'])
  })
})

describe('기준 연도 — 연도 키 + 조회', () => {
  test('일반건강검진: 2026년 고시가 마지막 — 2027년은 2026년 기준(fallback)', () => {
    assert.deepEqual([generalRulesFor(2026).basisYear, generalRulesFor(2026).fallback], [2026, false])
    assert.deepEqual([generalRulesFor(2027).basisYear, generalRulesFor(2027).fallback], [2026, true])
  })
  test('암검진: 2026년 제2025-220호, 2027년 제2026-214호, 2028년은 2027년 기준', () => {
    assert.equal(cancerRulesFor(2026).rules.notice, '보건복지부고시 제2025-220호')
    assert.equal(cancerRulesFor(2027).rules.notice, '보건복지부고시 제2026-214호')
    assert.deepEqual([cancerRulesFor(2028).basisYear, cancerRulesFor(2028).fallback], [2027, true])
  })
  test('한 줄 답 — 2026년 짝수년생, 2027년 홀수년생', () => {
    const a = healthCheckupQuickAnswer('2026-12-09')
    assert.equal(a.short, '2026년 건강검진은 짝수년생 차례')
    assert.ok(a.a.includes('1980·1990·2000년생'), a.a)
    const b = healthCheckupQuickAnswer('2027-01-01')
    assert.equal(b.short, '2027년 건강검진은 홀수년생 차례')
    assert.ok(b.a.includes('1981·1991·2001년생'), b.a)
  })
})
