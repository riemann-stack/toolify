import Link from 'next/link'
import DsrClient from './DsrClient'
import AdSlot from '@/components/AdSlot'
import { buildMetadata } from '@/lib/seo'
import UpdatedMeta from '@/components/UpdatedMeta'
import { GuideDivider } from '@/components/ToolSection'
import Faq from '@/components/Faq'
import Callout from '@/components/Callout'
import {
  calcDsr, principalFromAnnual, appliedStressRate, rateTypeFactor, fmtManwon, pctText, dotDay, untilText, localDeferralActive, type RateType,
  STRESS_PHASES, CURRENT_PHASE, DSR_DEFAULTS, DSR_LIMIT_PCT, PRICE_CAP_TEXT, PRICE_CAP_AMOUNTS, PRICE_CAP_RANGE_TEXT,
} from './dsrUtils'
import {
  DSR_LIMIT_RATIO, DSR_LIMIT_RATIO_NONBANK, LTV_NON_REGULATED, LTV_FIRST_TIME_MAX, LTV_REGULATED_NO_HOME,
  STRESS_RATE_DEFAULT, STRESS_RATE_REGULATED, STRESS_RATE_FLOOR, STRESS_RATE_CEILING,
  CREDIT_LOAN_STRESS_OVER_MAN, DSR_BORROWER_TOTAL_LOAN_OVER_MAN, DSR_EXEMPT_SMALL_LOAN_MAN, MORTGAGE_MAX_YEARS_REGULATED,
  DSR_DEBT_TERM_YEARS as TERM, DSR_CREDIT_AMORTIZING_MIN_SHARE, DSR_OFFICETEL_GRACE_MAX_YEARS,
  STRESS_LOCAL_MORTGAGE_DEFERRAL as LOCAL_DEFERRAL,
  STRESS_RATE_TYPE_RATIOS, STRESS_FIXED_SHARE_BOUNDS, STRESS_FIXED_MIN_YEARS,
} from '@/lib/krLoanRules'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'
import { todayStr } from '@/lib/date'

export const metadata = buildMetadata({
  path: '/tools/finance/dsr',
  title: 'DSR·LTV·스트레스DSR 계산기 — 내 대출 한도 한 번에',
  description:
    '연소득·기존 대출·집값·금리 한 번 입력으로 DSR(총부채원리금상환비율)·LTV(담보인정비율)·스트레스 DSR을 동시에 계산. 변동·혼합·고정금리별 스트레스 가산금리 반영해 최대 대출 한도까지.',
  keywords: [
    'DSR 계산기', 'LTV 계산기', '스트레스DSR 계산기', '스트레스 DSR 3단계',
    '총부채원리금상환비율', '담보인정비율', '주택담보대출 한도', '대출 한도 계산',
    `DSR ${DSR_LIMIT_PCT}%`, `LTV ${LTV_NON_REGULATED}%`, '변동금리 스트레스금리', '주담대 한도',
  ],
})

const card: React.CSSProperties = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '16px 20px' }

/* ── 본문 예시·표 — 계산기와 같은 엔진(dsrUtils)·같은 규제 수치(lib/krLoanRules)로 빌드 시점 계산 ── 금액 단위: 만원
   문구 속 규제 숫자(DSR·LTV 한도, 스트레스 금리, 주택가격별 한도, 〈표 3〉 산정만기 등)도 모두 lib 값을 보간한다 */
const approx = (man: number) => `약 ${fmtManwon(Math.round(man / 100) * 100)}`
const num = (man: number) => Math.round(man).toLocaleString('ko-KR')
/** 계산기 기본값(3단계·변동형)의 스트레스 가산(%p) = 기준 스트레스 금리 × 단계율 × 유형율(변동형 전액) */
const DEFAULT_VARIABLE_ADD = appliedStressRate(DSR_DEFAULTS.baseStressPct, CURRENT_PHASE, 'variable')
/** 지방(수도권 외) 주담대 유예 — 2단계 적용률, 기한은 lib STRESS_LOCAL_MORTGAGE_DEFERRAL.
 *  빌드 날짜(KST)가 기한을 넘으면 문구가 '…까지 유예됐음 — 그 뒤는 금융위 발표 확인'으로 바뀐다 */
