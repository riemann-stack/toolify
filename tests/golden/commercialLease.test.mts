/* 골든 테스트 — 상가건물 임대차보호법 환산보증금 적용범위·증액 5% 상한·소액임차인 최우선변제 (lib/krCommercialLease.ts)
   기대값은 법령 산식으로 손계산한 값이다 (코드 출력 복사 아님). 법령은 2026-12-09 국가법령정보센터 현행 본문.
   · 법 §2① 단서·§2② / 영 §2②③ — 환산보증금 = 보증금 + 월 차임 × 100(1분의 100). 기준을 '초과'하면 법 §2③의 조항만 → 기준과 같으면 전부 적용
   · 영 §2① — 1호 서울 9억 / 2호 과밀억제권역(서울 제외)·부산광역시 6억9천만 / 3호 광역시(과밀억제권역·군지역·부산 제외)·세종·파주·화성·
     안산·용인·김포·광주 5억4천만 / 4호 그 밖의 지역 3억7천만
   · 영 §4 — 증액 청구는 청구 당시 차임 또는 보증금의 100분의 5를 넘지 못한다. 상한액은 원 미만 버림(넘지 않게)
   · 영 §6 — 소액임차인 환산보증금: 서울 6,500만 / 과밀억제권역(서울 제외) 5,500만 / 광역시(과밀억제권역·군지역 제외)·안산·용인·김포·광주 3,800만 / 그 밖 3,000만
     영 §7① — 우선변제 일정액: 2,200만 / 1,900만 / 1,300만 / 1,000만. 받는 돈 = min(보증금, 일정액)
     → 부산 기장군(광역시의 군지역)·세종·파주·화성은 §6·§7에서 4호(그 밖의 지역)
   · 법 §12 · 영 §5 — 전환율 상한 연 1할2푼과 기준금리 × 4.5 중 낮은 비율(기준금리는 확인하지 못해 계산하지 않는다 — lib 주석) */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  calcCommercialLease, convertedDeposit, increaseCapOf, maxRentWithinScope, checkIncrease, scopeThresholdOf, smallTenantOf,
  LEASE_REGIONS, RENT_MULTIPLIER, INCREASE_CAP, CONVERSION_RATE_CAP, MAX_DEPOSIT, MAX_MONTHLY_RENT,
  type LeaseRegion,
} from '../../lib/krCommercialLease'

const EOK = 100_000_000
const MAN = 10_000
const calc = (region: LeaseRegion, deposit: number, monthlyRent: number) => calcCommercialLease({ region, deposit, monthlyRent })

describe('환산보증금 — 보증금 + 월세 × 100', () => {
  test('월세 × 100을 보증금에 더한다(영 §2③ 1분의 100)', () => {
    assert.equal(RENT_MULTIPLIER, 100)
    assert.equal(convertedDeposit(5_000 * MAN, 300 * MAN), 35_000 * MAN)   // 5천만 + 300만 × 100 = 3억5천만
    assert.equal(convertedDeposit(0, 150 * MAN), 15_000 * MAN)            // 보증금 없는 월세 150만 → 1억5천만
    assert.equal(convertedDeposit(2 * EOK, 0), 2 * EOK)                   // 전세형(월세 0) → 보증금 그대로
    assert.equal(convertedDeposit(1_000 * MAN, 333_333), 43_333_300)      // 1천만 + 33,333,300
  })
  test('음수·소수·NaN은 0원·원 미만 버림으로(입력 방어)', () => {
    assert.equal(convertedDeposit(-5, -1), 0)
    assert.equal(convertedDeposit(1000.9, 10.9), 1000 + 1000)
    assert.equal(convertedDeposit(Number.NaN, 100), 10_000)
  })
  test('입력 상한 — 보증금 1천억·월세 10억에서 자른다', () => {
    assert.equal(convertedDeposit(MAX_DEPOSIT * 2, 0), MAX_DEPOSIT)
    assert.equal(convertedDeposit(0, MAX_MONTHLY_RENT * 3), MAX_MONTHLY_RENT * 100)
  })
})

