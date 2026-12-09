/* ──────────────────────────────────────────────────────
   lib/krVehicleTax.ts
   자동차 취득세 감면 한도·자동차세(배기량별 cc당 세액·차령 경감·연납 공제)·지방교육세·
   공채 매입 비율·경유차 환경개선부담금 대상 연식 — 단일 소스 (2026년 과세연도 기준)
   사용처: finance/car-tax (carTaxData.ts가 재수출) · finance/car-cost (자동차세 칩·가이드 표)
   기준일: 2026-09 (연납 공제·차령 경감·감면 요건은 2026-12-04 현행 조문 대조)
   ──────────────────────────────────────────────────────

   [법적 근거]
   1) 취득세 — 지방세법 §12①2호: 비영업용 승용 7% · 경형 4% · 영업용 4%
      · 전기·수소 140만원 한도 면제, 하이브리드 감면은 2024년 종료 (지방세특례제한법 §66)
      · 경차(비영업용 승용 경형) 75만원 한도 면제 — 지특법 §67①, 2027-12-31까지
      · 다자녀(18세 미만 자녀 양육, 1대, 6인승 이하 승용) — 지특법 §22의2, 2027-12-31까지
        3자녀 이상 면제(140만 한도) / 2자녀 50% 경감(70만 한도, 2025.1 신설)
   2) 자동차세 — 지방세법 §127①: 비영업용 승용 cc당 1,000cc 이하 80원 · 1,600cc 이하 140원 · 1,600cc 초과 200원
                                  영업용 승용 1,600cc 이하 18원 · 2,500cc 이하 19원 · 2,500cc 초과 24원
      · 전기·수소 등 그 밖의 승용(배기량 없음) 비영업용 10만원 정액 (§127①1호)
      · 차령 경감 — §127①2호·시행령 §122②: 차령 = 과세연도 − 최초등록연도 + 1, 차령 3부터 (차령 − 2) × 5%, 최대 50%
      · 연납 공제 — §128③(2025.12.31 개정, 2026.1.1 시행)·시행령 §125③⑥: 1월 일시납 = 연세액 × 남은 일수(2.1~12.31)/365 × 이자율 5%
        ≈ 4.58% (2026년 334일/365일 = 4.5753…%)
   3) 지방교육세 — 지방세법 §151①: 자동차세액(비영업용 승용)의 30%
   4) 공채 — 서울시 도시철도공채 조례(비영업용 승용: 1,600cc 미만 9% · 2,000cc 미만 12% · 2,000cc 이상 20%),
      경차(1,000cc 미만) 매입 면제. 그 밖의 지역·전기차·영업용은 지역 대표값(약식).
   5) 환경개선부담금 — 유로4 이하 경유차만 부과. 환경부: 2012년 3월 이후 새로 부과 대상이 되는 차량 없음
      → 등록연도 2011년 이하를 대상으로 추정.

   [갱신] 과세연도(계산 기준 해)는 날짜에서 정해진다 — vehicleTaxYearAt(todayStr()), 페이지는 빌드 날짜·계산기는 기기 날짜.
         새 과세연도의 조문을 대조하면 VEHICLE_TAX_RULES_YEAR(화면의 'N년 기준' 표기)를 올린다.
         ANNUAL_PREPAY_DISCOUNT(= prepayDiscountRate(1, 해) 소수 넷째 자리 반올림)는 평년 334/365·윤년 335/366 모두 4.58%라 해마다 같다
         (tests/golden/vehicleTax가 2026~2035년을 확인).
   출처: 위택스 https://www.wetax.go.kr · 국가법령정보센터 지방세법·지방세특례제한법
   ────────────────────────────────────────────────────── */

import { yearOf } from './date'

/** 세율·감면 한도·기한을 현행 조문과 대조한 과세연도 — 화면의 'N년 기준' 표기(2026-12-04 대조).
 *  과세연도가 이 해를 넘으면 화면은 'N년 조문 기준'으로 남기고, 새 해 조문을 대조한 뒤 올린다 */
export const VEHICLE_TAX_RULES_YEAR = 2026

/** 계산 기준 과세연도 — 날짜('YYYY-MM-DD', KST)의 해. '경과 년수'로 등록연도(= 과세연도 − 경과 년수)를 내고
 *  연납 공제의 남은 일수·그해 일수(윤년)를 센다. 렌더 경로에서 new Date()를 부르지 않도록 날짜를 받는다 —
 *  페이지는 빌드 날짜(todayStr()), 계산기는 buildDate + 마운트 뒤 기기 날짜(useSyncExternalStore) */
export function vehicleTaxYearAt(date: string): number {
  return yearOf(date)
}