const PHASE2 = STRESS_PHASES.find(p => p.id === 2)!
const LOCAL_ON = localDeferralActive(todayStr())
const LOCAL_UNTIL = untilText(LOCAL_DEFERRAL.until)
/** 본문 예시: 연소득 6,000만 · 기존 대출 연 300만 · 집값 5억 · 4.5% · 30년 · 변동형 · 계산기 기본 규제값(DSR_DEFAULTS · 3단계) */
const EX_RATE = 4.5
const EX = calcDsr({
  annualIncome: 6_000, existingAnnual: 300, homePrice: 50_000, loanAmount: 30_000, ratePct: EX_RATE, years: 30,
  method: 'equal', rateType: 'variable',
  dsrLimitPct: DSR_DEFAULTS.dsrLimitPct, ltvLimitPct: DSR_DEFAULTS.ltvLimitPct, baseStressPct: DSR_DEFAULTS.baseStressPct,
  phase: CURRENT_PHASE,
})
/** 스트레스 가산으로 줄어드는 한도 비율 — 변동형 3단계(+1.5%p), 명목 4.0%·30년 */
const STRESS_CUT_PCT = (1 - principalFromAnnual(100, 4.0 + DEFAULT_VARIABLE_ADD, 30, 'equal') / principalFromAnnual(100, 4.0, 30, 'equal')) * 100
/** 연소득별 한도 표 — 명목 4.0% · 40년 · 원리금균등 · 기존 대출 0 · 은행권 DSR 한도 · 기준 스트레스 1.5%p · 3단계 */
const MATRIX_RATE = 4.0
const MATRIX_YEARS = 40
const MATRIX_INCOMES = [4_000, 6_000, 8_000]
const MATRIX_TYPES: { t: RateType; label: string }[] = [
  { t: 'variable', label: '변동형 — 가산 전액' },
  { t: 'mixed', label: `혼합형 — ${pctText(rateTypeFactor('mixed', CURRENT_PHASE.id))}` },
  { t: 'periodic', label: `주기형 — ${pctText(rateTypeFactor('periodic', CURRENT_PHASE.id))}` },
]
const MATRIX = MATRIX_TYPES.map(({ t, label }) => {
  const rate = MATRIX_RATE + appliedStressRate(DSR_DEFAULTS.baseStressPct, CURRENT_PHASE, t)
  return { label, rate, cells: MATRIX_INCOMES.map((inc) => principalFromAnnual(inc * DSR_LIMIT_RATIO, rate, MATRIX_YEARS, 'equal')) }
})
/** 단계표 — 적용률은 lib, 변동형 가산 = 기준 스트레스 금리 하한 × 적용률(각 단계 시행 당시 기준 금리가 하한), 시행 시기·범위는 이력 */
const PHASE_SCOPE: Record<1 | 2 | 3, string> = {
  1: '2024.2월 — 은행 주담대',
  2: '2024.9월 — 은행 주담대·신용, 2금융 주담대',
  3: '2025.7.1 — 전 업권 사실상 모든 가계대출',
}
const PHASE_ROWS = STRESS_PHASES.map(p => [`${p.id}단계`, pctText(p.ratio), `+${(STRESS_RATE_FLOOR * p.ratio).toFixed(2)}%p`, PHASE_SCOPE[p.id]])
/** 혼합·주기형 적용비율 표 — lib STRESS_RATE_TYPE_RATIOS(금융위원회 공고 제2026-362호 표). 열: 고정기간(주기) 5년 미만 · 만기 대비 비중 구간 · 70% 이상 */
const PHASE2_ID = 2 as const
const pct0 = (r: number) => `${Math.round(r * 100)}%`
const SHARE_HEADS = [
  `${STRESS_FIXED_MIN_YEARS}년 미만`,
  `${pct0(STRESS_FIXED_SHARE_BOUNDS[0])} 미만`,
  `${pct0(STRESS_FIXED_SHARE_BOUNDS[0])}~${pct0(STRESS_FIXED_SHARE_BOUNDS[1])}`,
  `${pct0(STRESS_FIXED_SHARE_BOUNDS[1])}~${pct0(STRESS_FIXED_SHARE_BOUNDS[2])}`,
  `${pct0(STRESS_FIXED_SHARE_BOUNDS[2])} 이상`,
]
/** 만기 30년일 때 각 구간의 고정기간(년) — 비중 경계 × 30년 */
const SHARE_YEARS_30 = [0, ...STRESS_FIXED_SHARE_BOUNDS].map(b => Math.round(b * 30))
const TYPE_RATIO_ROWS = (['mixed', 'periodic'] as const).flatMap(t => ([CURRENT_PHASE.id, PHASE2_ID] as const).map(ph => ({
  label: `${t === 'mixed' ? '혼합형' : '주기형'} · ${ph === CURRENT_PHASE.id ? `${ph}단계` : '1·2단계'}`,
  cells: ['100%', ...STRESS_RATE_TYPE_RATIOS[ph][t].map(pctText), '미적용'],
})))

/** 마이너스통장 예시(〈표 3〉 주1 + 신용대출 분할상환 외) — 한도 5,000만을 한 푼도 안 써도 한도 ÷ 산정만기가 연 원금,
    연소득 6,000만의 DSR 한도 상환여력 중 그 비중 */
const MINUS_LIMIT = 5_000
const MINUS_INCOME = 6_000
const MINUS_PRINCIPAL = MINUS_LIMIT / TERM.credit
const MINUS_CAPACITY = MINUS_INCOME * DSR_LIMIT_RATIO
const MINUS_SHARE_PCT = (MINUS_PRINCIPAL / MINUS_CAPACITY) * 100

