/* DSR·카드 할부 계산기 — 규제·법정 수치의 단일 소스(lib/krLoanRules·lib/krFinancialIncomeTax) 연결 회귀 테스트 (node:test)
   실행: npx tsx --test tests/loan-legal-text.test.mts
   - dsrUtils의 계산 상수(스트레스 단계 적용률·주택가격별 한도)와 계산기 기본값이 lib 값에서 나온다.
   - 페이지·계산기 문구에 지금의 lib 값을 손으로 다시 치지 않는다(규제가 바뀌면 lib 한 파일만 고치게). 금지 문구도 lib 값으로 만든다. */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  STRESS_PHASES, CURRENT_PHASE, DSR_DEFAULTS, DSR_LIMIT_PCT, PRICE_CAP_TEXT, PRICE_CAP_AMOUNTS, PRICE_CAP_RANGE_TEXT,
  priceCapLoan, appliedStressRate, pctNum, pctText, eokText, fmtManwon, dotDay, untilText, localDeferralActive,
} from '../app/tools/finance/dsr/dsrUtils'
import {
  DSR_LIMIT_RATIO, DSR_LIMIT_RATIO_NONBANK, LTV_NON_REGULATED, LTV_FIRST_TIME_MAX, LTV_REGULATED_NO_HOME,
  STRESS_RATE_DEFAULT, STRESS_RATE_REGULATED, STRESS_RATE_FLOOR, STRESS_RATE_CEILING, STRESS_DSR_PHASES,
  MORTGAGE_CAP_TIERS_MAN, MORTGAGE_MAX_YEARS_REGULATED, CREDIT_LOAN_STRESS_OVER_MAN, DSR_BORROWER_TOTAL_LOAN_OVER_MAN,
  DSR_EXEMPT_SMALL_LOAN_MAN, DSR_DEBT_TERM_YEARS as T, DSR_CREDIT_AMORTIZING_MIN_SHARE, DSR_OFFICETEL_GRACE_MAX_YEARS,
  LEGAL_MAX_INTEREST_RATE, CARD_INSTALLMENT_DEFENSE_MIN_PRICE_MAN, INSTALLMENT_MIN_PAYMENTS, mortgagePriceCapMan,
  STRESS_LOCAL_MORTGAGE_DEFERRAL,
} from '../lib/krLoanRules'
import { GENERAL_FIN_TAX_PCT } from '../lib/krFinancialIncomeTax'

describe('dsrUtils — 계산 상수·기본값은 lib/krLoanRules에서', () => {
  test('스트레스 단계 적용률 = STRESS_DSR_PHASES, 현행 3단계', () => {
    assert.deepEqual(STRESS_PHASES.map(p => [p.id, p.ratio]), STRESS_DSR_PHASES.map(p => [p.phase, p.ratio]))
    assert.deepEqual(STRESS_PHASES.map(p => p.label), STRESS_DSR_PHASES.map(p => `${p.phase}단계 (${pctText(p.ratio)})`))
    assert.equal(CURRENT_PHASE.id, 3)
  })
  test('주택가격별 한도 = mortgagePriceCapMan (구간 경계·특수값 포함)', () => {
    const edges = MORTGAGE_CAP_TIERS_MAN.flatMap(t => Number.isFinite(t.upTo) ? [t.upTo - 1, t.upTo, t.upTo + 0.5, t.upTo + 1] : [])
    for (const p of [-1, 0, 50_000, ...edges, 1e9, Infinity, NaN]) assert.equal(priceCapLoan(p), mortgagePriceCapMan(p), String(p))
  })
  test('계산기 기본값 = 은행권 DSR 한도 · 비규제 LTV · 기준 스트레스 금리(일반)', () => {
    assert.equal(DSR_DEFAULTS.dsrLimitPct, pctNum(DSR_LIMIT_RATIO))
    assert.equal(DSR_DEFAULTS.ltvLimitPct, LTV_NON_REGULATED)
    assert.equal(DSR_DEFAULTS.baseStressPct, STRESS_RATE_DEFAULT)
    assert.equal(appliedStressRate(DSR_DEFAULTS.baseStressPct, CURRENT_PHASE, 'variable'), STRESS_RATE_DEFAULT * CURRENT_PHASE.ratio)
  })
  test('퍼센트 글자에 부동소수 꼬리가 없다', () => {
    for (const r of [DSR_LIMIT_RATIO, DSR_LIMIT_RATIO_NONBANK, DSR_CREDIT_AMORTIZING_MIN_SHARE, LEGAL_MAX_INTEREST_RATE, ...STRESS_DSR_PHASES.map(p => p.ratio)]) {
      assert.match(pctText(r), /^\d+(\.\d{1,2})?%$/, String(r))
    }
  })
  test('주택가격별 한도 문구는 구간표에서 만든다', () => {
    const caps = MORTGAGE_CAP_TIERS_MAN.map(t => eokText(t.cap))
    assert.equal(PRICE_CAP_AMOUNTS, caps.join('/'))
    assert.equal(PRICE_CAP_TEXT.split(' · ').length, MORTGAGE_CAP_TIERS_MAN.length)
    assert.equal(PRICE_CAP_RANGE_TEXT.split(' / ').length, MORTGAGE_CAP_TIERS_MAN.length)
    for (const c of caps) { assert.ok(PRICE_CAP_TEXT.includes(c)); assert.ok(PRICE_CAP_RANGE_TEXT.includes(c)) }
  })
})

