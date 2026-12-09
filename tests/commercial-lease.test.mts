/* 상가 환산보증금·임대료 인상 상한 계산기 — 상태·링크·요청 판정·부가세 경고·조항 목록·한 줄 답 (node:test)
   실행: npx tsx --test tests/commercial-lease.test.mts
   법정 계산(환산보증금·지역 기준·5% 상한·최우선변제)의 손계산 검산은 tests/golden/commercialLease.test.mts. */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  wonKo, pctText, dotDate, korDate, rateInput, parseRateBp, parseWon, mergeState, stateToQuery, queryToState, hasRequest, computeLease,
  verdictOf, diffText, summaryText, applies, regionRows, capRows, commercialLeaseQuickAnswer, APPLY_ROWS, DEFAULT_STATE,
  FORMULA_TEXT, CAP_PCT_TEXT, VAT_PCT_TEXT, CONVERSION_RULE_TEXT, CONVERSION_BREAK_EVEN_PCT, VERDICT_TEXT,
  type LeaseState,
} from '../app/tools/finance/commercial-lease/commercialLeaseUtils'
import { LEASE_REGIONS, MAX_DEPOSIT, MAX_MONTHLY_RENT, SCOPE_THRESHOLDS, SMALL_TENANT, calcCommercialLease } from '../lib/krCommercialLease'

const MAN = 10_000
const st = (o: Partial<LeaseState>): LeaseState => ({ ...DEFAULT_STATE, ...o })

describe('글자', () => {
  test('wonKo — 억·만·원 단위', () => {
    assert.equal(wonKo(690_000_000), '6억 9,000만원')
    assert.equal(wonKo(900_000_000), '9억원')
    assert.equal(wonKo(166_666), '16만 6,666원')
    assert.equal(wonKo(3_200_000), '320만원')
    assert.equal(wonKo(12_345), '1만 2,345원')
    assert.equal(wonKo(999), '999원')
    assert.equal(wonKo(0), '0원')
    assert.equal(wonKo(-5), '0원')
  })
  test('pctText·날짜', () => {
    assert.equal(pctText(5), '5%')
    assert.equal(pctText(2.666666), '2.67%')
    assert.equal(dotDate('2026-07-01'), '2026. 7. 1.')
    assert.equal(korDate('2019-04-02'), '2019년 4월 2일')
  })
  test('문구 조각은 lib 값으로 — 산식·상한·부가세·전환율', () => {
    assert.equal(FORMULA_TEXT, '보증금 + 월세 × 100')
    assert.equal(CAP_PCT_TEXT, '5%')
    assert.equal(VAT_PCT_TEXT, '10%')
    assert.equal(CONVERSION_RULE_TEXT, '연 12%와 한국은행 기준금리 × 4.5 중 낮은 비율')
    assert.ok(Math.abs(CONVERSION_BREAK_EVEN_PCT - 12 / 4.5) < 1e-12)
  })
})

describe('입력 정리', () => {
  test('rateInput — 숫자·소수점 하나, 정수 세 자리·소수 둘째 자리까지', () => {
    assert.equal(rateInput('05'), '5')
    assert.equal(rateInput('5.555'), '5.55')
    assert.equal(rateInput('1234'), '123')
    assert.equal(rateInput('.5'), '0.5')
    assert.equal(rateInput('5..1'), '5.1')
    assert.equal(rateInput('가5%'), '5')
    assert.equal(rateInput(''), '')
  })
  test('parseRateBp — 만분율, 비었거나 점 하나면 null, 100% 상한', () => {
    assert.equal(parseRateBp(''), null)
    assert.equal(parseRateBp('.'), null)
    assert.equal(parseRateBp('5'), 500)
    assert.equal(parseRateBp('5.01'), 501)
    assert.equal(parseRateBp('0.1'), 10)
    assert.equal(parseRateBp('250'), 10_000)
  })
  test('parseWon — 0~상한, 원 미만 버림', () => {
    assert.equal(parseWon('', MAX_DEPOSIT), 0)
    assert.equal(parseWon('123', MAX_DEPOSIT), 123)
    assert.equal(parseWon('999999999999', MAX_MONTHLY_RENT), MAX_MONTHLY_RENT)
  })
})