const FAQ_LD = [
              {
                q: 'DSR과 DTI는 어떻게 다른가요?',
                a: `<strong>DSR</strong>은 「모든 대출」의 연간 원리금을, <strong>DTI</strong>는 「주택담보대출 원리금 + 기타 대출은 이자만」을 따집니다. 즉 DSR이 더 엄격합니다. 현재 한국의 대출 규제는 DSR 중심이며, DSR ${DSR_LIMIT_PCT}%(은행권)가 핵심 기준입니다.`,
              },
              {
                q: '스트레스 DSR이 적용되면 한도가 얼마나 줄어드나요?',
                a: `같은 조건에서 변동형 + 3단계(가산 +${DEFAULT_VARIABLE_ADD.toFixed(1)}%p)면 대략 <strong>15% 안팎 한도가 감소</strong>합니다. 예를 들어 명목금리 4.0%·만기 30년·원리금균등이면 한도가 약 ${STRESS_CUT_PCT.toFixed(1)}% 줄어듭니다(계산기 엔진 기준). 만기가 길수록, 가산금리가 클수록, 금리 변동 위험이 큰 상품(변동형)일수록 감소폭이 커집니다. 순수 고정금리는 스트레스 가산이 0이라 한도 손해가 없습니다.`,
              },
              {
                q: '왜 LTV는 충분한데 대출이 안 나오나요?',
                a: `소득 대비 부담(DSR)에서 막혔기 때문입니다. 집값이 비싸 LTV 여유가 있어도, 연소득이 적거나 기존 대출이 많으면 DSR ${DSR_LIMIT_PCT}%를 먼저 초과합니다. 본 계산기는 「최종 한도」 옆에 LTV/DSR 중 어디에 묶였는지 표시합니다.`,
              },
              {
                q: '신용대출도 DSR에 포함되나요?',
                a: `네. 다만 대출 종류마다 <strong>부채산정방식이 서로 다릅니다</strong> — 은행업감독업무시행세칙 [별표18] 「표 3」(총부채원리금상환비율 부채산정방식)에 규정된 사항이지 통용 관행이 아닙니다. 신용대출은 <strong>대출총액 ÷ ${TERM.credit}년</strong>(분할상환 외)이 기본값이고, 「${TERM.creditAmortizingMin}~${TERM.creditAmortizingMax}년」은 거치기간 없이 분기별·월별로 균등분할상환하면서 분할상환 금액이 총 대출액의 ${pctText(DSR_CREDIT_AMORTIZING_MIN_SHARE)} 이상인 분할상환 신용대출에만 적용되는 예외(약정만기 ${TERM.creditAmortizingMin}년 이상 ${TERM.creditAmortizingMax}년 이내)입니다. 마이너스통장 같은 한도대출은 주1)에 따라 <strong>쓰지 않은 한도까지 포함한 한도금액</strong>이 대출총액이 됩니다. 반면 장기카드대출(카드론)은 약정만기(분할상환 ${TERM.cardLoanAmortizingMax}년 이내·그 외 ${TERM.cardLoanOtherMax}년 이내), 자동차할부·학자금대출·단기카드대출·대부업대출 등 「기타대출」은 <strong>향후 ${TERM.otherLoanYears}년간 실제 상환액</strong>으로 잡혀 산정 논리가 아예 다릅니다(다만 할부·리스·단기카드대출은 같은 별표18의 「DSR 적용 제외」 목록에도 함께 열거돼 있어, 실제 반영 여부는 거래 금융회사에 확인해야 합니다). 이자는 전 항목 공통으로 실제 부담액이 반영됩니다. 여기에 2025.6.27 대책으로 신용대출 총한도 자체도 차주 연소득 이내로 제한되며, 잔액이 ${fmtManwon(CREDIT_LOAN_STRESS_OVER_MAN)}을 초과하면 신용대출에도 스트레스 금리가 붙습니다. 주담대 한도를 늘리려면 기존 대출부터 정리하는 게 효과적입니다.`,
              },
              {
                q: `계산기의 기본값(DSR ${DSR_DEFAULTS.dsrLimitPct}%·LTV ${DSR_DEFAULTS.ltvLimitPct}%·스트레스 ${DSR_DEFAULTS.baseStressPct.toFixed(1)}%p)을 믿어도 되나요?`,
                a: `기본값은 <strong>비규제지역 일반 기준과 일치</strong>합니다 — DSR ${DSR_DEFAULTS.dsrLimitPct}%는 은행업감독규정, 스트레스 ${DSR_DEFAULTS.baseStressPct.toFixed(1)}%p는 3단계 기준 스트레스 금리(2025.7.1 시행)가 근거입니다. 다만 수도권·규제지역 주담대는 스트레스 금리 ${STRESS_RATE_REGULATED.toFixed(1)}%p·LTV ${LTV_REGULATED_NO_HOME}%·주택가격별 한도(${PRICE_CAP_AMOUNTS})가 별도 적용되는 등 지역·상품에 따라 달라지므로, 정확한 본인 적용값은 거래 은행이나 금융위 공시로 확인하고 [규제 기준값 수정]에서 직접 넣어 보세요. 주택가격별 한도는 「수도권·규제지역 주택 구입 목적 주담대」를 체크하면 함께 반영됩니다.`,
              },
              {
                q: '전세자금대출도 DSR에 들어가나요?',
                a: '전세자금대출은 은행 DSR 산정에서 <strong>제외되는 대출로 열거</strong>돼 있습니다(은행업감독업무시행세칙 별표18 — 단, 보증금을 담보로 받는 「전세보증금담보대출」은 제외 대상이 아니라 DSR에 들어갑니다). 다만 2025.10.15 대책으로 <strong>1주택자가 수도권·규제지역에서 받는 전세대출은 이자상환분이 DSR에 반영</strong>됩니다(2025.10.29 시행, 원금은 미반영). 본 계산기에서는 「기존 대출 연 상환액」 칸에 본인 상황에 맞는 금액을 직접 넣어 계산하세요.',
              },
            ]

