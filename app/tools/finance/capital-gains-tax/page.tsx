import Link from 'next/link'
import CapitalGainsClient from './CapitalGainsClient'
import AdSlot from '@/components/AdSlot'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from '@/components/ToolSection'
import Faq from '@/components/Faq'
import Disclaimer from '@/components/Disclaimer'
import UpdatedMeta from '@/components/UpdatedMeta'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'
import Callout from '@/components/Callout'
import DataFigure from '@/components/DataFigure'
import { BRACKETS_2026, marginalRate } from '@/lib/krIncomeTax'
import {
  calcCapitalGains, ltsdTable1Rate, ltsdTable2HoldRate, ltsdTable2LiveRate,
  CG_HIGH_PRICE_THRESHOLD, CG_BASIC_DEDUCTION, type CapitalGainsInput,
} from './capitalGainsUtils'
import {
  CG_LONG_RESIDENCE_DEDUCTION as LRD, LTSD_ONE_HOUSE_PERIODS, LTSD_OTHER_HOUSE_PERIODS, LTSD_LIMITS, LTSD_RESIDENCE_CREDIT as LRC,
  ELDERLY_ONE_HOUSE_RELIEF as ELD, MULTI_HOUSE_SURCHARGE, MULTI_HOUSE_SURCHARGE_RELIEF as MHR,
  CG_SHORT_UNDER1_RATE, CG_SHORT_UNDER2_RATE, CG_PRESALE_RATE, CG_LOCAL_TAX_RATE, CG_SHORT_TERM_YEARS, CG_ONE_HOUSE_MIN_HOLD_YEARS,
  CG_ADJUSTED_LIVE_REQUIREMENT as ALR, LTSD_MIN_HOLD_YEARS, LTSD_TABLE2_MIN_LIVE_YEARS, LTSD_TABLE2_MAX_RATE,
  CG_PRELIM_FILING_MONTHS, CG_FINAL_FILING_MONTH, CG_PRESALE_HOUSE_COUNT_FROM,
  type LtsdPeriod, type LtsdStep,
} from '@/lib/krCapitalGainsTax'
import { todayStr } from '@/lib/date'

/* ── 표시 유틸 — 가이드 표·예시는 모두 계산기와 같은 엔진(capitalGainsUtils · lib/krCapitalGainsTax · lib/krIncomeTax)에서 빌드 시점 생성 ── */
const EOK = 100_000_000
const MAN = 10_000
const pct = (r: number) => `${Math.round(r * 1000) / 10}%`
const pp = (r: number) => `${Math.round(r * 1000) / 10}%p`
const eok = (n: number) => `${(n / EOK).toLocaleString('ko-KR', { maximumFractionDigits: 2 })}억`
/** 1억 이상은 'X억 Y만원', 미만은 'Y만원' */
const manwon = (n: number) => {
  const totalMan = Math.round(n / MAN)
  const e = Math.floor(totalMan / 10_000)
  const m = totalMan % 10_000
  if (e === 0) return `${m.toLocaleString('ko-KR')}만원`
  return m === 0 ? `${e}억원` : `${e}억 ${m.toLocaleString('ko-KR')}만원`
}
/** 'YYYY-MM-DD' → '2027년 1월 1일' */
const krDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return `${y}년 ${m}월 ${d}일`
}
const TH = CG_HIGH_PRICE_THRESHOLD
/** 2026년 세법 개정 — 기본공제 확대가 시작되는 해(2027), 장기거주 소득공제로 바뀌는 해(2028) */
const LRD_YEAR = Number(LRD.from.slice(0, 4))
const REFORM = LTSD_ONE_HOUSE_PERIODS[1]
const REFORM_YEAR = Number(REFORM.from.slice(0, 4))
/** 문구 속 기준 연수·세율 — lib/krCapitalGainsTax(단기 1·2년, 비과세 보유 2년, 장특공 3년·거주 2년) · lib/krIncomeTax(기본세율 6~45%) */
const U = CG_SHORT_TERM_YEARS
const HOLD_MIN = CG_ONE_HOUSE_MIN_HOLD_YEARS
const T1_MAX = ltsdTable1Rate(99)
const T1_PER_YEAR = ltsdTable1Rate(LTSD_MIN_HOLD_YEARS) / LTSD_MIN_HOLD_YEARS
const T2_HOLD_MAX = ltsdTable2HoldRate(99)
const T2_LIVE_MAX = ltsdTable2LiveRate(99)
const T2_PER_YEAR = ltsdTable2HoldRate(LTSD_MIN_HOLD_YEARS) / LTSD_MIN_HOLD_YEARS
/** 표2 보유분·거주분이 모두 한도에 닿는 연수(10년) */
const T2_FULL_YEARS = Array.from({ length: 50 }, (_, i) => i + 1)
  .find(y => ltsdTable2HoldRate(y) === T2_HOLD_MAX && ltsdTable2LiveRate(y) === T2_LIVE_MAX) ?? 0
/** 기본 누진세율 '6~45%' · 단기 단일세율 '70/60%' */
const BASIC_RATES = `${Math.round(BRACKETS_2026[0].rate * 100)}~${pct(BRACKETS_2026[BRACKETS_2026.length - 1].rate)}`
const SHORT_RATES = `${Math.round(CG_SHORT_UNDER1_RATE * 100)}/${pct(CG_SHORT_UNDER2_RATE)}`
const PRESALE_COUNT_YEAR = Number(CG_PRESALE_HOUSE_COUNT_FROM.slice(0, 4))
/** 지방소득세 예시 — 양도소득세 1,000만원일 때 */
const LOCAL_EX = 10_000_000

export const metadata = buildMetadata({
  path: '/tools/finance/capital-gains-tax',
  title: `1주택 양도소득세 계산기 — ${eok(TH)} 비과세·장기보유공제·${LRD_YEAR} 기본공제 ${manwon(LRD.amount)}`,
  description:
    `1세대 1주택 양도세를 양도일의 세법으로. ${eok(TH)} 비과세·고가주택 안분, 장기보유특별공제(최대 ${pct(LTSD_TABLE2_MAX_RATE)}), 단기 중과세율, ${LRD_YEAR}년 양도분부터 ${LRD.minLiveYears}년 거주 1주택 기본공제 ${manwon(LRD.amount)}까지 단계별 계산.`,
  keywords: [
    '1주택 양도소득세',
    '양도세 계산기',
    `${eok(TH)} 비과세`,
    '장기보유특별공제',
    '고가주택 양도세',
    '1세대1주택 비과세',
    '양도소득세 계산',
    '부동산 양도세',
    `양도세 기본공제 ${manwon(LRD.amount)}`,
    `${LRD_YEAR} 양도세 개정`,
    '장기거주 소득공제',
  ],
})