describe('저장값·링크', () => {
  test('mergeState — 모르는 값·잘못된 형식은 기본값', () => {
    assert.deepEqual(mergeState(null), DEFAULT_STATE)
    assert.deepEqual(mergeState([1, 2]), DEFAULT_STATE)
    const m = mergeState({ region: 'mars', deposit: '12a', rent: '300000', mode: 'x', rate: '5.555', newRent: '1'.repeat(13) })
    assert.equal(m.region, DEFAULT_STATE.region)
    assert.equal(m.deposit, DEFAULT_STATE.deposit)
    assert.equal(m.rent, '300000')
    assert.equal(m.mode, DEFAULT_STATE.mode)
    assert.equal(m.rate, DEFAULT_STATE.rate)
    assert.equal(m.newRent, DEFAULT_STATE.newRent)
    assert.equal(mergeState({ region: 'busanGun', mode: 'rate', rate: '6.5' }).region, 'busanGun')
  })
  test('링크 왕복 — 금액 요청', () => {
    const s = st({ region: 'metro', deposit: '30000000', rent: '2000000', newDeposit: '31500000', newRent: '' })
    const q = stateToQuery(s)
    assert.equal(q, 'r=metro&d=30000000&m=2000000&nd=31500000')
    assert.deepEqual(queryToState(new URLSearchParams(q)), s)
  })
  test('링크 왕복 — 인상률 요청', () => {
    const s = st({ region: 'ansanEtc', deposit: '0', rent: '1500000', mode: 'rate', rate: '7.5' })
    const back = queryToState(new URLSearchParams(stateToQuery(s)))
    assert.deepEqual(back, s)
  })
  test('보증금·월세가 둘 다 없으면 링크로 보지 않는다', () => {
    assert.equal(queryToState(new URLSearchParams('r=seoul')), null)
    assert.equal(queryToState(new URLSearchParams('d=abc&m=-1')), null)
  })
  test('잘못된 지역·인상률은 버리고 나머지는 연다', () => {
    const s = queryToState(new URLSearchParams('r=xx&d=1000&p=5.555&nm=2000'))!
    assert.equal(s.region, DEFAULT_STATE.region)
    assert.equal(s.deposit, '1000')
    assert.equal(s.rent, '0')
    assert.equal(s.mode, 'amount')
    assert.equal(s.newRent, '2000')
  })
  test('링크 금액은 상한에서 자른다', () => {
    const s = queryToState(new URLSearchParams(`d=${'9'.repeat(12)}&m=${'9'.repeat(12)}`))!
    assert.equal(s.deposit, String(MAX_DEPOSIT))
    assert.equal(s.rent, String(MAX_MONTHLY_RENT))
  })
  test('hasRequest — 금액 칸이 비면 요청 없음, 인상률은 숫자가 있어야', () => {
    assert.equal(hasRequest(DEFAULT_STATE), false)
    assert.equal(hasRequest(st({ newRent: '0' })), true)
    assert.equal(hasRequest(st({ mode: 'rate', rate: '.' })), false)
    assert.equal(hasRequest(st({ mode: 'rate', rate: '3' })), true)
  })
})

describe('계산 화면 값', () => {
  test('기본 입력 — 서울 5천만/300만, 환산 3억5천만, 요청 없음', () => {
    const v = computeLease(DEFAULT_STATE)
    assert.equal(v.r.converted, 35_000 * MAN)
    assert.equal(v.hasValue, true)
    assert.equal(v.request, null)
    assert.equal(v.rentRoom, (SCOPE_THRESHOLDS[0] - 5_000 * MAN) / 100)
  })
  test('빈 입력 — 값 없음', () => {
    assert.equal(computeLease(st({ deposit: '', rent: '' })).hasValue, false)
  })
  test('부가세 경고 — 부가세를 더하면 기준을 넘을 때만', () => {
    // 그 밖의 지역 5천만 + 320만 × 100 = 3억7천만(기준과 같음) → 부가세 32만 × 100 = 3,200만 더하면 초과
    const flip = computeLease(st({ region: 'other', deposit: '50000000', rent: '3200000' }))
    assert.equal(flip.r.fullyProtected, true)
    assert.equal(flip.vat.amount, 320_000)
    assert.equal(flip.vat.converted, 40_200 * MAN)
    assert.equal(flip.vat.flips, true)
    // 290만이면 3억4천만 + 2,900만 = 3억6,900만 → 그대로 기준 안
    assert.equal(computeLease(st({ region: 'other', deposit: '50000000', rent: '2900000' })).vat.flips, false)
    // 이미 기준을 넘으면 경고 대상이 아니다
    assert.equal(computeLease(st({ region: 'other', deposit: '50000000', rent: '3300000' })).vat.flips, false)
  })
  test('인상률 요청 — 같은 비율을 보증금·월세에, 원 미만 버림', () => {
    const ok = computeLease(st({ mode: 'rate', rate: '5' })).request!
    assert.equal(ok.deposit.to, 5_250 * MAN)
    assert.equal(ok.rent.to, 315 * MAN)
    assert.equal(ok.rent.within, true)
    const over = computeLease(st({ mode: 'rate', rate: '5.01' })).request!
    assert.equal(over.rent.to, 3_150_300)                     // 300만 × 5.01% = 150,300
    assert.equal(over.rent.within, false)
    assert.equal(over.ratePct, 5.01)
  })
  test('금액 요청 — 빈 칸은 지금 금액 그대로', () => {
    const q = computeLease(st({ newRent: '3300000' })).request!
    assert.equal(q.deposit.to, 5_000 * MAN)
    assert.equal(q.deposit.diff, 0)
    assert.equal(q.rent.diff, 30 * MAN)
    assert.equal(q.conversion, false)
  })
  test('보증금을 줄이고 월세를 올리면 전환일 수 있다 — 월세 판정은 따로 확인', () => {
    const v = computeLease(st({ newDeposit: '30000000', newRent: '3500000' }))
    assert.equal(v.request!.conversion, true)
    assert.equal(verdictOf(v.request!.rent, v, 'rent'), 'check')
    assert.equal(verdictOf(v.request!.deposit, v, 'deposit'), 'down')
  })
  test('판정 — 상한 안·초과·기준 초과(비율 상한 없음)', () => {
    const v = computeLease(st({ newRent: '3150000', newDeposit: '60000000' }))
    assert.equal(verdictOf(v.request!.rent, v, 'rent'), 'ok')
    assert.equal(verdictOf(v.request!.deposit, v, 'deposit'), 'over')
    const big = computeLease(st({ deposit: '100000000', rent: '9000000', newRent: '9900000' }))
    assert.equal(big.r.fullyProtected, false)
    assert.equal(verdictOf(big.request!.rent, big, 'rent'), 'free')
    assert.equal(VERDICT_TEXT.free, '비율 상한 없음')
  })
  test('인상 폭 글자', () => {
    const v = computeLease(st({ newRent: '3150000', newDeposit: '40000000' })).request!
    assert.equal(diffText(v.rent), '+150,000원 (+5%)')
    assert.equal(diffText(v.deposit), '−10,000,000원 (−20%)')
    assert.equal(diffText(computeLease(st({ newRent: '3150000' })).request!.deposit), '변동 없음')
  })
  test('결과 복사 글 — 판정·상한·최우선변제 줄(서버에는 링크 줄 없음)', () => {
    const s = st({ newRent: '3300000' })
    const text = summaryText(s, computeLease(s))
    assert.match(text, /환산보증금: 350,000,000원/)
    assert.match(text, /전부 적용/)
    assert.match(text, /월세 \+150,000원\(3,150,000원까지\)/)
    assert.match(text, /5% 초과/)
    assert.match(text, /최우선변제: 해당 없음/)
    assert.doesNotMatch(text, /NaN|undefined/)
  })
})

