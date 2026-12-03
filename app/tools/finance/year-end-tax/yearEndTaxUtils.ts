/* 연말정산 — 페이지·계산기 문구 속 법정 수치(2026-12-03).
   공제율·한도·문턱은 lib/krYearEndTax 값을 그대로 보간한다(손으로 치지 않기 — 법이 바뀌면 lib만 고치면 문구도 따라온다).
   page.tsx(서버)와 YearEndTaxClient(클라이언트)가 같이 쓴다. */
import {
  CARD_RATE_CHECK,
  CARD_RATE_CREDIT,
  CARD_RATE_MARKET,
  DONATION_THRESHOLD,
  MEDICAL_INFANT_MAX_AGE,
  MEDICAL_SENIOR_AGE,
  PENSION_CREDIT_GROSS_CUT,
  PENSION_CREDIT_RATE_HIGH,
  PENSION_CREDIT_RATE_LOW,
  RENT_GROSS_CAP,
  RENT_RATE_HIGH,
  RENT_RATE_LOW,
} from '@/lib/krYearEndTax'

/** 비율 → '15%' · '16.5%' (소수 둘째 자리까지) */
export const pctText = (r: number) => `${+(r * 100).toFixed(2)}%`
/** 원 → '5,500만' (만 단위 — 법정 금액이라 반올림하지 않는다) */
export const manText = (v: number) => `${(v / 10_000).toLocaleString('ko-KR')}만`
/** 원 → '8천만' · '1천만' (1억 미만이고 천만 단위로 나눠떨어질 때), 그 밖은 manText */
export const cheonText = (v: number) =>
  v > 0 && v < 100_000_000 && v % 10_000_000 === 0 ? `${v / 10_000_000}천만` : manText(v)
/** 여러 항목의 공제율을 한꺼번에 말하는 문구 — 모두 같으면 '15%', 다르면 이름 순서대로 '15%·20%' */
export const sameRateText = (...rates: number[]) =>
  rates.every((r) => r === rates[0]) ? pctText(rates[0]) : rates.map(pctText).join('·')

/** 총급여 경계로 공제율이 갈리는 항목 — '5,500만 이하 15% / 초과 12%' */
const cutRateText = (cut: number, atOrBelow: number, above: number) =>
  `${manText(cut)} 이하 ${pctText(atOrBelow)} / 초과 ${pctText(above)}`
/** 연금계좌 세액공제율 — '5,500만 이하 15% / 초과 12%' (소득세법 §59의3①) */
export const PENSION_RATE_TEXT = cutRateText(PENSION_CREDIT_GROSS_CUT, PENSION_CREDIT_RATE_HIGH, PENSION_CREDIT_RATE_LOW)
/** 월세 세액공제율 — '5,500만 이하 17% / 초과 15%' (조세특례제한법 §95의2①, 총급여 상한 아래에서) */
export const RENT_RATE_TEXT = cutRateText(PENSION_CREDIT_GROSS_CUT, RENT_RATE_LOW, RENT_RATE_HIGH)
/** 월세 세액공제 총급여 상한 — '8천만' */
export const RENT_CAP_TEXT = cheonText(RENT_GROSS_CAP)
/** 기부금 공제율이 올라가는 금액 — '1천만' */
export const DONATION_CUT_TEXT = cheonText(DONATION_THRESHOLD)
/** 신용카드 등 결제수단별 공제율 — '신용 15%·체크/현금 30%·전통시장·대중교통 40%' */
export const CARD_RATES_SHORT =
  `신용 ${pctText(CARD_RATE_CREDIT)}·체크/현금 ${pctText(CARD_RATE_CHECK)}·전통시장·대중교통 ${pctText(CARD_RATE_MARKET)}`
/** 한도 없는 의료비 대상(소득세법 §59의4②2호) — '본인·65세 이상·6세 이하·장애인' */
export const MEDICAL_UNLIMITED_WHO = `본인·${MEDICAL_SENIOR_AGE}세 이상·${MEDICAL_INFANT_MAX_AGE}세 이하·장애인`
