/* ──────────────────────────────────────────────────────
   lib/krLoanRules.ts
   주택담보대출 규제 — LTV·DSR 한도·스트레스 가산금리·주담대 금액 상한 — 단일 소스
   (+ 파일 끝: DSR 안내용 규제 수치·부채산정방식 〈표 3〉, 법정 최고금리, 신용카드 할부 항변권 기준)
   사용처: finance/auction (auctionUtils.ts가 지역·명의 선택지를 이 규칙으로 변환)
           · finance/dsr (주담대 금액 상한·스트레스 단계 적용률, 페이지·계산기 문구의 규제 수치)
           · finance/installment (법정 최고금리·할부 항변권 기준·청약철회 기간 — 페이지 문구)
           · finance/loan (DSR 한도 판정·중도상환수수료 기간 계산, LTV·주담대 금액 상한 문구 — 2026-12-04)
           — real-estate는 아직 자체 값 사용(후속: 이 모듈로 이전)
   기준일: 2026-09 (2025.10.16 시행 10·15 주택시장 안정화 대책 기준, 경락잔금대출에도 동일 적용)
   출처: 금융위원회 10·15 대책 FAQ(fsc.go.kr), 금융위원회 보도자료 「다주택자 규제지역 내 주택담보대출 허용」
         (2023.3.2 시행 은행업감독규정 개정), 6·27 가계부채 관리 강화 방안(2025.6.28 시행)
   ── 금액 단위: 만원 (auction·dsr 도구와 같은 단위) ──
   ──────────────────────────────────────────────────────

   [규칙]
   · 규제지역(조정대상지역·투기과열지구 — 서울 전역·경기 12곳) LTV:
       무주택자·처분조건부 1주택자 40%, 유주택자 추가 구입 0%, 생애최초 구입자 70% 유지(10·15 대책)
   · 비규제지역 LTV: 무주택·1주택 70%, 다주택자(2주택 이상 보유)·주택임대·매매사업자(법인 포함) 60%
   · 수도권·규제지역 주담대 금액 상한: 시가 15억 이하 6억 / 15억 초과~25억 이하 4억 / 25억 초과 2억
   · 스트레스 DSR: 수도권·규제지역 주담대 스트레스 금리 하한 3%p (그 외 수도권 1.5%p, 지방은 더 낮을 수 있음)
   · DSR 한도(은행권): 연소득 대비 연 원리금 40%
   · 수도권은 비규제지역이라도 6·27 대책 이후 다주택자 추가 구입 주담대 금지(0%),
     1주택자는 기존 주택 처분 조건부로만 허용 — 현재 도구가 수도권 여부를 받지 않아 규칙에 넣지 않았다(후속).
   ────────────────────────────────────────────────────── */

/** 비규제지역 LTV (%) — 무주택·1주택 */
export const LTV_NON_REGULATED = 70
/** 비규제지역 LTV (%) — 다주택자(2주택 이상 보유)·주택임대·매매사업자(법인 포함) */
export const LTV_NON_REGULATED_MULTI = 60
/** 규제지역 LTV (%) — 무주택자·처분조건부 1주택자 */
export const LTV_REGULATED_NO_HOME = 40
/** 규제지역 LTV (%) — 유주택자 추가 구입 */
export const LTV_REGULATED_HAS_HOME = 0
/** 규제지역 LTV (%) — 생애최초 구입자 (10·15 대책). 현재 recommendLtv는 이 구분을 받지 않는다 */
export const LTV_REGULATED_FIRST_TIME = 70

/** 스트레스 금리 가산 (%p) — 수도권·규제지역 주담대 하한 */
export const STRESS_RATE_REGULATED = 3.0
/** 스트레스 금리 가산 (%p) — 그 외 기본값 */
export const STRESS_RATE_DEFAULT = 1.5

/** 은행권 DSR 한도 (비율) — 연 원리금 / 연소득 ≤ 0.40 */
export const DSR_LIMIT_RATIO = 0.40

/** 수도권·규제지역 주담대 금액 상한 구간 (만원) — 담보가 upTo 이하 → cap. 마지막 구간 upTo = Infinity */
export const MORTGAGE_CAP_TIERS_MAN: readonly { readonly upTo: number; readonly cap: number }[] = [
  { upTo: 150_000,  cap: 60_000 },   // 15억 이하 → 6억
  { upTo: 250_000,  cap: 40_000 },   // 15억 초과~25억 이하 → 4억
  { upTo: Infinity, cap: 20_000 },   // 25억 초과 → 2억
]

export interface LtvBorrower {
  /** 규제지역(조정대상지역·투기과열지구) 여부 */
  regulated: boolean
  /** 취득 전 보유 주택 수 (0 = 무주택) */
  homesOwned: number
  /** 법인·주택임대·매매사업자 */
  business: boolean
}

