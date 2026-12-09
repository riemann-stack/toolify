/* 국가건강검진·암검진 대상 계산기 — 입력 검사·표·문구 조각·페이지 연결 (node:test)
   실행: npx tsx --test tests/health-checkup.test.mts
   법정 기준(나이·주기·본인부담)의 손계산 검산은 tests/golden/healthCheckup.test.mts. 여기서는 그 기준을 화면에 옮기는 부분을 본다. */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  BIRTH_YEAR_MIN, birthYearError, cancerAgeText, cancerTableRows, clampNum, cycleText, evaluateCheckup, firstEligibleYear,
  generalEligibilityRows, itemsForAge, parseBirthYear, parityWord, sameParity, scheduleText, topic, yearsText,
} from '../app/tools/health/health-checkup/healthCheckupUtils'
import {
  CANCER_RULES, CANCER_RULES_CONFIRMED_THROUGH, GENERAL_RULES, GENERAL_RULES_CONFIRMED_THROUGH, INSURANCE_TYPES, generalRulesFor,
  isInsuranceType,
} from '../lib/krHealthCheckup'

const DIR = 'app/tools/health/health-checkup/'
const read = (f: string) => readFileSync(DIR + f, 'utf8')

describe('출생연도 칸', () => {
  test('4자리·범위 안만 받는다', () => {
    assert.equal(parseBirthYear('1990', 2026), 1990)
    assert.equal(parseBirthYear(' 2026 ', 2026), 2026)          // 그해 출생도 연도로는 받는다(대상 아님은 계산이 가린다)
    assert.equal(parseBirthYear('2027', 2026), null)            // 검진 연도 뒤
    assert.equal(parseBirthYear(String(BIRTH_YEAR_MIN - 1), 2026), null)
    assert.equal(parseBirthYear('199', 2026), null)
    assert.equal(parseBirthYear('19a0', 2026), null)
  })
  test('입력 중(1~3자리)·빈 칸은 경고하지 않는다', () => {
    assert.equal(birthYearError('', 2026), null)
    assert.equal(birthYearError('19', 2026), null)
    assert.equal(birthYearError('1990', 2026), null)
    assert.match(birthYearError('2030', 2026)!, /2026년 이전/)
    assert.match(birthYearError('1800', 2026)!, new RegExp(`${BIRTH_YEAR_MIN}년 이후`))
  })
  test('흡연량 칸 — 음수·글자는 0, 상한에서 자른다', () => {
    assert.equal(clampNum('1.5', 10), 1.5)
    assert.equal(clampNum('-2', 10), 0)
    assert.equal(clampNum('', 10), 0)
    assert.equal(clampNum('99', 10), 10)
  })
})

describe('문구 조각', () => {
  test('짝·홀과 주기 글자', () => {
    assert.equal(parityWord(2026), '짝수'); assert.equal(parityWord(2027), '홀수')
    assert.equal(sameParity(1990, 2026), true); assert.equal(sameParity(1991, 2026), false)
    assert.equal(yearsText(1), '해마다'); assert.equal(yearsText(2), '2년마다')
    assert.equal(cycleText(6), '6개월마다'); assert.equal(cycleText(12), '해마다'); assert.equal(cycleText(24), '2년마다')
  })
  test('주제 조사 — 받침에 따라 은/는', () => {
    assert.equal(topic('지역가입자 세대원'), '지역가입자 세대원은')
    assert.equal(topic('피부양자'), '피부양자는')
    assert.equal(topic('의료급여수급권자'), '의료급여수급권자는')
  })
  test('처음 대상이 되는 해 — 2년 주기는 짝·홀을 맞춘다', () => {
    assert.equal(firstEligibleYear(1987, 40, true), 2027)       // 1987 + 40 = 2027(홀·홀)
    assert.equal(firstEligibleYear(1990, 20, true), 2010)
    assert.equal(firstEligibleYear(1977, 50, false), 2027)      // 해마다 받는 검진은 그해
  })
  test('고시 표의 실시시기 칸', () => {
    const g = generalRulesFor(2026).rules
    const by = (id: string) => g.ageItems.find(i => i.id === id)!
    assert.equal(scheduleText(by('bone')), '54·60·66세 여성')
    assert.equal(scheduleText(by('lipid')), '남성 24세 이상 4년마다, 여성 40세 이상 4년마다')
    assert.equal(scheduleText(by('depression')), '20~34세 2년마다, 35~39세 1회, 40~49세 1회, 50~59세 1회, 60~69세 1회, 70~79세 1회')
    const aidDep = g.aidTransitionItems.find(i => i.id === 'depression')!
    assert.equal(scheduleText(aidDep), '66~69세 1회(60~65세에 받지 않은 경우만), 70~79세 1회')
  })
  test('나이별 검사 — 정해진 나이·N년마다·나이대 1회를 가른다', () => {
    const g = generalRulesFor(2026).rules
    const hits = itemsForAge(g.ageItems, 40, 'M')
    assert.deepEqual(hits.map(h => [h.item.id, h.kind]), [
      ['lipid', 'every'], ['hepB', 'exact'], ['depression', 'once'], ['lifestyle', 'exact'], ['plaque', 'exact'],
    ])
    assert.equal(hits[0].when, '24세 이상 4년마다')
    assert.equal(hits[1].when, '40세에 받는 검사')
    assert.deepEqual(itemsForAge(g.ageItems, 40, 'F').map(h => h.item.id), ['lipid', 'hepB', 'depression', 'lifestyle', 'plaque'])
    assert.deepEqual(itemsForAge(g.ageItems, 19, 'F'), [])
  })
})