/** 주석을 뺀 소스 — 주석의 설명용 숫자는 검사하지 않는다(URL의 '//'는 앞이 공백이 아니라 남는다) */
const code = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|\s)\/\/.*$/gm, '$1')

describe('문구에 규제·법정 수치를 손으로 치지 않는다(lib 한 파일만 고치게)', () => {
  const p1 = (v: number) => v.toFixed(1)
  const p2 = (v: number) => v.toFixed(2)
  const dsrBad = [
    `DSR ${DSR_LIMIT_PCT}%`, `LTV ${LTV_NON_REGULATED}%`, `LTV ${LTV_REGULATED_NO_HOME}%`, `은행 ${DSR_LIMIT_PCT} /`,
    `2금융 ${pctNum(DSR_LIMIT_RATIO_NONBANK)}`, `2금융권 ${pctText(DSR_LIMIT_RATIO_NONBANK)}`, `생애최초 ${LTV_FIRST_TIME_MAX}`, `최대 ${LTV_FIRST_TIME_MAX}%`,
    `${p1(STRESS_RATE_REGULATED)}%p`, `${p2(STRESS_RATE_REGULATED)}%p`, `${p2(STRESS_RATE_DEFAULT)}%p`,
    `하한 ${p1(STRESS_RATE_FLOOR)}`, `상한 ${p1(STRESS_RATE_CEILING)}`, `가산 +${p1(STRESS_RATE_DEFAULT)}%p`, `기준 ${p1(STRESS_RATE_DEFAULT)}%p`,
    ...STRESS_DSR_PHASES.map(p => `+${p2(STRESS_RATE_FLOOR * p.ratio)}%p`),
    `${eokText(MORTGAGE_CAP_TIERS_MAN[0].upTo)} 이하 ${eokText(MORTGAGE_CAP_TIERS_MAN[0].cap)}`, PRICE_CAP_AMOUNTS,
    `만기 최장 ${MORTGAGE_MAX_YEARS_REGULATED}년`, `${fmtManwon(CREDIT_LOAN_STRESS_OVER_MAN)}을 초과`, `${fmtManwon(DSR_BORROWER_TOTAL_LOAN_OVER_MAN)} 초과 차주`,
    `${fmtManwon(DSR_EXEMPT_SMALL_LOAN_MAN)} 이하 소액대출`,
    ...[T.mortgageBulletMax, T.interimRelocation, T.jeonseDepositCollateral, T.nonHousingCollateral, T.otherCollateral, T.credit].map(y => `÷ ${y}년`),
    `${T.creditAmortizingMin}~${T.creditAmortizingMax}년`, `(${T.cardLoanAmortizingMax}년 이내)`, `(${T.cardLoanOtherMax}년 이내)`, `향후 ${T.otherLoanYears}년간`,
    `총 대출액의 ${pctText(DSR_CREDIT_AMORTIZING_MIN_SHARE)}`, `거치기간이 ${DSR_OFFICETEL_GRACE_MAX_YEARS}년을`,
    `${untilText(STRESS_LOCAL_MORTGAGE_DEFERRAL.until)}까지`, dotDay(STRESS_LOCAL_MORTGAGE_DEFERRAL.announced),
  ]
  for (const f of ['../app/tools/finance/dsr/page.tsx', '../app/tools/finance/dsr/DsrClient.tsx']) {
    test(f.split('/').slice(-2).join('/'), () => {
      const src = code(f)
      for (const bad of dsrBad) assert.ok(!src.includes(bad), `${f}에 '${bad}'`)
    })
  }
  test('installment/page.tsx', () => {
    const src = code('../app/tools/finance/installment/page.tsx')
    const legalMax = pctText(LEGAL_MAX_INTEREST_RATE)
    for (const bad of [`연 ${legalMax}`, `최고금리(연 ${legalMax})`, `${GENERAL_FIN_TAX_PCT}%`, `${CARD_INSTALLMENT_DEFENSE_MIN_PRICE_MAN}만원 이상`, `${INSTALLMENT_MIN_PAYMENTS}개월 이상`]) {
      assert.ok(!src.includes(bad), `installment/page.tsx에 '${bad}'`)
    }
  })
})

describe('지방 주담대 스트레스 DSR 유예 기한 문구', () => {
  test('기한·발표일 글자', () => {
    assert.equal(untilText('2026-12-31'), '2026년 말')
    assert.equal(untilText('2026-06-30'), '2026년 상반기')
    assert.equal(untilText('2027-03-31'), '2027.3.31')
    assert.equal(dotDay('2026-06-18'), '2026.6.18')
  })
  test('기한은 발표일 뒤, 날짜 형식', () => {
    const { until, announced } = STRESS_LOCAL_MORTGAGE_DEFERRAL
    for (const d of [until, announced]) assert.match(d, /^\d{4}-\d{2}-\d{2}$/)
    assert.ok(announced < until)
  })
  test('기한 날까지는 유예 중, 다음 날부터 \'유예됐음\' 문구 (빌드 날짜로 바뀐다)', () => {
    const { until } = STRESS_LOCAL_MORTGAGE_DEFERRAL
    const [y, m, d] = until.split('-').map(Number)
    const t = new Date(y, m - 1, d + 1)
    const next = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
    assert.equal(localDeferralActive(until), true)
    assert.equal(localDeferralActive(next), false)
    assert.equal(localDeferralActive('2026-12-31'), until >= '2026-12-31')
  })
})