describe('적용범위 — 영 §2① 지역별 기준(이하면 전부 적용, 1원이라도 넘으면 일부 조항만)', () => {
  //  지역          기준       기준과 같은 조합(보증금, 월세)            +1원(월세 1원 더) → 100원 초과
  const rows: [LeaseRegion, number, number, number][] = [
    ['seoul',       9 * EOK,          4 * EOK,       500 * MAN],   // 4억 + 500만 × 100 = 9억
    ['overcrowded', 69_000 * MAN,     19_000 * MAN,  500 * MAN],   // 1억9천만 + 5억 = 6억9천만
    ['busan',       69_000 * MAN,     9_000 * MAN,   600 * MAN],   // 9천만 + 6억 = 6억9천만 — 부산은 §2① 2호
    ['busanGun',    69_000 * MAN,     19_000 * MAN,  500 * MAN],   // 기장군도 '부산광역시' → 2호
    ['metro',       54_000 * MAN,     4_000 * MAN,   500 * MAN],   // 4천만 + 5억 = 5억4천만
    ['sejongEtc',   54_000 * MAN,     14_000 * MAN,  400 * MAN],   // 1억4천만 + 4억 = 5억4천만 — 세종·파주·화성은 3호
    ['ansanEtc',    54_000 * MAN,     24_000 * MAN,  300 * MAN],   // 2억4천만 + 3억 = 5억4천만
    ['other',       37_000 * MAN,     7_000 * MAN,   300 * MAN],   // 7천만 + 3억 = 3억7천만
  ]
  for (const [region, threshold, deposit, rent] of rows) {
    test(`${region}: 기준 ${threshold / MAN}만원 — 같은 금액은 전부 적용, 월세 1원 더하면 초과`, () => {
      assert.equal(scopeThresholdOf(region), threshold)
      const at = calc(region, deposit, rent)
      assert.equal(at.converted, threshold)
      assert.equal(at.threshold, threshold)
      assert.equal(at.fullyProtected, true)
      assert.equal(at.margin, 0)
      const over = calc(region, deposit, rent + 1)
      assert.equal(over.converted, threshold + 100)
      assert.equal(over.fullyProtected, false)
      assert.equal(over.margin, -100)
      assert.equal(over.cap, null, '기준을 넘으면 §11(5% 상한)이 없다')
    })
  }
  test('보증금만 있어도 기준을 넘을 수 있다 — 서울 9억 1원', () => {
    const r = calc('seoul', 9 * EOK + 1, 0)
    assert.equal(r.fullyProtected, false)
    assert.equal(r.margin, -1)
  })
  test('서울 보증금 1억 + 월세 900만 → 10억, 기준보다 1억 많음', () => {
    const r = calc('seoul', 1 * EOK, 900 * MAN)
    assert.equal(r.converted, 10 * EOK)
    assert.equal(r.margin, -1 * EOK)
  })
})

describe('기준 안에 드는 최대 월세 — (기준 − 보증금) ÷ 100, 원 미만 버림', () => {
  test('그 밖의 지역 보증금 5천만 → 월세 320만까지', () => {
    assert.equal(maxRentWithinScope('other', 5_000 * MAN), 320 * MAN)   // (3억7천만 − 5천만) ÷ 100
  })
  test('서울 보증금 9억 → 0원, 9억 1원 → 없음(null)', () => {
    assert.equal(maxRentWithinScope('seoul', 9 * EOK), 0)
    assert.equal(maxRentWithinScope('seoul', 9 * EOK + 1), null)
  })
  test('나머지가 100원 미만이면 버림 — 서울 보증금 8억9,999만9,950원 → 남는 50원 ÷ 100 = 0원', () => {
    assert.equal(maxRentWithinScope('seoul', 9 * EOK - 50), 0)
    assert.equal(maxRentWithinScope('seoul', 9 * EOK - 250), 2)          // 250 ÷ 100 = 2.5 → 2
  })
})

