/* 상가 환산보증금·임대료 인상 상한 계산기 — 문구 속 법정 수치의 단일 소스(lib/krCommercialLease) 연결 회귀 테스트 (node:test)
   실행: npx tsx --test tests/commercial-lease-legal-text.test.mts
   - 'lib 값 —' 테스트: 문구가 기대는 lib 상수의 지금 값(근거 조문은 lib 주석). 법이 바뀌어 lib를 고치면 여기도 같이 고친다.
   - 파일별 테스트: 페이지·계산기·문구 조각 파일에 지역 기준 금액·최우선변제액·환산 배수·5% 상한·기간·전환율·시행일·법령 번호를
     손으로 다시 치지 않는다(법이 바뀌면 lib 한 파일만 고치게). 금지 문구도 lib 값으로 만든다.
   (2026-12-09) */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { noHandTyped, wonForms, rateForms } from './legalText.mjs'
import {
  COMMERCIAL_LEASE_LAW, RENT_MULTIPLIER, SCOPE_THRESHOLDS, SCOPE_THRESHOLDS_FROM, SMALL_TENANT, SMALL_TENANT_FROM, PRIORITY_BUILDING_SHARE,
  INCREASE_CAP, INCREASE_CAP_PCT, INCREASE_INTERVAL_YEARS, CONVERSION_RATE_CAP, RENEWAL, MIN_TERM_YEARS, PREMIUM_PROTECTION,
  ARREARS_TERMS, CLOSURE_TERMINATION, JEONNAM_GWANGJU_FROM, FEE_STATEMENT_FROM,
} from '../lib/krCommercialLease'
import { VAT_RATE } from '../lib/krVat'

const EOK = 100_000_000
const MAN = 10_000

test('lib 값 — 상가건물 임대차보호법·시행령(2026-12-09 현행)', () => {
  assert.equal(RENT_MULTIPLIER, 100)                                                       // 영 §2③
  assert.deepEqual([...SCOPE_THRESHOLDS], [9 * EOK, 69_000 * MAN, 54_000 * MAN, 37_000 * MAN])  // 영 §2①
  assert.equal(SCOPE_THRESHOLDS_FROM, '2019-04-02')
  assert.deepEqual(SMALL_TENANT.map(t => [t.limit, t.priority]), [                        // 영 §6 · 영 §7①
    [6_500 * MAN, 2_200 * MAN], [5_500 * MAN, 1_900 * MAN], [3_800 * MAN, 1_300 * MAN], [3_000 * MAN, 1_000 * MAN],
  ])
  assert.equal(SMALL_TENANT_FROM, '2014-01-01')
  assert.deepEqual(PRIORITY_BUILDING_SHARE, { num: 1, den: 2 })                           // 영 §7② · 법 §14③
  assert.deepEqual(INCREASE_CAP, { num: 5, den: 100, from: '2018-01-26' })                // 영 §4
  assert.equal(INCREASE_CAP_PCT, 5)
  assert.equal(INCREASE_INTERVAL_YEARS, 1)                                                 // 법 §11②
  assert.deepEqual(CONVERSION_RATE_CAP, { annualPct: 12, baseRateMultiple: 4.5 })          // 영 §5
  assert.deepEqual(RENEWAL, { requestFromMonths: 6, requestToMonths: 1, maxTotalYears: 10, implicitYears: 1, tenantNoticeMonths: 3 })
  assert.equal(MIN_TERM_YEARS, 1)                                                          // 법 §9①
  assert.deepEqual(PREMIUM_PROTECTION, { fromMonthsBeforeEnd: 6, claimYears: 3 })          // 법 §10의4
  assert.equal(ARREARS_TERMS, 3)                                                           // 법 §10의8
  assert.deepEqual(CLOSURE_TERMINATION, { restrictedMonths: 3, effectiveMonths: 3 })       // 법 §11의2
  assert.equal(JEONNAM_GWANGJU_FROM, '2026-07-01')                                         // 특별법 부칙 §1
  assert.equal(FEE_STATEMENT_FROM, '2026-05-12')                                           // 법률 제21083호 부칙 §2(§19의2)
  assert.equal(COMMERCIAL_LEASE_LAW.act.no, '법률 제21083호')
  assert.equal(COMMERCIAL_LEASE_LAW.decree.no, '대통령령 제36423호')
})