export type CarType = 'normal' | 'light' | 'business' | 'ev' | 'hybrid'
export type FuelType = 'gasoline' | 'diesel' | 'lpg' | 'electric' | 'hybrid'
export type RegionId = 'seoul' | 'busan' | 'daegu' | 'incheon' | 'gwangju' | 'daejeon' | 'ulsan' | 'sejong' | 'gyeonggi' | 'other'

export interface RegionInfo {
  id: RegionId
  name: string
  /** 차량가 대비 공채 매입 비율 (지방·도시철도채권) */
  bondRate: number
}

/** 지역별 공채 매입 비율 (2025~2026 기준 — 도시철도채권/지역개발채권).
 *  서울은 배기량별로 다르다 → bondRateFor()를 거칠 것. 그 밖의 지역도 조례상 배기량별 차등이 있으나 약식(대표값). */
export const REGIONS: RegionInfo[] = [
  { id: 'seoul',    name: '서울',           bondRate: 0.12 },
  { id: 'busan',    name: '부산',           bondRate: 0.04 },
  { id: 'daegu',    name: '대구',           bondRate: 0.04 },
  { id: 'incheon',  name: '인천',           bondRate: 0.04 },
  { id: 'gwangju',  name: '광주',           bondRate: 0.04 },
  { id: 'daejeon',  name: '대전',           bondRate: 0.04 },
  { id: 'ulsan',    name: '울산',           bondRate: 0.04 },
  { id: 'sejong',   name: '세종',           bondRate: 0.04 },
  { id: 'gyeonggi', name: '경기·기타 광역', bondRate: 0.06 },
  { id: 'other',    name: '도 (군·시)',     bondRate: 0.04 },
]

/* ─── 취득세 ─── */
export const ACQUISITION_TAX_RATES: Record<CarType, number> = {
  normal:   0.07,   // 일반 승용 7%
  light:    0.04,   // 경차 4%
  business: 0.04,   // 영업용 4%
  ev:       0.07,   // 전기·수소 7% 적용 후 140만원 한도 면제
  hybrid:   0.07,   // 하이브리드 (감면 종료, 일반과 동일)
}

/** 친환경차 취득세 감면 한도 (2025~2026) */
export const EV_TAX_CAP = 1_400_000    // 전기·수소 140만원 한도 면제
export const HYBRID_TAX_CAP = 0        // 하이브리드 감면 2024 종료
/** 경차(비영업용 승용 경형) 취득세 면제 한도 — 지방세특례제한법 §67①, 2027-12-31까지 */
export const LIGHT_TAX_CAP = 750_000
/** 다자녀 취득세 감면 (지특법 §22의2, 18세 미만 자녀 양육 1대 · 2027-12-31까지) — 6인승 이하 승용 기준
 *  3자녀 이상: 면제(한도 140만) / 2자녀: 50% 경감(한도 70만, 2025.1 신설) */
export const MULTI_CHILD_TAX_CAP = 1_400_000
export const TWO_CHILD_TAX_RATE = 0.5
export const TWO_CHILD_TAX_CAP = 700_000
/** 다자녀 감면 요건 — 18세 미만 자녀, 한도가 붙는 승용은 '승차정원 7~10명 외'(= 6인승 이하), 2027-12-31까지 취득 (지특법 §22의2①②) */
export const MULTI_CHILD_RELIEF = { childUnderAge: 18, cappedMaxSeats: 6, until: '2027-12-31' } as const

/** 경차(경형 승용) 배기량 기준 — 1,000cc '미만' (자동차관리법 시행규칙 별표 1, 조특법 시행령 §112의2①과 같은 기준). 공채 매입 면제 판정에도 쓴다 */
export const LIGHT_CAR_CC_UNDER = 1000
/** 경차 취득세 면제(LIGHT_TAX_CAP) 기한 — 지특법 §67① */
export const LIGHT_CAR_RELIEF_UNTIL = '2027-12-31'
/** 경차 유류세(개별소비세) 환급 — 연 30만원 한도 (조특법 §111의2③·시행령 §112의2③).
 *  환급 대상은 2026-12-31까지 구매한 유류(§111의2①, 2026-12-06 현행 조문 대조). 기한이 지나면 화면 문구가
 *  '…까지였음'으로 바뀐다(car-tax lightFuelRefundText). 연장 개정이 공포되면 until을 고친다 */
export const LIGHT_CAR_FUEL_REFUND = { annualCap: 300_000, until: '2026-12-31' } as const
/** 경차 유류세 환급 연장안 — 정부 2026년 세제개편안(2026-08-03 발표): 적용기한 3년 연장(2029-12-31).
 *  2026-12-06 현재 국회 의결·공포를 확인하지 못해 계산·기한에 쓰지 않고 '확정 전' 안내에만 쓴다 */