/** 지역·보유 주택 기준 LTV 기본값(%) — 규제지역: 무주택 40 / 유주택·법인 0, 비규제: 70 (다주택·법인 60) */
export function recommendLtv(b: LtvBorrower): number {
  if (!b.regulated) {
    return b.business || b.homesOwned >= 2 ? LTV_NON_REGULATED_MULTI : LTV_NON_REGULATED
  }
  return !b.business && b.homesOwned === 0 ? LTV_REGULATED_NO_HOME : LTV_REGULATED_HAS_HOME
}

/** 지역 기준 스트레스 금리 가산(%p) 기본값 */
export function recommendStressRate(regulated: boolean): number {
  return regulated ? STRESS_RATE_REGULATED : STRESS_RATE_DEFAULT
}

/** 담보가(만원) → 주담대 금액 상한(만원), 지역 구분 없이 구간만 적용 — 15억 이하 6억 / 15~25억 4억 / 25억 초과 2억 */
export function mortgagePriceCapMan(priceMan: number): number {
  for (const t of MORTGAGE_CAP_TIERS_MAN) if (priceMan <= t.upTo) return t.cap
  return MORTGAGE_CAP_TIERS_MAN[MORTGAGE_CAP_TIERS_MAN.length - 1].cap   // NaN 등 비교 불가 입력 → 최저 상한
}

/** 규제지역 주담대 금액 상한 (만원). 비규제는 상한 없음(Infinity) */
export function mortgageCapMan(priceMan: number, regulated: boolean): number {
  return regulated ? mortgagePriceCapMan(priceMan) : Infinity
}

/* ── DSR·스트레스 DSR 안내용 규제 수치 — finance/dsr 계산기 기본값·페이지 문구가 읽는다 (2026-12-03, 기준 2026년 7월) ── */

/** 제2금융권(저축은행·여신전문금융회사 등) 차주단위 DSR 한도 (비율) — 은행권은 DSR_LIMIT_RATIO(0.40).
 *  금융위원회 「가계부채 관리 강화방안」(2021.10.26, 제2금융권 60% → 50%), 상호저축은행업감독규정·여신전문금융업감독규정.
 *  상호금융·보험도 같은 50%로 통용된다(감독규정 원문 대조는 저축은행·여전업권) */
export const DSR_LIMIT_RATIO_NONBANK = 0.50

/** 차주단위 DSR 적용 대상 — 총대출액(신청분 포함)이 이 금액을 넘는 차주 (만원). 차주단위 DSR 3단계(2022.7.1 시행) */
export const DSR_BORROWER_TOTAL_LOAN_OVER_MAN = 10_000

/** DSR 적용 제외 소액대출 — 이 금액 이하 (만원). 은행업감독규정 [별표6] 제4호마목·은행업감독업무시행세칙 [별표18] 제12호 나목 */
export const DSR_EXEMPT_SMALL_LOAN_MAN = 300

/** 생애최초 주택구입자 LTV 최대 (%) — 수도권·규제지역 밖. 2022.8.1부터 지역·주택가격과 무관하게 80%였고,
 *  6·27 대책(2025.6.28 시행)으로 수도권·규제지역은 70%(LTV_REGULATED_FIRST_TIME) */
export const LTV_FIRST_TIME_MAX = 80

/** 기준 스트레스 금리 하한·상한 (%p) — 「과거 5년 중 가장 높았던 월별 가계대출 가중평균금리 − 현재 금리」를
 *  이 범위로 묶는다(금융위원회 「스트레스 DSR 도입방안」 2023.12.27). 1~3단계 시행 당시 기준 스트레스 금리는 모두 하한이어서
 *  단계별 변동형 가산은 하한 × 적용률(0.38·0.75·1.5%p, 금융위 보도자료). 현재 적용값은 STRESS_RATE_DEFAULT·STRESS_RATE_REGULATED */
export const STRESS_RATE_FLOOR = 1.5
export const STRESS_RATE_CEILING = 3.0

/** 스트레스 DSR 단계별 적용률(기준 스트레스 금리에 곱하는 비율, 금융위원회 보도자료) —
 *  1단계 25%(2024.2.26 시행, 은행 주담대) · 2단계 50%(2024.9.1, 은행 주담대·신용, 2금융 주담대) · 3단계 100%(2025.7.1, 전 업권 가계대출).
 *  지방(수도권 외) 주담대는 3단계 시행 뒤에도 2단계 적용률로 유예(기한은 STRESS_LOCAL_MORTGAGE_DEFERRAL) */
export const STRESS_DSR_PHASES: readonly { readonly phase: 1 | 2 | 3; readonly ratio: number }[] = [
  { phase: 1, ratio: 0.25 },
  { phase: 2, ratio: 0.5 },
  { phase: 3, ratio: 1 },
]