describe('조항 목록·표', () => {
  test('조문 번호가 겹치지 않는다(목록 key)', () => {
    assert.equal(new Set(APPLY_ROWS.map(r => r.jo)).size, APPLY_ROWS.length)
  })
  test('기준 이하 — 법 §2③ 조항 + 기준 이하 조항, §10의2는 빠진다', () => {
    const r = calcCommercialLease({ region: 'seoul', deposit: 5_000 * MAN, monthlyRent: 300 * MAN })
    const on = APPLY_ROWS.filter(row => applies(row, r)).map(row => row.jo)
    assert.ok(on.includes('제11조') && on.includes('제3조') && on.includes('제10조④') && on.includes('제19조의2'))
    assert.ok(!on.includes('제10조의2'))
    assert.ok(!on.includes('제14조'), '환산 3억5천만은 소액임차인 아님')
  })
  test('기준 초과 — §2③ 조항과 §10의2만', () => {
    const r = calcCommercialLease({ region: 'other', deposit: 1 * 100_000_000, monthlyRent: 300 * MAN })
    const on = APPLY_ROWS.filter(row => applies(row, r))
    assert.ok(on.every(row => row.scope === 'all' || row.scope === 'above'))
    assert.ok(on.some(row => row.jo === '제10조의2'))
  })
  test('소액임차인 — 최우선변제 줄이 켜진다', () => {
    const r = calcCommercialLease({ region: 'seoul', deposit: 2_000 * MAN, monthlyRent: 40 * MAN })
    assert.ok(APPLY_ROWS.some(row => row.jo === '제14조' && applies(row, r)))
  })
  test('지역표 — 고르기 칸마다 한 줄, lib 값 그대로', () => {
    const rows = regionRows()
    assert.equal(rows.length, LEASE_REGIONS.length)
    for (const row of rows) {
      assert.equal(row.threshold, SCOPE_THRESHOLDS[row.def.scopeTier])
      assert.equal(row.smallLimit, SMALL_TENANT[row.def.smallTier].limit)
      assert.equal(row.priority, SMALL_TENANT[row.def.smallTier].priority)
    }
  })
  test('상한표 — 지금 금액 + 5%(원 미만 버림)', () => {
    assert.deepEqual(capRows([3_333_333]), [{ amount: 3_333_333, cap: 166_666, after: 3_499_999 }])
  })
})

describe('한 줄 답', () => {
  test('산식·서울 기준·상한이 lib 값 그대로, em은 답 안에, 홈 한 줄은 34자 안', () => {
    const qa = commercialLeaseQuickAnswer()
    assert.ok(qa.a.includes(FORMULA_TEXT))
    assert.ok(qa.a.includes(wonKo(SCOPE_THRESHOLDS[0])))
    assert.ok(qa.a.includes(CAP_PCT_TEXT))
    assert.ok(qa.em && qa.a.includes(qa.em))
    assert.ok([...qa.short].length <= 34, qa.short)
  })
})