export const LIGHT_CAR_FUEL_REFUND_PROPOSAL = { until: '2029-12-31', announced: '2026-08-03' } as const
/** 장애인 자동차 취득세·자동차세 면제 — 승용은 배기량 2,000cc 이하(또는 7~10인승 등), 2027-12-31까지 (지특법 §17①1호) */
export const DISABLED_CAR_RELIEF = { maxCc: 2000, until: '2027-12-31' } as const

/* ─── 자동차세 (cc당 세액, 원) — 지방세법 §127① ─── */
export interface PerCcBracket {
  /** 이 구간의 배기량 상한 (이하, cc) */
  ccMax: number
  /** cc당 세액 (원) */
  perCc: number
}

/** 비영업용 승용: 1,000cc 이하 80원 · 1,600cc 이하 140원 · 1,600cc 초과 200원 */
export const CAR_TAX_PER_CC_NON_BUSINESS: readonly PerCcBracket[] = [
  { ccMax: 1000,     perCc: 80 },
  { ccMax: 1600,     perCc: 140 },
  { ccMax: Infinity, perCc: 200 },
]

/** 영업용 승용: 1,000cc 이하 18원 · 1,600cc 이하 18원 · 2,000cc 이하 19원 · 2,500cc 이하 19원 · 2,500cc 초과 24원 */
export const CAR_TAX_PER_CC_BUSINESS: readonly PerCcBracket[] = [
  { ccMax: 1000,     perCc: 18 },
  { ccMax: 1600,     perCc: 18 },
  { ccMax: 2000,     perCc: 19 },
  { ccMax: 2500,     perCc: 19 },
  { ccMax: Infinity, perCc: 24 },
]

/** 배기량 → cc당 세액. 어느 구간에도 들지 않는 값(NaN)은 마지막(최고) 구간으로 둔다. */
export function carTaxPerCc(cc: number, isBusiness: boolean): number {
  const table = isBusiness ? CAR_TAX_PER_CC_BUSINESS : CAR_TAX_PER_CC_NON_BUSINESS
  for (const b of table) if (cc <= b.ccMax) return b.perCc
  return table[table.length - 1].perCc
}

/** 자동차세 본세 (연, 원) = 배기량 × cc당 세액. 차령 경감·연납 공제·지방교육세 전. */
export function annualTaxByCC(cc: number, isBusiness: boolean): number {
  return cc * carTaxPerCc(cc, isBusiness)
}

/** 전기차 자동차세 본세 (정액, 2026 기준). 지방교육세 30% 별도 가산 → 합계 13만원 */
export const EV_ANNUAL_TAX = 100_000

/** 차령 경감 — 지방세법 §127①2호: 차령 3년 이상인 비영업용 승용은 세액 × 5/100 × (차령 − 2)를 감액하고,
 *  차령이 12년을 넘으면 12년으로 본다 → 최대 50%. (fromAge − 1) = 2, max = perYear × (capAge − 2) */
export const CAR_TAX_AGE_DISCOUNT = { fromAge: 3, perYear: 0.05, capAge: 12, max: 0.5 } as const

/** 차령 경감률 — 지방세법 §127①2호·시행령 §122②: 차령 = 과세연도 − 최초등록연도 + 1 (등록한 해 = 차령 1).
 *  차령 3부터 (차령 − 2) × 5%, 최대 50% (차령 12 이상). 인자는 '경과 년수'가 아니라 **차령**. */
export function annualTaxAgeDiscount(carAge: number): number {
  const { fromAge, perYear, max } = CAR_TAX_AGE_DISCOUNT
  if (carAge < fromAge) return 0
  const discount = (carAge - (fromAge - 1)) * perYear
  return Math.min(max, discount)
}

/** 경과 년수(과세연도 − 등록연도, 신차 0) → 올해 차령 */
export function carAgeFromYears(yearsSinceReg: number): number {
  return Math.max(0, Math.floor(yearsSinceReg)) + 1
}

/** 자동차세 연납 공제 이자율 — 연 5% (지방세법 §128③ 계산식의 '대통령령으로 정하는 이자율', 시행령 §125⑥) */
export const PREPAY_INTEREST_RATE = 0.05