/** 지방(서울·경기·인천 밖) 주택담보대출 — 스트레스 DSR 3단계 대신 2단계 적용률(50%)을 이날(until)까지 적용한다.
 *  3단계 시행방안(2025.5.20, 2025년 말까지) → 6개월 연장(2025.12.10 발표, 2026.6.30까지) →
 *  6개월 추가 연장(announced 2026.6.18 금융위원회 발표, 2026.12.31까지). 기한 안에 대출을 접수했거나
 *  매매계약·계약금 납부가 증명되면 기한 뒤에도 2단계를 적용한다(경과규정). 다시 연장·종료되면 이 값만 고친다. */
export const STRESS_LOCAL_MORTGAGE_DEFERRAL = { until: '2026-12-31', announced: '2026-06-18' } as const

/** 혼합형·주기형 주담대의 스트레스 금리 적용비율 — 만기에서 고정금리 기간(혼합형)·금리변동주기(주기형)가 차지하는 비중 구간별.
 *  금융위원회 공고 제2026-362호(2026.6.18, 「3단계 스트레스 DSR 제도」 행정지도 변경 시행 예고, 2026.7.1 시행)의 표:
 *    3단계 — 혼합형 80%·60%·40%, 주기형 40%·30%·20% (비중 30% 미만 · 30~50% · 50~70%), 70% 이상은 미적용
 *    2단계(표의 괄호) — 혼합형 60%·40%·20%, 주기형 30%·20%·10%. 1단계도 같은 비율이다(「스트레스 DSR 도입방안」 2023.12.27 —
 *      만기 30년이면 고정기간·주기 5~9년 60%/30%, 9~15년 40%/20%, 15~21년 20%/10%)
 *  고정기간·주기가 5년(STRESS_FIXED_MIN_YEARS) 미만이면 변동형과 같이 100%. 변동형은 100%, 만기 내내 고정금리면 미적용.
 *  수도권·규제지역 밖 주담대는 기한(STRESS_LOCAL_MORTGAGE_DEFERRAL)까지 2단계 비율을 쓴다. */
export const STRESS_FIXED_SHARE_BOUNDS = [0.3, 0.5, 0.7] as const
export const STRESS_FIXED_MIN_YEARS = 5
export type StressRateTypeKey = 'mixed' | 'periodic'
export const STRESS_RATE_TYPE_RATIOS: { readonly [phase in 1 | 2 | 3]: { readonly [k in StressRateTypeKey]: readonly [number, number, number] } } = {
  1: { mixed: [0.6, 0.4, 0.2], periodic: [0.3, 0.2, 0.1] },
  2: { mixed: [0.6, 0.4, 0.2], periodic: [0.3, 0.2, 0.1] },
  3: { mixed: [0.8, 0.6, 0.4], periodic: [0.4, 0.3, 0.2] },
}

/** 혼합·주기형 적용비율 — fixedYears: 고정금리 기간·금리변동주기(년), termYears: 대출 만기(년) */
export function stressRateTypeRatio(type: StressRateTypeKey, phase: 1 | 2 | 3, fixedYears: number, termYears: number): number {
  if (!(fixedYears >= STRESS_FIXED_MIN_YEARS) || !(termYears > 0)) return 1
  const tier = STRESS_FIXED_SHARE_BOUNDS.findIndex(b => fixedYears / termYears < b)
  return tier < 0 ? 0 : STRESS_RATE_TYPE_RATIOS[phase][type][tier]
}

/** 신용대출 스트레스 금리 — 신용대출 잔액이 이 금액을 넘을 때만 부과 (만원). 2단계(2024.9.1)부터, 3단계도 같음 */
export const CREDIT_LOAN_STRESS_OVER_MAN = 10_000

/** 수도권·규제지역 주택담보대출 만기 최장 (년) — 6·27 가계부채 관리 강화 방안(2025.6.28 시행) */
export const MORTGAGE_MAX_YEARS_REGULATED = 30

/* ── DSR 부채산정방식 — 은행업감독업무시행세칙 [별표18] 제12-2호 바목 〈표 3〉(개정 2024.3.7, 현행 세칙 시행 2026.6.30) ──
   다른 대출을 심사할 때 이미 가진 대출의 원금을 몇 년에 나눠 잡는지(산정만기, 년). 이자는 전 항목 실제 부담액.
   계산기는 기존 대출 연 원리금을 직접 받으므로 계산에 쓰지 않고, finance/dsr 페이지의 표·문구가 읽는다.
   경과조치 〈표 3-1〉(신용대출 10년 → 7년 → 5년, 비주택담보대출 10년 → 8년)은 날짜에 묶인 이력이라 페이지 문구로 둔다. */
