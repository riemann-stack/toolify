/* ──────────────────────────────────────────────────────
   lib/krCapitalGainsTax.ts
   주택 양도소득세 — 단일 소스 (사용처: capital-gains-tax 계산기·해설, real-estate 해설)
   근거(기준일 2026-12): 소득세법 §89①3호·시행령 §154·§156(1세대1주택 비과세, 고가주택 12억)·§95②(장기보유특별공제)·
   §103(양도소득 기본공제)·§104①(세율)·§104⑦(조정대상지역 다주택 중과), 지방세법 §103의3(양도소득 지방소득세 = 산출세액의 10%).
   2026년 세법 개정(2026.12.2 국회 본회의 의결 — 재정경제부 「2026년 세법개정안」 상세본 56~72쪽,
   국회 재정경제기획위원회 2026.11.30 수정 의결):
     2027.1.1 이후 양도분   10년 이상 거주한 양도가액 30억 이하 1세대1주택 기본공제 연 2,500만(§103 단서)
     2027~2028 양도분      고령 1주택자 수도권 주택 양도 감면(조특법 §71의3), 다주택 중과 한시 완화(§104⑦ 단서)
     2028.1.1 이후 양도분   주택 장기보유특별공제 → 장기거주 소득공제(공제율 단계 조정, 공제한도 신설 — §95②·⑥)
   시점에 따라 바뀌는 값은 양도일('YYYY-MM-DD') 키 + 조회 함수로 둔다. 바뀌기 전 양도분도 계산하므로 지난 값을 지우지 않는다.
   ────────────────────────────────────────────────────── */

/** 1세대1주택 비과세 한도(고가주택 경계) — 시행령 §156. 초과분은 (양도가액 − 12억) ÷ 양도가액만큼 과세(시행령 §160) */
export const CG_HIGH_PRICE_THRESHOLD = 1_200_000_000
/** 양도소득 기본공제 — §103①: 사람별·소득 그룹별(부동산 등·주식 등·파생상품 등·신탁수익권) 연 250만원 */
export const CG_BASIC_DEDUCTION = 2_500_000
/** 양도소득 지방소득세 = 양도소득세 산출세액 × 10% (지방세법 §103의3) */
export const CG_LOCAL_TAX_RATE = 0.1
/** 단기 보유 세율 — §104①: 주택·조합원입주권 보유 1년 미만 70% */
export const CG_SHORT_UNDER1_RATE = 0.7
/** 주택·조합원입주권 보유 1년 이상 2년 미만 60% */
export const CG_SHORT_UNDER2_RATE = 0.6
/** 분양권 보유 1년 이상 — 기간과 관계없이 60% 단일세율 (§104①, 2021.6.1 이후 양도). 1년 미만은 70% */
export const CG_PRESALE_RATE = 0.6
/** 단기 보유 세율 구간 경계(년) — §104①3호 보유 1년 미만 · 2호 1년 이상 2년 미만 (2026-12 확인) */
export const CG_SHORT_TERM_YEARS = { under1: 1, under2: 2 } as const

/** 1세대1주택 비과세 보유요건 — 시행령 §154①: 보유기간 2년 이상 (2026-12 확인) */
export const CG_ONE_HOUSE_MIN_HOLD_YEARS = 2
/** 취득 당시 조정대상지역에 있던 주택의 비과세 거주요건 — 시행령 §154① 괄호: 보유기간 중 거주 2년 이상.
 *  부칙 <대통령령 제28293호, 2017.9.19> §2②1호: 2017.8.2 이전 취득분은 종전 규정 → 2017.8.3 이후 취득분부터 */
export const CG_ADJUSTED_LIVE_REQUIREMENT = { minLiveYears: 2, acquiredFrom: '2017-08-03' } as const
/** 장기보유특별공제 대상 — §95②: 보유기간 3년 이상 */
export const LTSD_MIN_HOLD_YEARS = 3
/** 표2(1세대1주택 우대) 적용 — 시행령 §159의4: 보유기간 중 거주 2년 이상 */
export const LTSD_TABLE2_MIN_LIVE_YEARS = 2
/** 표2 공제율 합계 한도 — 보유 40% + 거주 40% = 80% (§95② 표2, 2027.12.31 양도분까지) */
export const LTSD_TABLE2_MAX_RATE = 0.8
/** 양도소득 예정신고 기한 — §105①1호: 양도일이 속하는 달의 말일부터 2개월 (2026-12 확인) */
export const CG_PRELIM_FILING_MONTHS = 2
/** 양도소득 확정신고 달 — §110①: 다음 연도 5월 1일부터 5월 31일까지 (2026-12 확인) */
export const CG_FINAL_FILING_MONTH = 5
/** 분양권을 1세대1주택 비과세 판정의 주택 수에 넣는 규정(§89② 본문) — 부칙 <법률 제17477호, 2020.8.18> §4:
 *  2021.1.1 이후 공급계약·매매·증여 등으로 취득한 분양권부터 (2026-12 확인) */