const strong: React.CSSProperties = { color: 'var(--text)' }
const formulaBox: React.CSSProperties = {
  background: 'var(--bg2)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-m)',
  padding: '14px 16px',
  fontFamily: 'var(--font-sans)',
  fontSize: '14px',
  color: 'var(--text)',
  lineHeight: 1.9,
  margin: '0 0 16px',
}

/** 표 1 — 양도가액별 과세대상 비율 (A − 12억) ÷ A */
const APPORTION_ROWS = [12, 13, 15, 20, 30, 50].map(e => {
  const A = e * EOK
  return { A, ratio: A > TH ? (A - TH) / A : 0 }
})

/** 표 2 — 장기보유특별공제율 (보유·거주 만 연수) */
const LTSD_YEARS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 15]
const LTSD_ROWS = LTSD_YEARS.map(y => ({ y, t1: ltsdTable1Rate(y), h: ltsdTable2HoldRate(y), l: ltsdTable2LiveRate(y) }))

/** 표 4 — 같은 매매(15억 양도·10억 취득)의 조건별 세액. 양도일 = 빌드한 날(그날의 세법) */
const EX_SALE_DATE = todayStr()
const EX_BASE: CapitalGainsInput = {
  salePrice: 15 * EOK, acquirePrice: 10 * EOK, expenses: 0,
  holdYears: 10, liveYears: 10, oneHouse: true, liveReqMet: true, propertyType: 'house', saleDate: EX_SALE_DATE,
}
const EX_GAIN = EX_BASE.salePrice - EX_BASE.acquirePrice
const SCENARIOS: { label: string; sub: string; input: CapitalGainsInput }[] = [
  { label: '1주택 · 보유 10년 · 거주 10년', sub: `고가주택 안분 + 표2 ${pct(ltsdTable2HoldRate(EX_BASE.holdYears) + ltsdTable2LiveRate(EX_BASE.liveYears))}`, input: EX_BASE },
  { label: '1주택 · 보유 5년 · 거주 5년', sub: `표2 보유 ${pct(ltsdTable2HoldRate(5))} + 거주 ${pct(ltsdTable2LiveRate(5))}`, input: { ...EX_BASE, holdYears: 5, liveYears: 5 } },
  { label: '1주택 · 보유 10년 · 거주 없음', sub: '비조정 취득 — 비과세는 되지만 표1', input: { ...EX_BASE, liveYears: 0 } },
  { label: '1주택 · 보유 10년 · 거주요건 미충족', sub: '조정 취득 — 비과세 불가, 전체 차익 과세', input: { ...EX_BASE, liveYears: 0, liveReqMet: false } },
  { label: '1주택 · 보유 1년 6개월', sub: `${U.under2}년 미만 — 단기 ${pct(CG_SHORT_UNDER2_RATE)}`, input: { ...EX_BASE, holdYears: 1.5, liveYears: 1.5 } },
]
const SCEN_ROWS = SCENARIOS.map(sc => {
  const r = calcCapitalGains(sc.input)
  return { ...sc, sub: r.longResidenceDeduction ? `${sc.sub} + 기본공제 ${manwon(r.basicDeduction)}` : sc.sub, r }
})
const EX_A = SCEN_ROWS[0].r
const EX_B = SCEN_ROWS[2].r
const EX_D = SCEN_ROWS[3].r

/** 표 5 — 기본공제 확대 전후(2026.12.31 양도 ↔ 2027.1.1 양도): 10억 취득, 보유·거주 10년 1주택, 양도가액별 */
const CMP_BASE: CapitalGainsInput = { ...EX_BASE, holdYears: 10, liveYears: 10, saleDate: LRD.from }
const CMP_BEFORE_DATE = `${LRD_YEAR - 1}-12-31`
const CMP_ROWS = [15, 20, 25, 30, 31].map(e => {
  const input = { ...CMP_BASE, salePrice: e * EOK }
  const before = calcCapitalGains({ ...input, saleDate: CMP_BEFORE_DATE }).totalTax
  const afterR = calcCapitalGains(input)
  return { A: e * EOK, before, after: afterR.totalTax, applied: afterR.longResidenceDeduction }
})
const CMP_ZERO = CMP_ROWS.filter(r => r.applied && r.after === 0).map(r => r.A)
const CMP_MAX_SAVING = Math.max(...CMP_ROWS.map(r => r.before - r.after))

/** 표 6 — 양도 시기별 주택 장기보유특별공제(2028년부터 장기거주 소득공제) */
const periodLabel = (p: { from: string; until: string | null }) =>
  p.until === null ? `${p.from.slice(0, 4)}년 양도분부터`
    : p.from.slice(0, 4) === p.until.slice(0, 4) ? `${p.from.slice(0, 4)}년 양도분`
      : `${p.until.slice(0, 4)}년 양도분까지`
const stepText = (st: LtsdStep | null) => (st ? `연 ${pct(st.perYear)}·최대 ${pct(st.max)}` : '—')
const otherText = (p: LtsdPeriod) =>
  p.live && p.hold ? `거주 ${stepText(p.live)}와 보유 ${stepText(p.hold)} 중 큰 쪽`
    : p.live ? `거주 ${stepText(p.live)}` : p.hold ? `보유 ${stepText(p.hold)}` : '—'
const LTSD_SCHEDULE = LTSD_ONE_HOUSE_PERIODS.map((p, i) => {
  const limit = LTSD_LIMITS.find(l => l.from === p.from)
  return { label: periodLabel(p), live: stepText(p.live), hold: stepText(p.hold), other: otherText(LTSD_OTHER_HOUSE_PERIODS[i]), limit: limit ? manwon(limit.amount) : '—' }
})
/** 보유·거주 기간(만 연수)에 대한 공제율 — 시기별 표의 한 칸. 1주택 = 거주분 + 보유분, 그 밖의 주택 = 둘 중 큰 쪽 */
const stepRate = (st: LtsdStep | null, years: number) => (st ? Math.min(st.max, st.perYear * Math.floor(years)) : 0)
const ONE_10 = LTSD_ONE_HOUSE_PERIODS.map(p => stepRate(p.live, 10) + stepRate(p.hold, 10))
const OTHER_HOLD_10 = LTSD_OTHER_HOUSE_PERIODS.map(p => stepRate(p.hold, 10))   // 거주 2년 미만 — 거주분 없음
const LAST_LIMIT = LTSD_LIMITS[LTSD_LIMITS.length - 1]
/** 한시 특례 2개(조특법 §71의3 고령 1주택자 감면, 소득세법 §104⑦ 단서 다주택 중과 완화) */
const ELD_FIRST = ELD.byYear[0]
const ELD_LAST = ELD.byYear[ELD.byYear.length - 1]
const MHR_FIRST = MHR.byYear[0]
const MHR_LAST = MHR.byYear[MHR.byYear.length - 1]