/** 6억9천만 → '6억9천만'·'6억 9천만' / 6,500만 → '6천500만'·'6천5백만' / 3,000만 → '3천만' */
function shortForms(v: number): string[] {
  const out: string[] = []
  const eok = Math.floor(v / EOK)
  const restMan = (v % EOK) / MAN
  if (eok > 0 && restMan > 0 && restMan % 1_000 === 0) out.push(`${eok}억${restMan / 1_000}천만`, `${eok}억 ${restMan / 1_000}천만`, `${eok}억 ${restMan / 1_000}천만원`)
  if (eok === 0 && restMan >= 1_000) {
    const th = Math.floor(restMan / 1_000), rest = restMan % 1_000
    if (rest === 0) out.push(`${th}천만`)
    else out.push(`${th}천${rest}만`, `${th}천 ${rest}만`, ...(rest % 100 === 0 ? [`${th}천${rest / 100}백만`] : []))
  }
  return out
}
/** 'YYYY-MM-DD' → '2019. 4. 2.'·'2019.4.2'·'2019년 4월 2일' */
const dateForms = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return [`${y}. ${m}. ${d}.`, `${y}.${m}.${d}`, `${y}년 ${m}월 ${d}일`]
}

const BAD = [
  // 지역 기준(영 §2①)·소액임차인 기준(영 §6)·일정액(영 §7①)
  ...SCOPE_THRESHOLDS.flatMap(v => [...wonForms(v), ...shortForms(v)]),
  ...SMALL_TENANT.flatMap(t => [...wonForms(t.limit), ...shortForms(t.limit), ...wonForms(t.priority), ...shortForms(t.priority)]),
  // 환산 배수(영 §2③)
  `× ${RENT_MULTIPLIER}`, `×${RENT_MULTIPLIER}`, `x ${RENT_MULTIPLIER}`, `${RENT_MULTIPLIER}배`, `1분의 ${RENT_MULTIPLIER}`, `${RENT_MULTIPLIER}을 곱`, `${RENT_MULTIPLIER}를 곱`,
  // 증액 상한(영 §4)·재청구 제한(법 §11②)
  `${INCREASE_CAP_PCT}%`, `${INCREASE_CAP_PCT} %`, `${INCREASE_CAP_PCT}퍼센트`, `${INCREASE_CAP.den}분의 ${INCREASE_CAP.num}`, `${INCREASE_CAP.den}분의${INCREASE_CAP.num}`,
  `${INCREASE_INTERVAL_YEARS}년`, `${MIN_TERM_YEARS}년`,
  // 갱신·권리금·연체·폐업 기간(법 §10·§10의4·§10의8·§11의2)
  `${RENEWAL.requestFromMonths}개월`, `${RENEWAL.requestToMonths}개월`, `${RENEWAL.maxTotalYears}년`, `${RENEWAL.implicitYears}년`, `${RENEWAL.tenantNoticeMonths}개월`,
  `${PREMIUM_PROTECTION.fromMonthsBeforeEnd}개월`, `${PREMIUM_PROTECTION.claimYears}년`, `${ARREARS_TERMS}기`,
  `${CLOSURE_TERMINATION.restrictedMonths}개월`, `${CLOSURE_TERMINATION.effectiveMonths}개월`,
  // 전환율(영 §5)
  `${CONVERSION_RATE_CAP.annualPct}%`, '1할2푼', '1할 2푼', `× ${CONVERSION_RATE_CAP.baseRateMultiple}`, `×${CONVERSION_RATE_CAP.baseRateMultiple}`, `${CONVERSION_RATE_CAP.baseRateMultiple}배`,
  // 최우선변제 한도(영 §7②)
  `${PRIORITY_BUILDING_SHARE.den}분의 ${PRIORITY_BUILDING_SHARE.num}`, `${PRIORITY_BUILDING_SHARE.num}/${PRIORITY_BUILDING_SHARE.den}`,
  // 부가세율(krVat)
  ...rateForms(VAT_RATE),
  // 시행일·법령 번호
  ...dateForms(SCOPE_THRESHOLDS_FROM), ...dateForms(SMALL_TENANT_FROM), ...dateForms(INCREASE_CAP.from), ...dateForms(JEONNAM_GWANGJU_FROM), ...dateForms(FEE_STATEMENT_FROM),
  ...dateForms(COMMERCIAL_LEASE_LAW.act.effective), ...dateForms(COMMERCIAL_LEASE_LAW.decree.effective),
  COMMERCIAL_LEASE_LAW.act.no, COMMERCIAL_LEASE_LAW.decree.no,
]

test('금지 문구 — 꼴이 만들어졌는지(자기 점검)', () => {
  for (const s of ['6억9천만', '6억 9천만', '9억', '6,500만원', '6천500만', '6천5백만', '3천만', '2천200만', '1천만', '× 100', '5%', '100분의 5', '1년', '6개월',
    '12%', '× 4.5', '2분의 1', '10%', '2019. 4. 2.', '2014년 1월 1일', '2026. 7. 1.', '법률 제21083호']) {
    assert.ok(BAD.includes(s), `금지 문구에 '${s}'가 없다`)
  }
})

noHandTyped([
  'app/tools/finance/commercial-lease/page.tsx',
  'app/tools/finance/commercial-lease/CommercialLeaseClient.tsx',
  'app/tools/finance/commercial-lease/commercialLeaseUtils.ts',
], BAD)