export const CG_PRESALE_HOUSE_COUNT_FROM = '2021-01-01'

/** 장기보유특별공제 표1(일반) — §95②: 보유 3년 6%, 매년 +2%, 15년 이상 30% (2027.12.31 양도분까지) */
export function ltsdTable1Rate(holdYears: number): number {
  if (holdYears < LTSD_MIN_HOLD_YEARS) return 0
  return Math.min(0.30, 0.02 * Math.floor(holdYears))
}

/** 표2(1세대1주택) 보유분 — 3년 12%, 매년 +4%, 10년 이상 40% */
export function ltsdTable2HoldRate(holdYears: number): number {
  if (holdYears < LTSD_MIN_HOLD_YEARS) return 0
  return Math.min(0.40, 0.04 * Math.floor(holdYears))
}

/** 표2(1세대1주택) 거주분 — 2~3년 8%(보유 3년 이상일 때 특례), 3년 12%, 매년 +4%, 10년 이상 40% */
export function ltsdTable2LiveRate(liveYears: number): number {
  if (liveYears < LTSD_TABLE2_MIN_LIVE_YEARS) return 0
  if (liveYears < 3) return 0.08
  return Math.min(0.40, 0.04 * Math.floor(liveYears))
}

/* ── 2026년 세법 개정 ─────────────────────────────────── */

/** 장기 거주 1세대1주택 기본공제 확대 — §103 단서 신설(2027.1.1 이후 양도분).
 *  10년 이상 거주한 양도가액 30억원 이하 1세대1주택을 양도하면 연 2,500만원(연 250만원 초과분은 그 주택 양도분에서만 공제).
 *  사람별·양도 물건별로 나눠 적용(부부 공동명의는 각각), 특수관계인 사이 양도와 비거주자는 제외 */
export const CG_LONG_RESIDENCE_DEDUCTION = {
  from: '2027-01-01', amount: 25_000_000, minLiveYears: 10, maxSalePrice: 3_000_000_000,
} as const

/** 양도일·1세대1주택 여부·거주 연수(보유 중 거주, 만 연수)·양도가액 → 기본공제 한도(원) */
export function cgBasicDeductionAt(o: { saleDate: string; oneHouse: boolean; liveYears: number; salePrice: number }): number {
  const c = CG_LONG_RESIDENCE_DEDUCTION
  const longResidence = o.saleDate.slice(0, 10) >= c.from && o.oneHouse
    && o.liveYears >= c.minLiveYears && o.salePrice > 0 && o.salePrice <= c.maxSalePrice
  return longResidence ? c.amount : CG_BASIC_DEDUCTION
}

/** 장기보유특별공제 공제율 한 칸 — 연 perYear, 최대 max */
export interface LtsdStep { perYear: number; max: number }
/** 양도 시기별 공제율 — from~until(포함) 양도분. live·hold가 null이면 그 공제가 없다 */
export interface LtsdPeriod { from: string; until: string | null; live: LtsdStep | null; hold: LtsdStep | null }

/** 1세대1주택 주택(표2) — 2028년부터 '장기거주 소득공제'로 바뀌며 거주 중심으로 단계 조정(§95② 개정, 2028.1.1 이후 양도분).
 *  기본요건(보유 3년 이상 + 거주 2년 이상)은 그대로. 2029년부터 보유분 없음 */
export const LTSD_ONE_HOUSE_PERIODS: readonly LtsdPeriod[] = [
  { from: '0000-01-01', until: '2027-12-31', live: { perYear: 0.04, max: 0.40 }, hold: { perYear: 0.04, max: 0.40 } },
  { from: '2028-01-01', until: '2028-12-31', live: { perYear: 0.06, max: 0.60 }, hold: { perYear: 0.02, max: 0.20 } },
  { from: '2029-01-01', until: null, live: { perYear: 0.08, max: 0.80 }, hold: null },
]

/** 1세대1주택이 아닌 주택(표1) — 2028년엔 거주공제(2년 이상 거주했을 때만)와 보유공제 중 높은 쪽, 2029년부터 거주공제만 */
export const LTSD_OTHER_HOUSE_PERIODS: readonly LtsdPeriod[] = [
  { from: '0000-01-01', until: '2027-12-31', live: null, hold: { perYear: 0.02, max: 0.30 } },
  { from: '2028-01-01', until: '2028-12-31', live: { perYear: 0.02, max: 0.30 }, hold: { perYear: 0.01, max: 0.15 } },
  { from: '2029-01-01', until: null, live: { perYear: 0.02, max: 0.30 }, hold: null },
]

/** 주택 장기거주 소득공제 공제한도 — §95⑥ 신설: 사람별 연간 한도와 양도 물건별 한도를 각각 적용
 *  (공동소유·나눠 판 경우는 지분·양도 비율로 안분). 2028년 양도분 20억원, 2029년부터 10억원 */