const FAQ_LD = [
  {
    q: `1주택인데 ${eok(TH)} 넘으면 양도세 얼마나 나오나요?`,
    a: `양도가액이 ${eok(TH)}을 넘는 고가주택은 비과세가 아니라 <strong>${eok(TH)} 초과분에 대해서만</strong> 과세합니다. 과세대상 양도차익 = 전체 차익 × (양도가액 − ${eok(TH)}) ÷ 양도가액으로 안분합니다. 예로 <strong>${eok(EX_BASE.salePrice)}에 팔아 차익 ${eok(EX_GAIN)}</strong>이면 과세대상은 ${eok(EX_GAIN)} × (${eok(EX_BASE.salePrice - TH)} ÷ ${eok(EX_BASE.salePrice)}) = <strong>${eok(EX_A.taxableGain)}</strong>입니다. 여기에 장기보유특별공제(최대 ${pct(LTSD_TABLE2_MAX_RATE)})와 기본공제 ${manwon(CG_BASIC_DEDUCTION)}(${LRD_YEAR}년 양도분부터 ${LRD.minLiveYears}년 이상 거주한 ${eok(LRD.maxSalePrice)}원 이하 1주택은 ${manwon(LRD.amount)})를 빼고 기본세율을 적용하므로, 장기 보유·거주한 1주택이면 실제 세액은 크게 줄어듭니다.`,
  },
  {
    q: `${LRD_YEAR}년에 팔면 양도세가 줄어드나요?`,
    a: `${LRD.minLiveYears}년 이상 거주한 양도가액 ${eok(LRD.maxSalePrice)}원 이하 1세대 1주택이라면 줄어듭니다. 2026년 세법 개정으로 <strong>${krDate(LRD.from)} 이후 양도분</strong>부터 기본공제가 연 ${manwon(CG_BASIC_DEDUCTION)}에서 <strong>${manwon(LRD.amount)}</strong>으로 늘기 때문입니다. 예로 ${eok(CMP_BASE.acquirePrice)}에 사서 ${CMP_BASE.holdYears}년 보유·거주한 집을 ${eok(CMP_ROWS[1].A)}에 팔면 총 납부세액이 ${LRD_YEAR - 1}년 양도 ${CMP_ROWS[1].before.toLocaleString('ko-KR')}원에서 ${LRD_YEAR}년 양도 ${CMP_ROWS[1].after.toLocaleString('ko-KR')}원으로 줄어듭니다. 양도일은 보통 잔금일이므로 잔금일이 해를 넘기는지가 기준입니다. 양도가액이 ${eok(LRD.maxSalePrice)}원을 넘거나 거주가 ${LRD.minLiveYears}년에 못 미치면 기본공제는 ${manwon(CG_BASIC_DEDUCTION)} 그대로입니다. ${REFORM_YEAR}년 양도분부터는 장기보유특별공제가 거주 중심으로 바뀌어, 거주 기간이 짧은 주택은 공제율이 낮아집니다.`,
  },
  {
    q: '1세대 1주택 비과세 요건은 무엇인가요?',
    a: `기본 요건은 양도일 현재 1세대가 국내에 1주택을 보유하고, 그 주택의 <strong>보유기간이 ${HOLD_MIN}년 이상</strong>인 경우입니다. ${krDate(ALR.acquiredFrom)} 이후 취득한 주택이 취득 당시 <strong>조정대상지역</strong>이었다면 보유 ${HOLD_MIN}년에 더해 <strong>거주 ${ALR.minLiveYears}년</strong>도 충족해야 합니다(비조정지역 취득분은 거주요건 없음). 이 요건을 갖추면 양도가액 ${eok(TH)} 이하는 전액 비과세, ${eok(TH)} 초과는 초과분만 과세합니다. 일시적 2주택·상속·동거봉양 등 특례는 별도 판단이 필요합니다.`,
  },
  {
    q: `장기보유특별공제 ${pct(LTSD_TABLE2_MAX_RATE)}는 어떤 조건인가요?`,
    a: `1세대 1주택의 장기보유특별공제(표2)는 <strong>보유기간</strong>과 <strong>거주기간</strong>을 각각 연 ${pct(T2_PER_YEAR)}씩(각 최대 ${pct(T2_HOLD_MAX)}) 따져 합산합니다. 따라서 <strong>보유 ${T2_FULL_YEARS}년 + 거주 ${T2_FULL_YEARS}년</strong>이면 ${pct(T2_HOLD_MAX)} + ${pct(T2_LIVE_MAX)} = <strong>${pct(T2_HOLD_MAX + T2_LIVE_MAX)}</strong>로 최대치입니다. 거주를 적게 했다면 보유분만 인정되어 공제율이 낮아집니다. 다주택·일반 부동산은 표1(연 ${pct(T1_PER_YEAR)}, 최대 ${pct(T1_MAX)})이 적용됩니다.`,
  },
  {
    q: '취득세·중개수수료도 경비로 빼주나요?',
    a: '네. <strong>취득세·등록세, 법무사 비용, 취득·양도 시 중개수수료</strong>는 필요경비로 인정됩니다. 또 발코니 확장·새시 교체·난방시설 교체 같은 <strong>자본적지출</strong>도 경비입니다. 다만 도배·장판·페인트 같은 수익적지출(원상회복·소모성 수선)은 인정되지 않습니다. 경비가 클수록 양도차익이 줄어 세액이 낮아지므로 증빙(세금계산서·계좌이체)을 보관하세요.',
  },
  {
    q: `${U.under1}년 안에 팔면 양도세율이 얼마인가요?`,
    a: `주택·조합원입주권을 <strong>보유 ${U.under1}년 미만</strong>에 팔면 단기 중과로 세율 <strong>${pct(CG_SHORT_UNDER1_RATE)}</strong>, <strong>${U.under1}년 이상 ${U.under2}년 미만</strong>이면 <strong>${pct(CG_SHORT_UNDER2_RATE)}</strong>가 적용됩니다. 분양권은 보유 ${U.under1}년 미만 ${pct(CG_SHORT_UNDER1_RATE)}, ${U.under1}년 이상이면 보유기간과 관계없이 <strong>${pct(CG_PRESALE_RATE)}</strong> 단일세율입니다. 주택·입주권은 만 ${U.under2}년 이상 보유해야 ${BASIC_RATES} 기본 누진세율과 비과세 자격이 적용되고, 장기보유특별공제는 보유 ${LTSD_MIN_HOLD_YEARS}년(거주분 특례는 거주 ${LTSD_TABLE2_MIN_LIVE_YEARS}년)부터 따질 수 있습니다. 단기 매도는 세 부담이 매우 크므로 보유기간 관리가 중요합니다.`,
  },
  {
    q: `양도소득 기본공제 ${manwon(CG_BASIC_DEDUCTION)}은 매년 받나요?`,
    a: `네. 양도소득 기본공제 <strong>연 ${manwon(CG_BASIC_DEDUCTION)}</strong>은 사람별로 1년에 한 번 적용됩니다. 같은 해에 부동산을 여러 건 양도해도 합쳐서 ${manwon(CG_BASIC_DEDUCTION)}만 공제되며(주식·파생상품 등은 그룹별로 따로 ${manwon(CG_BASIC_DEDUCTION)}), 해가 바뀌면 다시 ${manwon(CG_BASIC_DEDUCTION)}이 적용됩니다. 따라서 양도 시기를 연도별로 나누면 기본공제를 두 번 활용할 수 있습니다. 공제는 양도소득금액(장기보유공제 후)에서 차감해 과세표준을 만듭니다. <strong>${krDate(LRD.from)} 이후 양도분</strong>부터는 ${LRD.minLiveYears}년 이상 거주한 양도가액 ${eok(LRD.maxSalePrice)}원 이하 1세대 1주택을 팔 때 연 <strong>${manwon(LRD.amount)}</strong>으로 늘어납니다(2026년 세법 개정). 늘어난 ${manwon(LRD.amount - CG_BASIC_DEDUCTION)}은 그 주택 양도분에서만 공제됩니다.`,
  },
  {
    q: '양도소득세에 지방소득세도 따로 붙나요?',
    a: `네. 산출된 양도소득세의 <strong>${pct(CG_LOCAL_TAX_RATE)}</strong>가 지방소득세로 추가됩니다. 예로 양도소득세가 ${manwon(LOCAL_EX)}이면 지방소득세 ${manwon(LOCAL_EX * CG_LOCAL_TAX_RATE)}이 더해져 총 ${manwon(LOCAL_EX * (1 + CG_LOCAL_TAX_RATE))}을 냅니다. 양도소득세는 양도일이 속한 달의 말일부터 ${CG_PRELIM_FILING_MONTHS}개월 이내 예정신고·납부하고, 지방소득세는 함께 신고합니다. 이 계산기의 총 납부세액은 양도세와 지방소득세를 합한 금액입니다.`,
  },
  {
    q: '거주는 안 하고 보유만 했으면 공제가 어떻게 되나요?',
    a: `1세대 1주택이라도 <strong>거주를 하지 않았다면</strong> 장기보유특별공제 표2(최대 ${pct(LTSD_TABLE2_MAX_RATE)})가 아니라 <strong>표1(연 ${pct(T1_PER_YEAR)}, 최대 ${pct(T1_MAX)})</strong>이 적용됩니다. 또 취득 당시 조정대상지역이었던 주택은 거주 ${ALR.minLiveYears}년을 못 채우면 비과세 자체가 불가합니다. 즉 거주 여부가 비과세 판정과 공제율 모두에 영향을 줍니다. 이 계산기에서 거주요건 체크를 해제하면 표1 기준으로 다시 계산됩니다.`,
  },
]