describe('증액 상한 — 영 §4 청구 당시 금액의 100분의 5(원 미만 버림)', () => {
  test('비율은 100분의 5', () => {
    assert.equal(INCREASE_CAP.num, 5)
    assert.equal(INCREASE_CAP.den, 100)
  })
  const rows: [number, number, string][] = [
    [3_000_000,      150_000,   '300만 × 5% = 150,000'],
    [50_000_000,     2_500_000, '5천만 × 5% = 2,500,000'],
    [3_333_333,      166_666,   '× 5% = 166,666.65 → 166,666'],
    [1_234_567,      61_728,    '× 5% = 61,728.35 → 61,728'],
    [19,             0,         '× 5% = 0.95 → 0'],
    [20,             1,         '× 5% = 1'],
    [0,              0,         '0원'],
  ]
  for (const [amount, cap, note] of rows) {
    test(`${amount}원 → 최대 ${cap}원 (${note})`, () => assert.equal(increaseCapOf(amount), cap))
  }
  test('기준 이하 — 보증금·월세 각각 상한과 올린 뒤 최대(서울 5천만/300만)', () => {
    const r = calc('seoul', 5_000 * MAN, 300 * MAN)
    assert.equal(r.converted, 35_000 * MAN)
    assert.equal(r.fullyProtected, true)
    assert.deepEqual(r.cap, { deposit: 250 * MAN, rent: 15 * MAN, depositAfter: 5_250 * MAN, rentAfter: 315 * MAN })
  })
  test('보증금 없는 월세만 — 보증금 상한 0원', () => {
    const r = calc('other', 0, 200 * MAN)
    assert.deepEqual(r.cap, { deposit: 0, rent: 10 * MAN, depositAfter: 0, rentAfter: 210 * MAN })
  })
})

describe('요청 확인 — 차임과 보증금은 각각 100분의 5와 비교', () => {
  test('300만 → 315만: 딱 5%, 상한 안', () => {
    const c = checkIncrease(300 * MAN, 315 * MAN)
    assert.equal(c.diff, 150_000)
    assert.equal(c.max, 150_000)
    assert.equal(c.within, true)
    assert.equal(c.ratePct, 5)
  })
  test('300만 → 3,150,001원: 1원 넘어 초과', () => {
    const c = checkIncrease(300 * MAN, 3_150_001)
    assert.equal(c.within, false)
  })
  test('300만 → 330만(10% 요청): 상한보다 150,000원 많음', () => {
    const c = checkIncrease(300 * MAN, 330 * MAN)
    assert.equal(c.diff - c.max, 150_000)
    assert.equal(c.within, false)
  })
  test('감액·동결은 상한 안(인상이 아님)', () => {
    assert.equal(checkIncrease(300 * MAN, 290 * MAN).within, true)
    assert.equal(checkIncrease(300 * MAN, 290 * MAN).diff, -10 * MAN)
    assert.equal(checkIncrease(300 * MAN, 300 * MAN).within, true)
  })
  test('지금 금액 0원에서 올리면 상한 0원 → 초과, 비율 없음', () => {
    const c = checkIncrease(0, 100)
    assert.equal(c.max, 0)
    assert.equal(c.within, false)
    assert.equal(c.ratePct, null)
  })
})