export default function DsrPage() {
  return (
    <ToolPage width={760} slug="/tools/finance/dsr">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/finance/dsr" />DSR·LTV·스트레스DSR 계산기
      </h1>
      <p className="tp-lead">
        연소득·기존 대출·집값·금리를 <strong style={{ color: 'var(--text)' }}>한 번만 입력</strong>하면 DSR·LTV·스트레스 DSR을 동시에 계산하고,
        세 기준 중 가장 빡빡한 쪽으로 <strong style={{ color: 'var(--text)' }}>예상 최대 대출 한도</strong>를 알려드려요.
        <br /><span style={{ fontSize: '13px' }}>※ 혼합·주기형은 고정기간(금리변동주기)이 만기의 {pct0(STRESS_FIXED_SHARE_BOUNDS[0])} 미만인 보통 상품 기준 <strong style={{ color: 'var(--text)' }}>3단계 {pctText(rateTypeFactor('mixed', CURRENT_PHASE.id))}/{pctText(rateTypeFactor('periodic', CURRENT_PHASE.id))}</strong>(1·2단계 {pctText(rateTypeFactor('mixed', PHASE2_ID))}/{pctText(rateTypeFactor('periodic', PHASE2_ID))})를 적용합니다. 수도권·규제지역 주담대는 기준 스트레스 금리가 {STRESS_RATE_REGULATED.toFixed(1)}%p로 다르니 [규제 기준값 수정]에서 직접 바꿔 보세요.</span>
      </p>

      <UpdatedMeta date="2026년 12월" basis="스트레스 DSR 3단계(2025-07-01 시행)·금융위 6.27 및 10.15 대책 반영 · 혼합·주기형 적용비율은 금융위원회 공고 제2026-362호 표 · 대출 종류별 부채산정방식은 은행업감독업무시행세칙 [별표18] 「표 3」(개정 2024.3.7, 현행 세칙 시행 2026.6.30)" sources={[
        { label: '금융위원회 공고 제2026-362호 — 3단계 스트레스 DSR 행정지도 변경시행 예고(금리 유형별 적용비율 표)', href: 'https://better.fsc.go.kr/fsc_new/status/adminMap/PrvntcDetail.do?muNo=144&postNo=5349&stNo=11' },
        { label: '금융위원회 — 스트레스 DSR 도입방안 보도자료(2023.12.27, 혼합·주기형 비율 예시)', href: 'https://www.fsc.go.kr/po010101/81343' },
        { label: '금융위원회 — 3단계 스트레스 DSR 시행방안(2025.5)', href: 'https://www.fsc.go.kr/no010101/84617' },
        { label: '금융위원회 — 가계부채 관리 강화 방안(2025.6.27)', href: 'https://www.fsc.go.kr/no010101/84824' },
        { label: '금융위원회 — 대출수요 관리 방안(2025.10.15)', href: 'https://www.fsc.go.kr/po010101/85432' },
        { label: '국가법령정보센터 — 은행업감독업무시행세칙 [별표18] 「표 3」(현행)', href: 'https://www.law.go.kr/LSW/admRulLsInfoP.do?admRulSeq=2200000108789' },
      ]} />

      <DsrClient />

      <AdSlot position="in-article" minHeight={200} />

      <GuideDivider />
      <div>

        {/* 1. 세 가지 개념 */}
        <section>
          <h2 className="g-h2">DSR · LTV · 스트레스 DSR — 3분 정리</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              {
                t: 'DSR — 소득 대비 빚 갚는 부담', c: 'var(--emerald-600)',
                d: '총부채원리금상환비율. 내 연소득에서 「모든 대출의 1년치 원리금」이 차지하는 비율입니다. 주택담보대출뿐 아니라 신용대출·자동차할부·카드론까지 전부 합산해요.',
                f: `DSR(%) = (모든 대출 연간 원리금 ÷ 연소득) × 100  ·  은행 ${pctText(DSR_LIMIT_RATIO)} / 2금융권 ${pctText(DSR_LIMIT_RATIO_NONBANK)} 이내`,
              },
              {
                t: 'LTV — 집값 대비 빌릴 수 있는 한도', c: 'var(--cyan-600)',
                d: '담보인정비율. 담보로 잡는 주택 가격 대비 대출 가능 비율입니다. 규제지역·주택 수·생애최초 여부에 따라 한도가 달라집니다.',
                f: `LTV(%) = (대출금 ÷ 주택가격) × 100  ·  비규제 ${LTV_NON_REGULATED}% / 생애최초 최대 ${LTV_FIRST_TIME_MAX}% / 규제지역 ${LTV_REGULATED_NO_HOME}%(2025.10 대책) 등`,
              },
              {
                t: '스트레스 DSR — 금리 오를 걸 미리 반영', c: 'var(--amber-600)',
                d: '변동금리로 빌리면 나중에 금리가 오를 수 있으니, DSR을 계산할 때 실제 금리에 「스트레스 가산금리」를 더해 더 보수적으로 한도를 잡는 제도입니다. 그만큼 빌릴 수 있는 금액이 줄어듭니다.',
                f: '스트레스 DSR = 실제금리 + 스트레스 가산금리(변동형일수록 큼)로 원리금을 재계산한 DSR',
              },
            ].map((x, i) => (
              <div key={i} style={{ ...card, borderLeft: `4px solid ${x.c}` }}>
                <p style={{ fontSize: 15, fontWeight: 700, color: x.c, marginBottom: 6 }}>{x.t}</p>
                <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.8, marginBottom: 8 }}>{x.d}</p>
                <p style={{ fontSize: 13, color: 'var(--text)', background: 'var(--bg3)', borderRadius: 'var(--radius-s)', padding: '8px 12px', lineHeight: 1.7, fontFamily: 'var(--font-sans)' }}>{x.f}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 2. 한도는 셋 중 가장 작은 값 */}
        <section>
          <h2 className="g-h2">실제 한도 = 셋 중 가장 작은 값</h2>
          <p className="g-p">
            대출 한도는 LTV와 (스트레스)DSR을 <strong style={{ color: 'var(--text)' }}>각각 계산한 뒤 더 작은 쪽</strong>으로 정해집니다.
            집값이 비싸 LTV 여유가 있어도 소득이 적으면 DSR에서 막히고, 반대로 소득이 충분해도 집값 대비 대출이 크면 LTV에서 막혀요.
            수도권·규제지역에서 집을 사는 주담대라면 여기에 주택가격별 한도({PRICE_CAP_TEXT})가 더해져 셋 중 가장 작은 값이 한도가 됩니다.
            본 계산기는 이 값들을 모두 따져 「최종 한도」와 어디에 묶였는지(LTV/DSR/가격별 한도)를 함께 보여줍니다.
          </p>
          <div style={{ ...card }}>
            <p style={{ fontSize: 14, color: 'var(--text)', lineHeight: 1.85 }}>
              <strong>예시</strong> — 연소득 6,000만원 / 기존 대출 연 300만원 / 집값 5억 / 금리 4.5% / 30년 / 변동형
              <br />• LTV {DSR_DEFAULTS.ltvLimitPct}% → 최대 {fmtManwon(EX.ltvMaxLoan)}
              <br />• 스트레스 DSR {DSR_DEFAULTS.dsrLimitPct}%(가산 +{DEFAULT_VARIABLE_ADD.toFixed(1)}%p → 심사금리 {(EX_RATE + DEFAULT_VARIABLE_ADD).toFixed(1)}%) → 신규 대출에 쓸 연 상환여력 {fmtManwon(EX.dsrCapacityAnnual)} → {approx(EX.stressMaxLoan)}
              <br />→ <strong style={{ color: 'var(--success)' }}>실제 한도 {approx(EX.finalMaxLoan)} ({EX.binding === 'DSR' ? 'DSR' : 'LTV'}에 묶임)</strong>
            </p>
          </div>
        </section>

        {/* 3. 스트레스 DSR 단계 */}
        <section>
          <h2 className="g-h2">스트레스 DSR — 단계와 가산금리</h2>
          <p className="g-p">
            기준 스트레스 금리는 「과거 5년 중 최고 월별 가계대출 가중평균금리 − 현재 금리」로 산정하되 <strong style={{ color: 'var(--text)' }}>하한 {STRESS_RATE_FLOOR.toFixed(1)}%p·상한 {STRESS_RATE_CEILING.toFixed(1)}%p</strong>를 둡니다(금융위원회).
            여기에 단계별 적용률과 금리유형별 적용비율을 곱한 값이 실제 가산금리 — 단계가 올라갈수록, 금리 변동 위험이 클수록(변동형 &gt; 혼합형 &gt; 주기형 &gt; 고정형) 가산폭이 커져 한도가 줄어듭니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 440 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['구분', '적용률', '변동형 가산', '시행 시기·적용 범위'].map((hh, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: i === 0 ? 'left' : 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 13 }}>{hh}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PHASE_ROWS.map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--accent-ink)', fontWeight: 700 }}>{row[0]}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{row[1]}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--amber-600)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{row[2]}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)', fontSize: 13 }}>{row[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            ※ 가산치는 각 단계 시행 당시 실제 적용된 변동형 기준 확정 수치입니다(금융위 보도자료).
            신용대출은 <strong style={{ color: 'var(--text)' }}>잔액이 {fmtManwon(CREDIT_LOAN_STRESS_OVER_MAN)}을 초과하는 경우에만</strong> 스트레스 금리가 부과되며, 가산금리는 한도 산정에만 쓰이고 실제 대출금리에는 붙지 않습니다.
            혼합형·주기형의 적용비율은 만기에서 고정금리 기간(금리변동주기)이 차지하는 비중에 따라 달라지고, 3단계에서 한 번 더 올랐습니다(아래 표).
            본 계산기는 가장 흔한 상품 — 고정기간·주기 {STRESS_FIXED_MIN_YEARS}년 이상이면서 만기의 {pct0(STRESS_FIXED_SHARE_BOUNDS[0])} 미만(만기 30년이면 {SHARE_YEARS_30[0] + STRESS_FIXED_MIN_YEARS}~{SHARE_YEARS_30[1]}년) — 의 비율을 씁니다.
            고정기간이 만기의 {pct0(STRESS_FIXED_SHARE_BOUNDS[0])} 이상이면 표처럼 비율이 더 낮아 실제 한도가 계산 결과보다 조금 더 나옵니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 520 }}>
              <caption style={{ captionSide: 'top', textAlign: 'left', padding: '0 0 8px', color: 'var(--muted)', fontSize: 13 }}>
                혼합·주기형 스트레스 금리 적용비율 — 만기 대비 고정기간(금리변동주기) 비중별 (변동형 = 100%)
              </caption>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['구분', ...SHARE_HEADS].map((hh, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 13 }}>{hh}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TYPE_RATIO_ROWS.map((row, i) => (
                  <tr key={row.label} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <th scope="row" style={{ padding: '10px 12px', color: 'var(--accent-ink)', fontWeight: 700, textAlign: 'left', whiteSpace: 'nowrap' }}>{row.label}</th>
                    {row.cells.map((c, j) => (
                      <td key={j} style={{ padding: '10px 12px', color: j === 1 ? 'var(--text)' : 'var(--muted)', fontWeight: j === 1 ? 700 : 500, fontVariantNumeric: 'tabular-nums' }}>{c}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            ※ 금융위원회 공고 제2026-362호(3단계 스트레스 DSR 행정지도 변경)의 표입니다. 만기 30년이면 비중 구간은 고정기간 {SHARE_YEARS_30[0] + STRESS_FIXED_MIN_YEARS}~{SHARE_YEARS_30[1]}년 · {SHARE_YEARS_30[1]}~{SHARE_YEARS_30[2]}년 · {SHARE_YEARS_30[2]}~{SHARE_YEARS_30[3]}년 · {SHARE_YEARS_30[3]}년 이상에 해당합니다(2023.12.27 도입방안 예시).
            {LOCAL_ON
              ? <>수도권·규제지역 밖 주담대는 {LOCAL_UNTIL}까지 1·2단계 줄의 비율을 씁니다.</>
              : <>수도권·규제지역 밖 주담대는 {LOCAL_UNTIL}까지 1·2단계 줄의 비율을 썼습니다 — 그 뒤 연장 여부는 금융위원회 발표를 확인하세요.</>}
          </p>
        </section>

        {/* 3-1. 연소득별 한도 매트릭스 */}
        <section>
          <h2 className="g-h2">연소득별 한도 감 잡기</h2>
          <p className="g-p">
            같은 소득이라도 금리 유형에 따라 스트레스 가산이 달라 한도가 벌어집니다. 아래는{' '}
            <strong style={{ color: 'var(--text)' }}>명목금리 연 4.0% · 만기 40년 · 원리금균등 · 기존 대출 0원 · DSR {DSR_LIMIT_PCT}% · 스트레스 3단계(기준 {DSR_DEFAULTS.baseStressPct.toFixed(1)}%p)</strong>{' '}
            조건에서 본 계산기와 같은 엔진으로 산출한 스트레스 DSR 기준 최대 한도입니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 480 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['금리 유형 (적용금리)', '연소득 4,000만원', '연소득 6,000만원', '연소득 8,000만원'].map((hh, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 13 }}>{hh}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MATRIX.map((row, i) => (
                  <tr key={row.label} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <th scope="row" style={{ padding: '10px 12px', color: 'var(--accent-ink)', fontWeight: 700, textAlign: 'left' }}>{row.label} ({row.rate.toFixed(2)}%)</th>
                    {row.cells.map((v, j) => (
                      <td key={j} style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{approx(v)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            ※ 스트레스 DSR 한도만 따진 예시입니다. 실제 한도는 LTV·규제지역·은행 심사에 따라 달라지며,
            특히 수도권·규제지역 주담대는 기준 스트레스 금리 {STRESS_RATE_REGULATED.toFixed(1)}%p·주택가격별 한도({PRICE_CAP_AMOUNTS})·<strong style={{ color: 'var(--text)' }}>만기 최장 {MORTGAGE_MAX_YEARS_REGULATED}년 제한</strong>이 별도로 적용돼
            위 40년 만기 표는 그 외 지역 기준입니다. 검산: 변동형·연소득 {num(MATRIX_INCOMES[1])}만이면 연 상환여력 {num(MATRIX_INCOMES[1] * DSR_LIMIT_RATIO)}만(월 {num(MATRIX_INCOMES[1] * DSR_LIMIT_RATIO / 12)}만) → {MATRIX[0].rate.toFixed(1)}%·40년 원리금균등 역산 시 {fmtManwon(MATRIX[0].cells[1])}.
          </p>
        </section>

        {/* 3-2. 현행 규제 요약 */}
        <section>
          <h2 className="g-h2">현행 대출 규제 한눈에 (2026년 7월 기준)</h2>
          <p className="g-p">
            2024년 2월 1단계로 시작한 스트레스 DSR은 2025년 7월 1일 3단계로 전면 시행됐고,
            이후 6.27 가계부채 관리 방안과 10.15 대출수요 관리 방안이 더해지면서 현재는 기준 스트레스 금리가
            <strong style={{ color: 'var(--text)' }}> 「일반 / 수도권·규제지역 / 지방」으로 3원화</strong>된 상태입니다.
            아래는 금융위원회 보도자료·감독규정 원문 기준 요약입니다.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              {
                t: '기준 스트레스 금리 — 3원화',
                d: `① 일반(신용·기타대출 및 그 외 주담대) ${STRESS_RATE_DEFAULT.toFixed(2)}%p ② 수도권·규제지역 주담대 ${STRESS_RATE_REGULATED.toFixed(2)}%p(하한 상향, 2025.10.16~) ${LOCAL_ON
                  ? `③ 지방(수도권 외) 주담대 2단계 ${(STRESS_RATE_DEFAULT * PHASE2.ratio).toFixed(2)}%p 유예 — 금융위가 ${dotDay(LOCAL_DEFERRAL.announced)} 발표로 ${LOCAL_UNTIL}까지 연장했고, 이후 적용은 은행·금융위 공시로 확인하세요.`
                  : `③ 지방(수도권 외) 주담대는 ${LOCAL_UNTIL}까지 2단계 ${(STRESS_RATE_DEFAULT * PHASE2.ratio).toFixed(2)}%p로 유예됐습니다(금융위 ${dotDay(LOCAL_DEFERRAL.announced)} 발표) — 그 뒤 적용은 은행·금융위 공시로 확인하세요.`}`,
              },
              {
                t: `DSR 한도 비율 — 총대출액 ${fmtManwon(DSR_BORROWER_TOTAL_LOAN_OVER_MAN)} 초과 차주`,
                d: `은행 ${pctText(DSR_LIMIT_RATIO)}, 저축은행·카드/캐피탈(여전업권) ${pctText(DSR_LIMIT_RATIO_NONBANK)}는 각 감독규정 원문으로 확인된 수치입니다. 상호금융·보험은 통용상 ${pctText(DSR_LIMIT_RATIO_NONBANK)}로 알려져 있습니다. 차주단위 DSR 자체가 총대출액(신청분 포함) ${fmtManwon(DSR_BORROWER_TOTAL_LOAN_OVER_MAN)} 초과 차주에게 적용됩니다.`,
              },
              {
                t: 'DSR 적용이 제외되는 대출 (그 대출을 신규 취급할 때)',
                d: `전세자금대출(단, 전세보증금담보대출은 포함), 분양 중도금·재건축 이주비·추가분담금 중도금대출, 보금자리론(DTI로 심사·DSR 미적용 — 특례보금자리론 보도자료 기준), ${fmtManwon(DSR_EXEMPT_SMALL_LOAN_MAN)} 이하 소액대출, 주택연금, 보험계약대출, 예·적금담보대출, 새희망홀씨 등 서민금융상품, 할부·리스·단기카드대출 등(은행업감독규정 별표6 제4호마목·시행세칙 별표18 제12호 나목). 이 목록은 규정 원문이 「…인정한 대출을 신규 취급할 경우」라고 적고 있듯 그 대출을 새로 받을 때 DSR 심사를 적용하지 않는다는 뜻이고, 이미 보유한 대출을 다른 대출 심사에서 부채로 잡을 때의 방식은 아래 〈표 3〉이 따로 정합니다 — 할부(자동차할부)·리스·단기카드대출도 〈표 3〉에서는 「기타대출」로 분류돼 향후 ${TERM.otherLoanYears}년간 실제 상환액이 부채로 산정됩니다. 원금 자체가 빠지는 것은 〈표 3〉이 「불포함」으로 정한 전세자금대출·예적금담보대출·보험계약대출입니다.`,
              },
              {
                t: '수도권·규제지역 주담대 — 6.27 → 10.15',
                d: `주택 구입 목적 주담대 최대한도는 6.27 방안의 일률 6억원에서 10.15 방안으로 주택가격별 차등(${PRICE_CAP_RANGE_TEXT})으로 개편됐습니다. 2주택 이상 보유자의 추가 주택구입 목적 주담대는 금지, 1주택자는 기존주택 6개월 내 처분 조건이며, 만기 최장 ${MORTGAGE_MAX_YEARS_REGULATED}년·6개월 내 전입 의무·규제지역 LTV ${LTV_REGULATED_NO_HOME}%가 함께 적용됩니다(기존 대출 소급 없음).`,
              },
              {
                t: '신용대출·전세대출',
                d: `신용대출 한도는 차주 연소득 이내로 제한되고(6.27), 잔액이 ${fmtManwon(CREDIT_LOAN_STRESS_OVER_MAN)}을 초과하는 경우에만 스트레스 금리가 부과됩니다. 1주택자가 수도권·규제지역에서 받는 전세대출은 이자상환분이 DSR에 반영됩니다(2025.10.29 시행, 원금은 미반영).`,
              },
            ].map((x, i) => (
              <div key={i} style={{ ...card, borderLeft: '4px solid var(--accent)' }}>
                <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>{x.t}</p>
                <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.8 }}>{x.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 3-3. 대출 종류별 DSR 산정방식 */}
        <section>
          <h2 className="g-h2">대출 종류별 DSR 산정방식 (시행세칙 별표18 〈표 3〉)</h2>
          <p className="g-p">
            DSR을 계산할 때 대출별로 원금을 몇 년에 나눠 잡는지(이른바 「산정만기」)는 은행들의 통용 관행이 아니라{' '}
            <strong style={{ color: 'var(--text)' }}>규정으로 정해진 값</strong>입니다.
            은행업감독업무시행세칙 [별표18] 제12-2호 바목은 「총부채원리금상환비율 산출시 부채산정방식은 〈표3〉에서 정한 바에 따른다」고 규정하고,
            그 〈표 3〉 총부채원리금상환비율 부채산정방식(개정 2024.3.7.)이 아래 내용입니다.
            금융위원회 규정이 아니라 <strong style={{ color: 'var(--text)' }}>금융감독원장이 정하는 시행세칙</strong>이라는 점이 인용 시 자주 헷갈리는 부분이고,
            2026년 7월 기준 현행 세칙(시행 2026.6.30)에도 같은 값이 그대로 실려 있습니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 560 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['대출 종류', '상환 방식', '원금 산정방식'].map((hh, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 13 }}>{hh}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    t: '주택담보대출 (개별 주담대·잔금대출)',
                    m: ['원금 전액 분할상환', '원금 일부 분할상환', '원금 일시 상환'],
                    f: ['분할상환 개시 이후 실제 상환액', '분할상환 개시 이후 실제 상환액 + 만기상환액 ÷ (대출기간 − 거치기간)', `대출총액 ÷ 대출기간 (최대 ${TERM.mortgageBulletMax}년)`],
                  },
                  { t: '중도금 및 이주비', m: ['상환방식 무관'], f: [`대출총액 ÷ ${TERM.interimRelocation}년`] },
                  { t: '전세자금대출 · 예·적금담보대출 · 보험계약대출', m: ['상환방식 무관'], f: ['원금 불포함 (이자는 공통 적용)'] },
                  { t: '전세보증금담보대출', m: ['상환방식 무관'], f: [`대출총액 ÷ ${TERM.jeonseDepositCollateral}년`] },
                  { t: '비주택담보대출 (오피스텔 外)', m: ['상환방식 무관'], f: [`대출총액 ÷ ${TERM.nonHousingCollateral}년`] },
                  {
                    t: '오피스텔 담보대출 (주4)',
                    m: ['원금 전액 분할상환', '원금 일부 분할상환', '원금 일시 상환'],
                    f: ['분할상환 개시 이후 실제 상환액', '분할상환 개시 이후 실제 상환액 + 만기상환액 ÷ (대출기간 − 거치기간)', `대출총액 ÷ ${TERM.officetelBullet}년`],
                  },
                  { t: '유가증권담보대출', m: ['상환방식 무관'], f: [`대출총액 ÷ ${TERM.securitiesCollateral}년`] },
                  { t: '기타담보대출 (주5 — 지급보증담보대출, 유가증권 외 기타담보대출 등)', m: ['상환방식 무관'], f: [`대출총액 ÷ ${TERM.otherCollateral}년`] },
                  { t: '신용대출', m: ['분할상환 외 (만기일시상환 등)', '분할상환 (주3)'], f: [`대출총액 ÷ ${TERM.credit}년`, `대출총액 ÷ 약정만기 (${TERM.creditAmortizingMin}년 이상, ${TERM.creditAmortizingMax}년 이내)`] },
                  { t: '장기카드대출 (카드론)', m: ['분할상환 (주6)', '분할상환 외'], f: [`대출총액 ÷ 약정만기 (${TERM.cardLoanAmortizingMax}년 이내)`, `대출총액 ÷ 약정만기 (${TERM.cardLoanOtherMax}년 이내)`] },
                  { t: '기타대출 (주7 — 할부대출(자동차할부 등), 리스, 단기카드대출, 학자금대출, 대부업대출 등)', m: ['상환방식 무관'], f: [`향후 ${TERM.otherLoanYears}년간 실제 상환액`] },
                ].map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--accent-ink)', fontWeight: 700, lineHeight: 1.6 }}>{row.t}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)', lineHeight: 1.9 }}>
                      {row.m.map((x, k) => <span key={k} style={{ display: 'block' }}>{x}</span>)}
                    </td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600, lineHeight: 1.9 }}>
                      {row.f.map((x, k) => <span key={k} style={{ display: 'block' }}>{x}</span>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            ※ <strong style={{ color: 'var(--text)' }}>이자는 전 항목 공통으로 「실제 부담액」</strong>입니다 — 〈표 3〉의 이자 열이 표 전체를 관통하는 하나의 병합 항목이라,
            원금이 「불포함」인 전세자금대출·예적금담보대출·보험계약대출도 〈표 3〉 자체가 이자까지 빠진다고 정하고 있지는 않습니다.
            <br />※ 전세자금대출(원금 불포함)과 전세보증금담보대출(대출총액 ÷ {TERM.jeonseDepositCollateral}년)은 서로 다른 항목입니다(구분 기준은 주2에 규정) — 이름이 비슷해 혼동하기 쉽습니다.
            <br />※ 주1) 「한도대출인 경우에는 원금 및 이자 산정시 대출총액을 한도금액으로 적용」 · 주3) 「별도의 거치기간이 없이 분기별 또는 월별로 균등분할상환되는 구조로 분할상환 금액이 총 대출액의 {pctText(DSR_CREDIT_AMORTIZING_MIN_SHARE)} 이상인 상환형태」 ·
            주4) 「분할상환 시 거치기간이 {DSR_OFFICETEL_GRACE_MAX_YEARS}년을 초과하는 경우, 원금 일시 상환으로 간주」
            <br />※ 〈표 3〉은 <strong style={{ color: 'var(--text)' }}>「부채산정방식」만</strong> 정한 표라, 위 「DSR 적용이 제외되는 대출」 목록과는 층위가 다릅니다 —
            그 목록은 규정 원문상 「…인정한 대출을 <strong style={{ color: 'var(--text)' }}>신규 취급할 경우</strong>」(은행업감독규정 별표6 제4호마목(5))에 걸리는 이야기이고,
            전세자금대출·예적금담보대출·보험계약대출·할부·리스·단기카드대출처럼 <strong style={{ color: 'var(--text)' }}>같은 별표18 안에서 양쪽에 모두 등장하는 항목</strong>이 있으니
            두 항목을 반드시 함께 보시고, 본인 대출이 실제로 어떻게 잡히는지는 거래 금융회사에 확인하세요.
          </p>

          <Callout tone="warn" title="마이너스통장 — 쓰지 않은 한도까지 부채로 잡힙니다">
            <p>
              〈표 3〉 주1)은 「한도대출인 경우에는 원금 및 이자 산정시 대출총액을 한도금액으로 적용」한다고 정합니다.
              마이너스통장처럼 한도만 열어 두고 실제로는 거의 쓰지 않는 대출도, DSR에서는 <strong>잔액이 아니라 한도금액 전액</strong>이 대출총액이 됩니다.
              여기에 신용대출 「분할상환 외」 산정방식(대출총액 ÷ {TERM.credit}년)이 얹히면, 한도 {num(MINUS_LIMIT)}만원짜리 마이너스통장을 한 푼도 쓰지 않았어도 <strong>연 {num(MINUS_PRINCIPAL)}만원({num(MINUS_LIMIT)}만 ÷ {TERM.credit}년)</strong>이 원금으로 잡힙니다.
              연소득 {num(MINUS_INCOME)}만원 차주라면 이 한 줄만으로 DSR {DSR_LIMIT_PCT}% 한도인 연 {num(MINUS_CAPACITY)}만원 중 약 {MINUS_SHARE_PCT.toFixed(1)}%가 먼저 나가는 셈입니다(이자 실제 부담액은 여기에 별도로 더해집니다).
            </p>
            <p>
              〈표 3〉에 「마이너스통장」이라는 별도 행이 있는 것은 아니고, 주1)의 한도대출 규정과 신용대출 항목이 결합된 결과입니다.
              금융위원회 「가계부채 관리방안」(2021.4.29) 과제별 세부내용도 「5년만기로 1년마다 갱신되는 구조의 한도성 여신(마이너스 통장)」을 신용대출 산정만기 사례로 직접 들고 있습니다.
              다만 개별 금융회사 실제 취급 기준은 상품설명서·창구로 확인하세요.
            </p>
          </Callout>

          <p className="g-p">
            <strong>이 표를 계산기와 연결하는 법</strong> — 본 계산기는 기존 대출의 부담을 자동으로 추정하지 않고,
            사용자가 「기존 대출 연 상환액」 칸에 <strong style={{ color: 'var(--text)' }}>연 원리금을 직접 입력</strong>하는 구조입니다.
            그 값을 스스로 만들 때 위 표를 쓰면 됩니다. 보유한 대출을 종류별로 나눠 표의 원금 산정방식대로 계산한 금액에 실제 부담 이자를 더해 모두 합산한 뒤,
            만원 단위로 바꿔 넣으면 은행이 보는 숫자에 가까워집니다. 마이너스통장이 있다면 잔액이 아니라 <strong style={{ color: 'var(--text)' }}>한도금액</strong> 기준으로 넣어야 합니다.
          </p>

          <p className="g-note">
            ※ <strong style={{ color: 'var(--text)' }}>산정만기 축소 이력</strong> — 신용대출 10년 → 7년(’21.7.1) → 5년, 비주택담보대출 10년 → 8년으로 줄어든 이력이
            규정 안의 경과조치 표 〈표 3-1〉(총부채원리금상환비율 부채산정방식에 대한 경과조치)에 그대로 남아 있습니다.
            〈표 3-1〉은 신용대출을 「’21.6.30일 이전 → 대출총액 / 10년」, 「’21.7.1일 부터 ’22.1.2일 까지 → 대출총액 / 7년」, 비주택담보대출을 「’22.1.2일 이전 → 대출총액 / 10년」으로 정하고 있고,
            제12-2호 바목에 따라 ’22.1.2일까지 매매계약 체결·계약금 납부, 대출 신청접수 완료, 만기연장 통보 등을 갖춘 차주에게 <strong style={{ color: 'var(--text)' }}>적용할 수 있는</strong>{' '}경과조치입니다(규정 문언이 &lsquo;따를 수 있다&rsquo;는 선택 규정).
            정책 발표 근거는 금융위원회 「가계부채 관리방안」(2021.4.29 — 10년 → 7년, 가계신용대출 평균 만기 약 52개월)과 「가계부채 관리 강화방안」(2021.10.26 — 신용대출 7년 → 5년(평균만기 4.6년), 비주택담보대출 10년 → 8년(평균만기 8.2년))입니다.
            2025년 두 차례 가계부채 대책(6.27·10.15)에서는 산정만기 변경이 없었습니다.
          </p>
        </section>

        {/* 4. 한도 늘리는 법 */}
        <section>
          <h2 className="g-h2">대출 한도를 늘리는 현실적인 방법</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
            {[
              { t: '만기를 늘린다', d: `30년 → 40년으로 늘리면 연 원리금이 줄어 DSR 한도가 올라갑니다. 단 총이자는 늘고, 수도권·규제지역 주담대는 만기 최장 ${MORTGAGE_MAX_YEARS_REGULATED}년 제한(6.27 대책)이 있어요.` },
              { t: '기존 대출을 줄인다', d: '신용대출·카드론·자동차할부도 전부 DSR에 잡힙니다. 먼저 갚으면 주담대 여력이 커져요.' },
              { t: '고정·혼합금리 선택', d: '순수 고정형은 스트레스 가산이 0, 혼합형은 변동형보다 작아 같은 조건에서 한도가 더 나옵니다.' },
              { t: '소득 합산', d: '은행이 배우자 소득 합산을 인정하면 DSR 분모(연소득)가 커져 한도가 늘어납니다. 이때 배우자의 기존 대출도 함께 합산되니 두 사람 부채를 모두 넣어 계산해 보세요.' },
            ].map((x, i) => (
              <div key={i} style={{ ...card }}>
                <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>{x.t}</p>
                <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.75 }}>{x.d}</p>
              </div>
            ))}
          </div>
        </section>

        <AdSlot position="between-tools" minHeight={250} />

        {/* 5. FAQ */}
        <Faq items={FAQ_LD} />

        {/* 6. 관련 도구 */}
        <section>
          <h2 className="g-h2">함께 쓰면 좋은 도구</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
            {[
              { href: '/tools/finance/loan', name: '대출이자 계산기', desc: '원리금균등·원금균등 월 상환액' },
              { href: '/tools/finance/rent-jeonse', name: '월세·전세 비교', desc: '전세대출 vs 월세 손익분기' },
              { href: '/tools/finance/housing-score', name: '청약 가점 계산기', desc: '84점 만점 가점 자동 계산' },
              { href: '/tools/finance/real-estate', name: '부동산 수익률 계산기', desc: '레버리지 반영 자기자본 수익률' },
            ].map(t => (
              <Link key={t.href} href={t.href} style={{ ...card, display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', marginBottom: 3 }}>{t.name}</div>
                  <div style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.4 }}>{t.desc}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>

      </div>
    </ToolPage>
  )
}