export default function CapitalGainsTaxPage() {
  return (
    <ToolPage width={880} slug="/tools/finance/capital-gains-tax">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/finance/capital-gains-tax" />1주택 양도소득세 계산기
      </h1>
      <p className="tp-lead">
        1세대 1주택 양도세를 <strong style={strong}>양도일의 세법</strong>으로 단계별로 추정합니다. {eok(TH)} 비과세·고가주택 안분, 장기보유특별공제(최대 {pct(LTSD_TABLE2_MAX_RATE)}), 단기 중과세율에 <strong style={strong}>{LRD_YEAR}년 양도분부터 {LRD.minLiveYears}년 거주 1주택 기본공제 {manwon(LRD.amount)}</strong>까지 계산합니다.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis={`소득세법(2026.12.2 국회 통과 개정 반영) · ${eok(TH)} 비과세·장기보유특별공제·단기 중과세율 · ${krDate(LRD.from)} 이후 양도분 ${LRD.minLiveYears}년 거주 1주택 기본공제 ${manwon(LRD.amount)}`}
        sources={[
          { label: '국세청 양도소득세(nts.go.kr)', href: 'https://www.nts.go.kr/' },
          { label: '소득세법 §89·§95·§103·§104 (국가법령정보센터)', href: 'https://www.law.go.kr/법령/소득세법' },
          { label: '소득세법 시행령 §154·§162', href: 'https://www.law.go.kr/법령/소득세법시행령' },
          { label: '재정경제부 「2026년 세제개편안」 상세본 — 대한민국 정책브리핑', href: 'https://www.korea.kr/briefing/pressReleaseView.do?newsId=156773219' },
          { label: '재정경제부 「2026 세제개편안 재경위 전체회의 통과」 — 대한민국 정책브리핑', href: 'https://www.korea.kr/briefing/pressReleaseView.do?newsId=156791569' },
        ]}
      />

      <Disclaimer
        variant="finance"
        sources={[
          { label: '국세청 양도소득세(nts.go.kr)', href: 'https://www.nts.go.kr/' },
          { label: '국세청 홈택스', href: 'https://hometax.go.kr/' },
          { label: '법제처 소득세법', href: 'https://www.law.go.kr/' },
        ]}
      >
        본 계산기는 1세대 1주택 양도소득세를 양도일의 세법(2026년 12월 국회를 통과한 개정 포함)으로 추정한 참고용 결과입니다. 비과세 요건 충족·고가주택 안분·장기보유특별공제 적용은 취득 시점 조정대상지역 지정, 세대·거주 요건, 부수토지·겸용주택·일시적 2주택 등 개별 사정에 따라 달라지며, 본 도구는 그 적용 가능 여부를 판정·확정하지 않습니다(특히 비과세는 안내일 뿐 확정 아님). 다주택 중과·분양권·조합원입주권의 특수 케이스는 단순화되어 있고, {REFORM_YEAR}년 이후 양도분의 장기거주 소득공제 개편·고령 1주택자 감면·다주택 중과 한시 완화는 계산에 넣지 않았습니다. 정확한 세액과 비과세 판정은 관할 세무서·세무사 또는 홈택스 모의계산으로 확인하세요.
      </Disclaimer>

      <CapitalGainsClient />

      <AdSlot position="in-article" minHeight={200} />

      <GuideDivider />

      <h2 className="g-h2">1세대 1주택 양도세, 언제 비과세되나</h2>
      <p className="g-p">
        1세대가 국내에 주택 1채만 보유하고 그 주택을 <strong>{HOLD_MIN}년 이상 보유</strong>한 뒤 팔면 양도소득세가 비과세됩니다(소득세법 §89①3호, 시행령 §154). {krDate(ALR.acquiredFrom)} 이후 취득한 주택이 취득 당시 <strong>조정대상지역</strong>이었다면 보유 {HOLD_MIN}년에 더해 <strong>거주 {ALR.minLiveYears}년</strong>까지 채워야 하고, 비조정지역에서 취득했다면 거주요건 없이 보유 {HOLD_MIN}년만으로 됩니다. 조정대상지역 여부는 파는 시점이 아니라 <strong>살 때</strong>를 기준으로 보므로, 그 뒤 지정이 풀렸어도 거주요건은 남습니다.
      </p>
      <p className="g-p">
        비과세는 양도가액 <strong>{eok(TH)}원 이하</strong>까지만 전액 적용됩니다. {eok(TH)}을 넘는 고가주택은 비과세가 아니라 초과분만 과세하므로, 같은 1주택이라도 {eok(TH)} 경계에서 세 부담이 갈립니다. 반대로 요건을 하나라도 못 채우면 양도가액이 {eok(TH)} 이하여도 전체 차익이 과세됩니다.
      </p>
      <Callout tone="warn" title="'1주택'은 세대 전체로 셉니다">
        주택 수는 본인 명의만이 아니라 같은 세대(배우자, 함께 사는 직계존비속 등)가 가진 주택을 모두 합쳐 판정합니다. 조합원입주권과 {PRESALE_COUNT_YEAR}년 이후 취득한 분양권도 주택 수에 들어갑니다. 이사·상속·혼인·동거봉양으로 잠시 2주택이 된 경우의 특례는 요건이 까다로워 이 계산기가 판정하지 않으니, 홈택스 모의계산이나 세무사로 확인하세요.
      </Callout>

      <h2 className="g-h2">{eok(TH)} 초과 고가주택 — 안분 산식</h2>
      <p className="g-p">
        양도가액이 {eok(TH)}을 넘으면 전체 양도차익 중 <strong>{eok(TH)} 초과분 비율</strong>만 과세대상이 됩니다(시행령 §160). 산식은 다음과 같습니다.
      </p>
      <div style={formulaBox}>
        과세대상 양도차익 = 전체 양도차익 × <strong style={{ color: 'var(--accent-ink)' }}>(양도가액 − {eok(TH)}) ÷ 양도가액</strong>
      </div>
      <p className="g-p">
        예로 <strong>{eok(EX_BASE.salePrice)}에 팔아 차익이 {eok(EX_GAIN)}</strong>이면, 과세대상 = {eok(EX_GAIN)} × ({eok(EX_BASE.salePrice)} − {eok(TH)}) ÷ {eok(EX_BASE.salePrice)} = {eok(EX_GAIN)} × {Math.round(((EX_BASE.salePrice - TH) / EX_BASE.salePrice) * 1000) / 1000} = <strong>{manwon(EX_A.taxableGain)}</strong>입니다. 나머지 {eok(EX_GAIN - EX_A.taxableGain)}은 비과세입니다. 이 {eok(EX_A.taxableGain)}에 다시 장기보유특별공제와 기본공제를 적용해 세액을 구합니다. 비율은 차익과 관계없이 양도가액만으로 정해지므로, 아래 표로 내 매도가의 과세 비율을 바로 확인할 수 있습니다.
      </p>
      <DataFigure n={1} title="양도가액별 과세대상 비율 (1세대 1주택 비과세 요건 충족 시)" source={<>자료: 소득세법 시행령 §160① — 계산기 엔진(capitalGainsUtils)에서 생성</>}>
        <table>
          <thead>
            <tr><th scope="col">양도가액</th><th scope="col" className="r">과세되는 차익 비율</th><th scope="col" className="r">차익 5억일 때 과세대상</th></tr>
          </thead>
          <tbody>
            {APPORTION_ROWS.map(r => (
              <tr key={r.A}>
                <th scope="row">{eok(r.A)}원</th>
                <td className="r">{r.ratio === 0 ? '0% (전액 비과세)' : pct(r.ratio)}</td>
                <td className="r em">{r.ratio === 0 ? '—' : manwon(5 * EOK * r.ratio)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>

      <h2 className="g-h2">장기보유특별공제 — 표1 vs 표2</h2>
      <p className="g-p">
        {LTSD_MIN_HOLD_YEARS}년 이상 보유한 주택은 양도차익에서 일정 비율을 공제합니다(소득세법 §95②). 일반 부동산·다주택은 <strong>표1(연 {pct(T1_PER_YEAR)}, 최대 {pct(T1_MAX)})</strong>, 비과세 요건을 갖춘 1세대 1주택 중 {LTSD_TABLE2_MIN_LIVE_YEARS}년 이상 거주한 경우는 <strong>표2</strong>로 보유분과 거주분을 각각 따져 합산하며 <strong>최대 {pct(LTSD_TABLE2_MAX_RATE)}</strong>까지 공제합니다.
      </p>
      <DataFigure n={2} title="보유·거주 기간별 장기보유특별공제율" source={<>자료: 소득세법 §95② 표1·표2 — 계산기 엔진에서 생성. 연수는 만 연수(소수점 버림)</>}>
        <table>
          <thead>
            <tr><th scope="col">기간</th><th scope="col" className="r">표1 (일반·다주택)</th><th scope="col" className="r">표2 보유분</th><th scope="col" className="r">표2 거주분</th></tr>
          </thead>
          <tbody>
            {LTSD_ROWS.map(r => (
              <tr key={r.y}>
                <th scope="row">{r.y === 15 ? '15년 이상' : `${r.y}년`}</th>
                <td className="r">{r.t1 === 0 ? '—' : pct(r.t1)}</td>
                <td className="r">{r.h === 0 ? '—' : pct(r.h)}</td>
                <td className="r em">{r.l === 0 ? '—' : pct(r.l)}{r.y === LTSD_TABLE2_MIN_LIVE_YEARS && <small>보유 {LTSD_MIN_HOLD_YEARS}년 이상일 때</small>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        표2는 보유분(최대 {pct(T2_HOLD_MAX)})과 거주분(최대 {pct(T2_LIVE_MAX)})을 더해 합계 {pct(LTSD_TABLE2_MAX_RATE)}가 한도이고, {T2_FULL_YEARS}년 이상이면 두 칸 모두 한도에 닿습니다. 거주 {LTSD_TABLE2_MIN_LIVE_YEARS}~{LTSD_MIN_HOLD_YEARS}년 구간의 {pct(ltsdTable2LiveRate(LTSD_TABLE2_MIN_LIVE_YEARS))}는 보유가 {LTSD_MIN_HOLD_YEARS}년 이상일 때만 인정되는 특례입니다. 거주기간이 {LTSD_TABLE2_MIN_LIVE_YEARS}년 미만이면 표2를 쓸 수 없어 표1로 떨어집니다. 보유·거주 모두 10년이면 {pct(ltsdTable2HoldRate(10) + ltsdTable2LiveRate(10))}이지만, 같은 10년 보유라도 거주가 {LTSD_TABLE2_MIN_LIVE_YEARS}년 미만이면 {pct(ltsdTable1Rate(10))}로 줄어듭니다.
        공제율은 &lsquo;X년 이상 X+1년 미만&rsquo; 구간으로 매겨지므로, 보유 9년 11개월은 9년 구간입니다. 계산기도 입력한 연수의 소수점을 버리고 구간을 찾습니다.
        이 표는 {REFORM_YEAR - 1}년 양도분까지의 공제율이고, <strong>{krDate(REFORM.from)} 이후 양도분</strong>부터는 거주 중심으로 바뀝니다(아래 표 6).
      </p>

      <h2 className="g-h2">단기 보유 중과세율과 기본세율</h2>
      <p className="g-p">
        보유기간이 짧으면 세율이 크게 올라갑니다(소득세법 §104①). 주택·조합원입주권을 <strong>{U.under1}년 미만</strong> 보유 후 팔면 <strong>{pct(CG_SHORT_UNDER1_RATE)}</strong>, <strong>{U.under1}년 이상 {U.under2}년 미만</strong>이면 <strong>{pct(CG_SHORT_UNDER2_RATE)}</strong>가 적용됩니다. 분양권은 {U.under1}년 미만 {pct(CG_SHORT_UNDER1_RATE)}, {U.under1}년 이상이면 기간과 관계없이 {pct(CG_PRESALE_RATE)}입니다. 주택·입주권은 만 {U.under2}년 이상 보유해야 아래 {BASIC_RATES} 기본 누진세율로 과세되고 비과세 자격이 생기며, 장기보유특별공제는 보유 {LTSD_MIN_HOLD_YEARS}년부터(거주분 특례는 거주 {LTSD_TABLE2_MIN_LIVE_YEARS}년부터) 의미가 있습니다.
      </p>
      <DataFigure n={3} title="양도소득세 기본세율 (종합소득세율과 같은 표)" unit="누진공제: 원" source={<>자료: 소득세법 §55①·§104①1호 — lib/krIncomeTax 단일 소스에서 생성</>}>
        <table>
          <thead>
            <tr><th scope="col">과세표준</th><th scope="col" className="r">세율</th><th scope="col" className="r">누진공제</th></tr>
          </thead>
          <tbody>
            {BRACKETS_2026.map((b, i) => (
              <tr key={i}>
                <th scope="row">{b.upTo === Infinity ? `${manwon(BRACKETS_2026[i - 1].upTo)} 초과` : `${manwon(b.upTo)} 이하`}</th>
                <td className="r em">{pct(b.rate)}</td>
                <td className="r">{b.deduction === 0 ? '—' : b.deduction.toLocaleString('ko-KR')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        기본세율은 과세표준에 세율을 곱한 뒤 누진공제를 빼는 방식입니다. 이 계산기는 양도 1건을 가정하며 다주택 중과·비교과세는 단순화했습니다.
      </p>

      <h2 className="g-h2">양도세 4단계 따라가기</h2>
      <p className="g-p">
        양도소득세는 다음 4단계로 계산됩니다. 계산기의 세액 분해표가 이 흐름을 그대로 보여줍니다.
      </p>
      <div style={formulaBox}>
        ① 양도차익 = 양도가액 − 취득가액 − 필요경비
        <br />
        ② 양도소득금액 = 양도차익 − <strong style={{ color: 'var(--accent-ink)' }}>장기보유특별공제</strong>
        <br />
        ③ 과세표준 = 양도소득금액 − <strong style={{ color: 'var(--accent-ink)' }}>기본공제 {manwon(CG_BASIC_DEDUCTION)}</strong> ({LRD_YEAR}년 양도분부터 {LRD.minLiveYears}년 거주 1주택은 {manwon(LRD.amount)})
        <br />
        ④ 산출세액 = 과세표준 × 세율 − 누진공제 → <strong style={{ color: 'var(--accent-ink)' }}>+ 지방소득세 {pct(CG_LOCAL_TAX_RATE)}</strong>
      </div>
      <p className="g-p">
        고가주택이면 ①에서 {eok(TH)} 안분을 먼저 거치고, 단기 보유면 ④에서 {SHORT_RATES} 단일세율이 들어갑니다. 아래 표는 <strong>15억에 팔고 10억에 샀던(차익 5억)</strong> 같은 집을 조건만 바꿔 계산기에 넣은 결과입니다.
      </p>
      <DataFigure n={4} title={`같은 매매(15억 양도·10억 취득)의 조건별 세액 — ${EX_SALE_DATE.slice(0, 4)}년 양도`} unit="단위: 원" source={<>자료: 계산기 엔진(capitalGainsUtils)으로 생성 — 필요경비 0원, 지방소득세 포함</>}>
        <table>
          <thead>
            <tr><th scope="col">조건</th><th scope="col" className="r">과세대상 차익</th><th scope="col" className="r">장기보유공제</th><th scope="col" className="r">과세표준</th><th scope="col" className="r">총 납부세액</th></tr>
          </thead>
          <tbody>
            {SCEN_ROWS.map(sc => (
              <tr key={sc.label}>
                <th scope="row">{sc.label}<small>{sc.sub}</small></th>
                <td className="r">{sc.r.taxableGain.toLocaleString('ko-KR')}</td>
                <td className="r">{sc.r.ltsdRate === 0 ? '—' : pct(sc.r.ltsdRate)}</td>
                <td className="r">{sc.r.taxBase.toLocaleString('ko-KR')}</td>
                <td className="r em">{sc.r.totalTax.toLocaleString('ko-KR')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        첫 줄을 따라가 보면, 차익 5억 중 과세대상은 {manwon(EX_A.taxableGain)}이고 표2 {pct(EX_A.ltsdRate)} 공제 뒤 {manwon(EX_A.gainIncome)}입니다.{' '}
        {EX_A.taxBase > 0 ? (
          <>기본공제를 빼면 과세표준 {manwon(EX_A.taxBase)}이고, {pct(marginalRate(EX_A.taxBase))} 구간이라 산출세액 {EX_A.computedTax.toLocaleString('ko-KR')}원에 지방소득세를 더해 <strong>{EX_A.totalTax.toLocaleString('ko-KR')}원</strong>입니다.</>
        ) : (
          <>{EX_A.longResidenceDeduction ? `${LRD.minLiveYears}년 이상 거주한 1주택의 기본공제 ${manwon(EX_A.basicDeduction)}이` : '기본공제가'} 이를 모두 덮어 과세표준과 세액이 <strong>0원</strong>입니다.</>
        )}
        {' '}같은 집에 살지 않았다면(셋째 줄) 표1 {pct(EX_B.ltsdRate)}만 적용돼 약 {manwon(EX_B.totalTax)}으로 늘고, 조정대상지역에서 사서 거주요건을 못 채웠다면(넷째 줄) 비과세가 사라져 차익 전체가 과세되며 약 {manwon(EX_D.totalTax)}이 됩니다.{' '}
        {EX_A.totalTax > 0
          ? <>같은 집, 같은 차익인데 거주 여부 하나로 세액이 약 {Math.round(EX_D.totalTax / EX_A.totalTax)}배 벌어지는 셈입니다.</>
          : <>같은 집, 같은 차익인데 거주 여부 하나로 세액이 0원과 약 {manwon(EX_D.totalTax)}으로 갈리는 셈입니다.</>}
      </p>

      <h2 className="g-h2">{LRD_YEAR}년부터 바뀌는 양도세 — 기본공제 {manwon(LRD.amount)}·장기거주 소득공제</h2>
      <p className="g-p">
        2026년 12월 2일 국회 본회의를 통과한 세법 개정으로 1주택 양도세가 양도 시기에 따라 단계적으로 바뀝니다. 먼저 <strong>{krDate(LRD.from)} 이후 양도분</strong>부터 {LRD.minLiveYears}년 이상 거주한 양도가액 {eok(LRD.maxSalePrice)}원 이하 1세대 1주택을 팔면 양도소득 기본공제가 연 {manwon(CG_BASIC_DEDUCTION)}에서 <strong>{manwon(LRD.amount)}</strong>으로 늘어납니다(소득세법 §103 단서 신설). 늘어난 {manwon(LRD.amount - CG_BASIC_DEDUCTION)}은 그 주택을 판 소득에서만 빼고, 기본공제는 사람별로 따지므로 부부 공동명의면 각자 받습니다. 특수관계인에게 판 경우와 비거주자는 제외됩니다. 계산기는 양도일을 보고 이 공제를 자동으로 넣습니다.
      </p>
      <DataFigure n={5} title={`양도일에 따른 총 납부세액 — ${eok(CMP_BASE.acquirePrice)} 취득·보유 ${CMP_BASE.holdYears}년·거주 ${CMP_BASE.liveYears}년 1주택`} unit="단위: 원" source={<>자료: 소득세법 §103(2026년 개정) — 계산기 엔진(capitalGainsUtils)으로 생성. 필요경비 0원, 지방소득세 포함</>}>
        <table>
          <thead>
            <tr><th scope="col">양도가액</th><th scope="col" className="r">{krDate(CMP_BEFORE_DATE)} 양도</th><th scope="col" className="r">{krDate(LRD.from)} 양도</th><th scope="col" className="r">줄어드는 세액</th></tr>
          </thead>
          <tbody>
            {CMP_ROWS.map(r => (
              <tr key={r.A}>
                <th scope="row">{eok(r.A)}원</th>
                <td className="r">{r.before.toLocaleString('ko-KR')}</td>
                <td className="r">{r.after.toLocaleString('ko-KR')}</td>
                <td className="r em">{r.applied ? (r.before - r.after).toLocaleString('ko-KR') : `— (${eok(LRD.maxSalePrice)} 초과)`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        {CMP_ZERO.length > 0 && <>{CMP_ZERO.map(a => eok(a)).join('·')}에 판 집처럼 {eok(TH)} 초과분이 작으면 장기보유특별공제 뒤 남은 소득이 {manwon(LRD.amount)} 안쪽이라 세금이 0원이 됩니다. </>}
        그보다 비싼 집은 늘어난 공제 {manwon(LRD.amount - CG_BASIC_DEDUCTION)}에 그 사람의 세율(지방소득세 포함)을 곱한 만큼 줄어, 이 표에서는 최대 {CMP_MAX_SAVING.toLocaleString('ko-KR')}원입니다. 양도가액이 {eok(LRD.maxSalePrice)}원을 1원이라도 넘으면 늘어난 공제를 받지 못합니다. 양도일은 보통 잔금일(그 전에 등기했으면 등기접수일)이므로, 연말에 파는 집은 잔금일이 해를 넘기는지에 따라 세액이 달라집니다. 계산기에서 양도일만 바꿔 비교해 보세요.
      </p>
      <p className="g-p">
        다음으로 <strong>{krDate(REFORM.from)} 이후 양도분</strong>부터는 주택의 장기보유특별공제가 &lsquo;장기거주 소득공제&rsquo;로 이름과 방식이 바뀝니다(소득세법 §95② 개정). 1세대 1주택은 보유분을 줄이고 거주분을 늘려 {REFORM_YEAR + 1}년부터는 거주한 기간만 공제하고, 그 밖의 주택도 {REFORM_YEAR + 1}년부터는 2년 이상 거주했을 때만 공제합니다. 공제액에는 한도가 새로 생겨 사람별 연간 한도와 양도 물건별 한도를 각각 적용합니다.
      </p>
      <DataFigure n={6} title="양도 시기별 주택 장기보유특별공제(장기거주 소득공제) 공제율" source={<>자료: 재정경제부 「2026년 세제개편안」 상세본 57~59쪽(소득세법 §95②·⑥ 개정, {krDate(REFORM.from)} 이후 양도분) — lib/krCapitalGainsTax. 1세대 1주택은 거주분과 보유분을 더하고 기본요건(보유 {LTSD_MIN_HOLD_YEARS}년·거주 {LTSD_TABLE2_MIN_LIVE_YEARS}년)은 그대로, 그 밖의 주택 거주분은 2년 이상 거주했을 때만</>}>
        <table>
          <thead>
            <tr><th scope="col">양도 시기</th><th scope="col" className="r">1주택 거주분</th><th scope="col" className="r">1주택 보유분</th><th scope="col" className="r">그 밖의 주택</th><th scope="col" className="r">공제한도</th></tr>
          </thead>
          <tbody>
            {LTSD_SCHEDULE.map(r => (
              <tr key={r.label}>
                <th scope="row">{r.label}</th>
                <td className="r em">{r.live}</td>
                <td className="r">{r.hold}</td>
                <td className="r">{r.other}</td>
                <td className="r">{r.limit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        보유·거주 모두 10년인 1주택은 공제율이 {ONE_10.map(pct).join(' → ')}로 그대로지만, 다주택자가 살지 않고 10년 보유한 주택은 {OTHER_HOLD_10.map(pct).join(' → ')}로 줄어듭니다. 공제한도({REFORM_YEAR}년 {LTSD_SCHEDULE[1].limit}, {LAST_LIMIT.from.slice(0, 4)}년부터 {manwon(LAST_LIMIT.amount)})는 공제율을 곱해 나온 공제액에 거는 한도라 차익이 아주 큰 주택에만 걸립니다.
      </p>
      <p className="g-p">
        장기거주 소득공제의 거주기간은 국회 심의에서 더 넓게 인정하도록 고쳐졌습니다. 취학·근무 같은 부득이한 사유로 다른 시·군으로 옮겨 산 기간은 최장 {LRC.unavoidableMoveMaxYears}년까지 거주로 치고, 공동주택 리모델링 공사기간은 그 {pct(LRC.remodelingShare)}를 거주로 칩니다. {LRC.daycare.minUseYears}년 이상 어린이집으로 쓴 주택은 그 기간을 거주로 쳐 연 {pct(LRC.daycare.perYear)}(최대 {pct(LRC.daycare.max)})를 공제합니다. 이렇게 인정한 기간은 공제율을 정할 때만 쓰고, 1세대 1주택 비과세의 거주요건에는 쓰지 않습니다.
      </p>
      <h3 className="g-h3">한시 특례 — 고령 1주택자 감면·다주택 중과 완화</h3>
      <p className="g-p">
        {ELD_FIRST.year}년 1월 1일부터 {krDate(ELD.until)}까지 양도분에는 고령 1주택자 감면이 생깁니다(조세특례제한법 §71의3 신설). 1세대 1주택자가 양도일 현재 {ELD.residence.currentYears}년 이상 계속 살고 있고 모두 {ELD.residence.totalYears}년 이상 거주한 수도권 주택을 특수관계인이 아닌 사람에게 팔고 {ELD.moveWithinMonths}개월 안에 비수도권으로 이사하면, 만 {ELD.minAge}세 이상은 양도세를 {ELD_FIRST.year}년 {pct(ELD_FIRST.aged.rate)}(한도 {manwon(ELD_FIRST.aged.cap)})·{ELD_LAST.year}년 {pct(ELD_LAST.aged.rate)}(한도 {manwon(ELD_LAST.aged.cap)}) 줄여 줍니다. {ELD.minAge}세 미만은 비수도권 주택을 사서 그 집으로 이사해야 하고 {ELD_FIRST.year}년 {pct(ELD_FIRST.younger.rate)}(한도 {manwon(ELD_FIRST.younger.cap)})·{ELD_LAST.year}년 {pct(ELD_LAST.younger.rate)}(한도 {manwon(ELD_LAST.younger.cap)})입니다. 국회 심의에서 나이 기준이 만 65세에서 {ELD.minAge}세로 낮아지고 {ELD.minAge}세 미만 감면이 더해졌습니다. 판 뒤 {ELD.clawbackYears}년 안에 수도권 주택을 사거나 수도권으로 다시 이사하면 감면받은 세금과 이자상당액을 냅니다.
      </p>
      <p className="g-p">
        조정대상지역 다주택자의 중과도 한시로 낮아집니다(소득세법 §104⑦ 단서). 보유 {MHR.minHoldYears}년 이상 주택을 팔면 기본세율에 더하는 세율이 2주택 +{pp(MULTI_HOUSE_SURCHARGE.two)}·3주택 이상 +{pp(MULTI_HOUSE_SURCHARGE.threePlus)}에서 {MHR_FIRST.year}년 양도분 +{pp(MHR_FIRST.two)}·+{pp(MHR_FIRST.threePlus)}, {MHR_LAST.year}년 양도분 +{pp(MHR_LAST.two)}·+{pp(MHR_LAST.threePlus)}로 줄어듭니다. 중과가 적용된 {MHR_FIRST.year - 1}년 양도분도 {MHR_FIRST.year}년 1월 1일 이후 예정·확정신고하면 {MHR_FIRST.year}년 세율을 적용합니다(보유 {MHR.minHoldYears}년 이상). 이 계산기는 1주택 기준이라 고령 감면과 다주택 중과는 계산에 넣지 않습니다.
      </p>

      <h2 className="g-h2">보유·거주기간과 필요경비 — 입력 전에 확인할 것</h2>
      <ul className="g-list">
        <li><strong>취득일·양도일</strong>은 원칙적으로 잔금을 치른 날(대금청산일)이고, 잔금 전에 소유권이전등기를 했다면 등기접수일입니다(소득세법 §98, 시행령 §162). 계약일로 기간을 세면 {HOLD_MIN}년·{LTSD_MIN_HOLD_YEARS}년·{T2_FULL_YEARS}년 경계에서 구간이 어긋날 수 있습니다.</li>
        <li><strong>거주기간</strong>은 주민등록등본상 전입일부터 전출일까지로 봅니다(시행령 §154⑥). 실제로 살았어도 전입신고가 늦었다면 그만큼 빠집니다.</li>
        <li><strong>필요경비</strong>로는 취득세, 법무사·중개 수수료, 발코니 확장·새시·보일러 교체 같은 자본적지출이 인정됩니다. 도배·장판처럼 원상회복 성격의 수선비는 빠집니다. 영수증과 계좌이체 내역이 있어야 인정받기 쉽습니다.</li>
        <li><strong>상속·증여받은 주택</strong>은 취득가액이 상속·증여 당시 평가액이고 보유기간 계산도 달라질 수 있어, 이 계산기의 단순 입력으로는 정확하지 않을 수 있습니다.</li>
      </ul>

      <h2 className="g-h2">신고·납부 기한과 지방소득세</h2>
      <p className="g-p">
        양도소득세는 양도일(잔금일)이 속한 달의 말일부터 <strong>{CG_PRELIM_FILING_MONTHS}개월 이내</strong> 예정신고·납부해야 합니다(소득세법 §105). 예로 6월에 잔금을 받으면 {6 + CG_PRELIM_FILING_MONTHS}월 말까지 신고합니다. 산출된 양도세의 <strong>{pct(CG_LOCAL_TAX_RATE)}</strong>가 지방소득세로 추가되어 함께 납부합니다. 1세대 1주택이라도 {eok(TH)} 초과로 과세분이 생기면 신고해야 하고, 같은 해에 2건 이상 양도했는데 예정신고 때 합산하지 않았다면 다음 해 {CG_FINAL_FILING_MONTH}월 확정신고로 합산 정산해야 합니다. 기한을 넘기면 무신고·납부지연 가산세가 붙으므로 잔금일 기준으로 일정을 챙기세요.
      </p>

      <Faq items={FAQ_LD} />

      <AdSlot position="between-tools" minHeight={250} />

      {/* 관련 도구 */}
      <div>
        <h2 className="g-h2">함께 쓰면 좋은 도구</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
          {[
            { href: '/tools/finance/real-estate', name: '부동산 수익률 계산기', desc: '자기자본 수익률·레버리지 효과' },
            { href: '/tools/finance/severance', name: '퇴직금 계산기', desc: '평균/통상 자동 + 퇴직소득세' },
          ].map((t, i) => (
            <Link
              key={i}
              href={t.href}
              style={{
                display: 'block',
                padding: '14px 16px',
                background: 'var(--bg2)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-m)',
                textDecoration: 'none',
                transition: 'border-color 0.15s',
              }}
            >
              <p style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text)', marginBottom: '4px' }}>{t.name}</p>
              <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.5 }}>{t.desc}</p>
            </Link>
          ))}
        </div>
      </div>
    </ToolPage>
  )
}