export const DSR_DEBT_TERM_YEARS = {
  /** 주택담보대출(개별 주담대·잔금대출) 원금 일시 상환 — 대출총액 ÷ 대출기간, 최대 이 햇수 */
  mortgageBulletMax: 10,
  /** 중도금 및 이주비 — 대출총액 ÷ 이 햇수 */
  interimRelocation: 25,
  /** 전세보증금담보대출 — 대출총액 ÷ 이 햇수 (전세자금대출은 원금 불포함) */
  jeonseDepositCollateral: 4,
  /** 비주택담보대출(오피스텔 외) — 대출총액 ÷ 이 햇수 */
  nonHousingCollateral: 8,
  /** 오피스텔 담보대출 원금 일시 상환 — 대출총액 ÷ 이 햇수 (분할상환은 주택담보대출과 같은 방식) */
  officetelBullet: 8,
  /** 유가증권담보대출 — 대출총액 ÷ 이 햇수 */
  securitiesCollateral: 8,
  /** 기타담보대출(주5 — 지급보증담보대출, 유가증권 외 기타담보대출 등) — 대출총액 ÷ 이 햇수 */
  otherCollateral: 10,
  /** 신용대출 분할상환 외(만기일시상환 등) — 대출총액 ÷ 이 햇수 */
  credit: 5,
  /** 신용대출 분할상환(주3) — 대출총액 ÷ 약정만기(이 범위: 5년 이상, 10년 이내) */
  creditAmortizingMin: 5,
  creditAmortizingMax: 10,
  /** 장기카드대출(카드론) — 대출총액 ÷ 약정만기: 분할상환(주6) 5년 이내 · 분할상환 외 3년 이내 */
  cardLoanAmortizingMax: 5,
  cardLoanOtherMax: 3,
  /** 기타대출(주7 — 할부·리스·단기카드대출·학자금·대부업 등) — 향후 이 햇수 동안의 실제 상환액 */
  otherLoanYears: 1,
} as const
/** 〈표 3〉 주3) 분할상환 신용대출 — 거치기간 없이 분기·월별 균등분할상환하면서 분할상환 금액이 총 대출액의 이 비율 이상 */
export const DSR_CREDIT_AMORTIZING_MIN_SHARE = 0.4
/** 〈표 3〉 주4) 오피스텔 담보대출 — 분할상환 시 거치기간이 이 햇수를 넘으면 원금 일시 상환으로 간주 */
export const DSR_OFFICETEL_GRACE_MAX_YEARS = 1

/* ── 여신 이자율 상한·신용카드 할부 — finance/installment 페이지 문구가 읽는다 (2026-12-03, 기준 2026년 9월) ── */

/** 법정 최고금리 (비율) — 여신금융기관(카드사 등)이 받을 수 있는 이자율 상한. 대부업법 제15조①(여신금융기관의 이자율 제한)·
 *  같은 법 시행령 제9조① 연 20%(2021.7.7 시행). 대부업자(법 제8조①)·개인 간 금전대차(이자제한법)도 연 20% */
export const LEGAL_MAX_INTEREST_RATE = 0.2

/** 신용카드 할부 항변권 — 할부가격이 이 금액 이상일 때만 카드사(신용제공자)에 남은 할부금 지급을 거절할 수 있다 (만원).
 *  할부거래에 관한 법률 제16조(소비자의 항변권)·같은 법 시행령(신용카드 할부의 항변권 제한 금액) */
export const CARD_INSTALLMENT_DEFENSE_MIN_PRICE_MAN = 20

/** 할부계약 — 대금을 2개월 이상의 기간에 걸쳐 이 횟수 이상 나누어 내는 계약(할부거래에 관한 법률 제2조제1호).
 *  카드 할부는 n개월 할부 = n회 납부라 이 개월 수 이상 할부부터 할부계약(간접할부계약)에 해당한다 */
export const INSTALLMENT_MIN_PAYMENTS = 3

/* ── 중도상환수수료 기간·할부 청약철회 기간 — finance/loan 계산·문구, finance/installment 문구가 읽는다 (2026-12-04, 조문 대조 2026-12-04) ── */

/** 중도상환수수료를 받을 수 있는 기간 (년) — 대출계약이 성립한 날부터 이 기간 안에 갚을 때만 받을 수 있고, 그 뒤에 받으면
 *  불공정영업행위다(금융소비자 보호에 관한 법률 제20조①4호나목1), 2026.1.2 시행본. 다른 법령이 허용하거나 시행령이 정한 경우는 예외) */
export const PREPAYMENT_FEE_MAX_YEARS = 3

/** 할부계약 청약철회 기간 (일) — 계약서를 받은 날(재화등을 늦게 받았으면 받은 날)부터 이 기간 안에 철회할 수 있다
 *  (할부거래에 관한 법률 제8조①1호. 당사자가 더 긴 기간을 약정하면 그 기간) */
export const INSTALLMENT_WITHDRAWAL_DAYS = 7