export const LTSD_LIMITS: readonly { from: string; until: string | null; amount: number }[] = [
  { from: '2028-01-01', until: '2028-12-31', amount: 2_000_000_000 },
  { from: '2029-01-01', until: null, amount: 1_000_000_000 },
]

/** 장기거주 소득공제(2028.1.1 이후 양도분)의 거주기간 인정 — §95⑥~⑧, 국회 재정경제기획위원회 2026.11.30 수정 의결.
 *  ① 1년 이상 살던 집에서 취학·근무상 형편 등 부득이한 사유로 다른 시·군으로 옮긴 기간을 최장 4년까지 거주로 친다(정부안 3년)
 *  ② 5년 이상 어린이집으로 쓴 주택은 그 기간을 거주로 쳐 연 2%(최대 30%)
 *  ③ 공동주택 리모델링 공사기간(사업계획승인일·허가일 현재 1년 이상 거주 중일 때)의 50%를 거주로 친다
 *  인정한 거주기간은 공제율에만 쓰고 1세대1주택 비과세의 2년 거주요건·1주택 우대공제 요건에는 쓰지 않는다 */
export const LTSD_RESIDENCE_CREDIT = {
  from: '2028-01-01',
  unavoidableMoveMaxYears: 4,
  daycare: { minUseYears: 5, perYear: 0.02, max: 0.30 },
  remodelingShare: 0.5,
} as const

/** 고령 1주택자 수도권 주택 양도 감면 — 조특법 §71의3 신설(2027.1.1~2028.12.31 양도분).
 *  1세대1주택자가 양도일 현재 2년 계속 거주 중이고 보유 중 모두 5년 이상 거주한 수도권 주택을 특수관계인이 아닌 사람에게 팔고
 *  6개월 안에 비수도권으로 이주(60세 미만은 비수도권 주택을 취득해 그 주택으로 이주)하면 양도세를 감면한다.
 *  국회 수정(2026.11.30): 나이 기준 만 65세 → 만 60세, 60세 미만 감면 신설.
 *  양도 후 5년 안에 수도권 주택을 취득하거나 수도권으로 이주, 판 주택을 세대원이 다시 사면 감면세액 + 이자상당가산액 추징 */
export const ELDERLY_ONE_HOUSE_RELIEF = {
  minAge: 60,
  until: '2028-12-31',
  residence: { currentYears: 2, totalYears: 5 },
  moveWithinMonths: 6,
  clawbackYears: 5,
  byYear: [
    { year: 2027, aged: { rate: 0.5, cap: 500_000_000 }, younger: { rate: 0.25, cap: 200_000_000 } },
    { year: 2028, aged: { rate: 0.3, cap: 300_000_000 }, younger: { rate: 0.15, cap: 100_000_000 } },
  ],
} as const

/** 조정대상지역 다주택 중과 — §104⑦: 기본세율 + 20%p(1세대 2주택)·+30%p(3주택 이상) */
export const MULTI_HOUSE_SURCHARGE = { two: 0.2, threePlus: 0.3 } as const

/** 법인이 주택(부수토지 포함)을 양도하면 각 사업연도 소득에 대한 법인세에 더해 내는 '토지등 양도소득에 대한 법인세' 세율 —
 *  법인세법 §55의2①2호 100분의 20(미등기 100분의 40, 2026-12 확인). 계산기는 쓰지 않고 안내 문구에만 쓴다 */
export const CORP_HOUSE_TRANSFER_SURCHARGE_RATE = 0.2

/** 다주택 중과 한시 배제(유예) — 시행령 §167의3①12호의2(보유 2년 이상 주택, 2026-12 확인).
 *  from: 부칙 <대통령령 제32654호, 2022.5.31> §4 — 2022.5.10 이후 양도분부터. until: 가목 '2026년 5월 9일까지 양도'.
 *  경과조치(다목): until까지 매매계약·계약금을 받았으면 계약일부터 4개월(나목4) 표의 서울 21개 구·경기 일부는 6개월) 안 양도분도 배제 */
export const MULTI_HOUSE_SURCHARGE_SUSPENSION = {
  from: '2022-05-10',
  until: '2026-05-09',
  contractGraceMonths: { general: 4, listed: 6 },
} as const

/** 다주택 중과 한시 완화 — §104⑦ 단서 신설: 보유 2년 이상 주택을 아래 해에 양도하면 가산 세율을 낮춘다.
 *  중과세율이 적용된 2026년 양도분도 2027.1.1 이후 예정·확정신고하면 2027년 값(보유 2년 이상) */
export const MULTI_HOUSE_SURCHARGE_RELIEF = {
  minHoldYears: 2,
  byYear: [
    { year: 2027, two: 0.05, threePlus: 0.10 },
    { year: 2028, two: 0.10, threePlus: 0.15 },
  ],
} as const