describe('페이지 표', () => {
  test('표 1 — 가입 유형 여섯 줄, 비사무직만 해마다', () => {
    const rows = generalEligibilityRows(2026)
    assert.equal(rows.length, INSURANCE_TYPES.length)
    assert.deepEqual(rows.filter(r => r.cycle === '해마다').map(r => r.type), ['직장가입자(사무직이 아닌 근로자)'])
    assert.equal(rows.find(r => r.type === '의료급여수급권자')!.ages, '20~64세(66세 이상은 의료급여생애전환기검진)')
  })
  test('표 2 — 여섯 암, 검사·본인부담', () => {
    const rows = cancerTableRows(2026)
    assert.deepEqual(rows.map(r => r.name), ['위암', '간암', '대장암', '유방암', '자궁경부암', '폐암'])
    const lung = rows.find(r => r.name === '폐암')!
    assert.deepEqual([lung.who, lung.cycle, lung.method, lung.copay], ['54~74세 남녀 중 폐암 고위험군', '2년마다', '저선량 흉부 CT → 결과 상담', '10%'])
    assert.equal(rows.find(r => r.name === '대장암')!.copay, '없음')
    assert.equal(cancerAgeText(CANCER_RULES[2026].rules.find(r => r.id === 'stomach')!), '40세 이상')
  })
  test('페이지의 "앞 판과 같다" 문장 — 확인한 두 판의 암검진 기준이 정말 같다', () => {
    const now = CANCER_RULES[CANCER_RULES_CONFIRMED_THROUGH]
    const prev = CANCER_RULES[CANCER_RULES_CONFIRMED_THROUGH - 1]
    assert.ok(now && prev, '확인한 마지막 해와 그 앞 해가 표에 있다')
    assert.deepEqual(now.rules, prev.rules, '두 판이 다르면 page.tsx의 "바뀌었거나 바뀔 예정인 기준" 문단을 고친다')
    assert.ok(GENERAL_RULES[GENERAL_RULES_CONFIRMED_THROUGH], '일반건강검진 확인 연도의 기준이 표에 있다')
  })
  test('가입 유형 값 검사', () => {
    assert.equal(isInsuranceType('office'), true)
    assert.equal(isInsuranceType('student'), false)
  })
})

describe('결과가 늘 말이 되는지 — 1930~2026년생 × 가입 유형 × 성별 × 2026·2027', () => {
  test('대상 수 = 대상 이름 수, 빈 이유 없음, 다음 해는 검진 연도 뒤', () => {
    for (const year of [2026, 2027]) {
      for (let birthYear = 1930; birthYear <= 2026; birthYear++) {
        for (const t of INSURANCE_TYPES) {
          for (const sex of ['M', 'F'] as const) {
            const r = evaluateCheckup({ birthYear, sex, type: t.id, year })
            assert.equal(r.dueCount, r.dueNames.length)
            for (const c of [r.general, ...r.cancers]) {
              assert.ok(c.reason.length > 0 && !/NaN|undefined/.test(c.reason), `${birthYear} ${t.id} ${sex} ${year}: ${c.reason}`)
              if (c.nextYear !== null) assert.ok(c.nextYear > year, `${birthYear} ${t.id} ${year}: 다음 해 ${c.nextYear}`)
            }
          }
        }
      }
    }
  })
})

describe('계산기·페이지 연결', () => {
  const client = read('HealthCheckupClient.tsx')
  const page = read('page.tsx')
  test('주 결과 role="status"는 하나, 영수증·굴러가는 숫자·결과 띠', () => {
    assert.equal(client.match(/role="status"/g)?.length, 1)
    assert.match(client, /ui-receipt/)
    assert.match(client, /<RollingNumber value=/)
    assert.match(client, /<ResultBand>/)
  })
  test('기준 연도는 빌드 날짜 → 하이드레이션 뒤 기기 날짜', () => {
    assert.match(page, /<HealthCheckupClient buildDate=\{TODAY\} \/>/)
    assert.match(client, /useSyncExternalStore\(noopSubscribe, todayStr, \(\) => buildDate\)/)
    assert.doesNotMatch(client, /Date\.now\(\)|Math\.random\(\)|toISOString\(\)/)
  })
  test('저장 키 이름 규칙 — youtil:<slug>:<용도>-v<n>', () => {
    assert.match(client, /'youtil:health-checkup:inputs-v1'/)
  })
  test('의료 면책·공단 확인 안내', () => {
    assert.match(page, /<Disclaimer\s+variant="medical"/)
    assert.match(client, /NHIS_PHONE/)
    assert.doesNotMatch(page + client, /안전합니다|안전해요/)
  })
})