/** 연납 신고납부 달 — 1월(1.16~31)·3월(3.16~31, 분할납부 기간)·6월(6.16~30, 제1기분 납기)·9월(9.16~30) */
export type PrepayMonth = 1 | 3 | 6 | 9

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
const isLeapYear = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
/** 그 달 말일(연납 납부기한)의 다음 날부터 12월 31일까지의 일수 — 1월 334일·3월 275일·9월 92일(평년, 윤년이면 1월 335일) */
export function prepayDaysLeft(month: PrepayMonth, year: number): number {
  let d = 0
  for (let m = month; m < 12; m++) d += MONTH_DAYS[m] + (m === 1 && isLeapYear(year) ? 1 : 0)
  return d
}
/** 그해 일수 — 1월·3월 연납 계산식의 분모(365, 윤년 366) */
export function prepayYearDays(year: number): number {
  return isLeapYear(year) ? 366 : 365
}

/** 연납 공제율(연세액 대비) — 지방세법 §128③(2025.12.31 개정 — 2026.1.1 이후 납세의무가 성립하는 분부터)·시행령 §125③.
 *  1월·3월: 연세액 × 납부기한 다음 날~12.31 일수/365(윤년 366) × 이자율
 *  6월: 제2기분 세액(연세액의 1/2, §128①) × 이자율 · 9월: 제2기분 세액 × 10.1~12.31 일수/184 × 이자율
 *  (공제 상한 '남은 기간 세액의 10%'는 이자율 5%에서는 닿지 않는다) */
export function prepayDiscountRate(month: PrepayMonth, year: number): number {
  const r = PREPAY_INTEREST_RATE
  if (month === 6) return 0.5 * r
  if (month === 9) return 0.5 * prepayDaysLeft(9, year) / 184 * r
  return prepayDaysLeft(month, year) / prepayYearDays(year) * r
}

/** 자동차세 1월 연납 공제율 — 계산기가 쓰는 값. prepayDiscountRate(1, 해)를 소수 넷째 자리에서 반올림:
 *  평년 334/365 × 5% = 4.5753…%, 윤년 335/366 × 5% = 4.5765…% → 어느 해나 4.58% */
export const ANNUAL_PREPAY_DISCOUNT = 0.0458

/** 지방교육세 = 자동차세 × 30% */
export const EDU_TAX_RATE = 0.30

/* ─── 환경개선부담금 (경유차) ─── */
/** 부과 대상: 배출가스 유로4 이하 경유차. 유로5·6 기준 차량(대략 2012년 이후 출고)은 부과 대상이 아니다
 *  (환경부: 2012년 3월 이후 새로 부과 대상이 되는 차량 없음). 등록연도로 유로4 이하 여부를 추정한다. */
export const DIESEL_ENV_FEE_LAST_REG_YEAR = 2011
export function dieselEnvFeeApplies(fuelType: FuelType, regYear: number): boolean {
  return fuelType === 'diesel' && regYear <= DIESEL_ENV_FEE_LAST_REG_YEAR
}

/** 서울 도시철도채권 매입 비율 — 비영업용 승용 배기량별 (서울시 도시철도공채 조례): 1,600cc 미만 9% · 2,000cc 미만 12% · 2,000cc 이상 20% */
export const SEOUL_BOND_TIERS: readonly { ccUnder: number; rate: number }[] = [
  { ccUnder: 1600,     rate: 0.09 },
  { ccUnder: 2000,     rate: 0.12 },
  { ccUnder: Infinity, rate: 0.20 },
]

/** 공채 매입 비율 — 경차(1,000cc 미만)는 매입 면제. 서울 도시철도채권은 비영업용 승용 배기량별
 *  (1,600cc 미만 9% · 2,000cc 미만 12% · 2,000cc 이상 20%, 서울시 도시철도공채 조례 — SEOUL_BOND_TIERS).
 *  ※ 서울 1,000~1,600cc 한시 면제(2023.3~2025.12)의 2026년 연장 여부는 확인되지 않아 조례 기본 비율로 둔다.
 *  전기차·영업용·그 밖의 지역은 지역 대표값(약식).
 *  ※ 친환경차(전기·수소·하이브리드) 조례상 채권 매입 감면(서울 등, 한도·기한 미확인)은 미반영 — car-tax page.tsx에 안내. */
export function bondRateFor(regionId: RegionId, cc: number, carType: CarType): number {
  if (carType === 'light') return 0
  const region = REGIONS.find(r => r.id === regionId) ?? REGIONS[0]
  if (carType === 'ev' || carType === 'business') return region.bondRate
  if (cc < LIGHT_CAR_CC_UNDER) return 0
  if (regionId === 'seoul') {
    for (const t of SEOUL_BOND_TIERS) if (cc < t.ccUnder) return t.rate
    return SEOUL_BOND_TIERS[SEOUL_BOND_TIERS.length - 1].rate
  }
  return region.bondRate
}