describe('소액임차인 최우선변제 — 영 §6 기준 이하면 min(보증금, 영 §7① 일정액)', () => {
  //  지역          §6 기준        §7① 일정액
  const tiers: [LeaseRegion, number, number][] = [
    ['seoul',       6_500 * MAN,  2_200 * MAN],
    ['overcrowded', 5_500 * MAN,  1_900 * MAN],
    ['busan',       3_800 * MAN,  1_300 * MAN],   // 부산 구 지역 = 광역시(3호)
    ['busanGun',    3_000 * MAN,  1_000 * MAN],   // 광역시의 군지역 제외 → 4호
    ['metro',       3_800 * MAN,  1_300 * MAN],
    ['sejongEtc',   3_000 * MAN,  1_000 * MAN],   // 세종·파주·화성은 §6 3호에 없음 → 4호
    ['ansanEtc',    3_800 * MAN,  1_300 * MAN],   // 안산·용인·김포·광주는 §6 3호
    ['other',       3_000 * MAN,  1_000 * MAN],
  ]
  for (const [region, limit, priority] of tiers) {
    test(`${region}: 기준 ${limit / MAN}만원 · 일정액 ${priority / MAN}만원`, () => {
      assert.deepEqual(smallTenantOf(region), { limit, priority })
      const r = calc(region, limit, 0)                                  // 환산 = 기준 → 대상(이하)
      assert.equal(r.small.eligible, true)
      assert.equal(r.small.amount, priority)                           // 보증금 > 일정액 → 일정액
      assert.equal(calc(region, limit + 1, 0).small.eligible, false)   // 1원 초과 → 대상 아님
    })
  }
  test('서울 보증금 2천만·월세 40만 → 환산 6천만, 보증금 2천만 전부(일정액 2,200만보다 적음)', () => {
    const r = calc('seoul', 2_000 * MAN, 40 * MAN)
    assert.equal(r.converted, 6_000 * MAN)
    assert.equal(r.small.eligible, true)
    assert.equal(r.small.amount, 2_000 * MAN)
  })
  test('과밀억제권역 보증금 3천만·월세 20만 → 환산 5천만, 일정액 1,900만까지', () => {
    const r = calc('overcrowded', 3_000 * MAN, 20 * MAN)
    assert.equal(r.converted, 5_000 * MAN)
    assert.equal(r.small.amount, 1_900 * MAN)
  })
  test('부산 보증금 1천만·월세 28만 → 환산 3,800만: 구 지역은 대상(1천만), 기장군은 기준 3천만 초과로 대상 아님', () => {
    assert.equal(calc('busan', 1_000 * MAN, 28 * MAN).small.amount, 1_000 * MAN)
    assert.equal(calc('busanGun', 1_000 * MAN, 28 * MAN).small.eligible, false)
  })
  test('대상이 아니면 0원', () => {
    const r = calc('seoul', 5_000 * MAN, 300 * MAN)
    assert.equal(r.small.eligible, false)
    assert.equal(r.small.amount, 0)
  })
})

describe('지역 묶음 — 적용범위(영 §2①)와 최우선변제(영 §6·§7)의 호가 다른 곳', () => {
  test('8개 고르기 = 서울·과밀·부산 구·부산 군·광역시·세종 등·안산 등·그 밖', () => {
    assert.deepEqual(LEASE_REGIONS.map(r => r.id), ['seoul', 'overcrowded', 'busan', 'busanGun', 'metro', 'sejongEtc', 'ansanEtc', 'other'])
  })
  test('부산: 적용범위는 과밀억제권역과 같은 6억9천만, 최우선변제는 광역시(구)·그 밖(군)', () => {
    assert.equal(scopeThresholdOf('busan'), scopeThresholdOf('overcrowded'))
    assert.equal(scopeThresholdOf('busanGun'), scopeThresholdOf('overcrowded'))
    assert.deepEqual(smallTenantOf('busan'), smallTenantOf('metro'))
    assert.deepEqual(smallTenantOf('busanGun'), smallTenantOf('other'))
  })
  test('세종·파주·화성: 적용범위는 광역시와 같고 최우선변제는 그 밖의 지역', () => {
    assert.equal(scopeThresholdOf('sejongEtc'), scopeThresholdOf('metro'))
    assert.deepEqual(smallTenantOf('sejongEtc'), smallTenantOf('other'))
  })
})

describe('전환율 상한 — 영 §5(규칙 값만, 기준금리는 계산에 쓰지 않음)', () => {
  test('연 1할2푼(12%)과 기준금리의 4.5배', () => {
    assert.equal(CONVERSION_RATE_CAP.annualPct, 12)
    assert.equal(CONVERSION_RATE_CAP.baseRateMultiple, 4.5)
  })
})
