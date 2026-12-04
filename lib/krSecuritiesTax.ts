/* ──────────────────────────────────────────────────────
   lib/krSecuritiesTax.ts
   주식 매매에 붙는 세금 — 증권거래세·농어촌특별세(매도 시)·해외주식 양도소득세 — 단일 소스
   기준 점검: 2026-12-04 (조문 원문 대조)
   사용처: finance/stock (매도 비용·본전 계산, 페이지·계산기 문구)

   ─ 증권거래세 탄력세율: 증권거래세법 §8②·같은 법 시행령 §5(2025.12.31 개정 대통령령 제36001호, 2026.1.1 시행 —
       부칙 §2: 시행 이후 주권을 양도하는 경우부터)
       1호 유가증권시장(코스피) 1만분의 5 · 2호 코넥스시장 1만분의 10 · 3호 코스닥시장·금융투자협회 장외(K-OTC) 1만분의 20
   ─ 농어촌특별세: 유가증권시장에서 거래된 증권의 양도가액 × 1만분의 15(농어촌특별세법 §5①5호, 시행령 §5① — 유가증권시장만).
       코스닥·코넥스에는 붙지 않는다
   ─ 해외주식 양도소득세: 소득세법 §94①3호다목 자산 → §104①12호 — 중소기업 주식 10%, 그 밖 20%.
       개인지방소득세 1천분의 20(지방세법 §103의3②12호나목) → 합계 22%. 양도소득 기본공제 연 250만원
       (소득세법 §103①2호 — 국내·해외 주식등 양도소득을 합쳐 한 번)
   ※ 2023~2025년의 단계별 증권거래세율은 지금 조문(최종본)에 남아 있지 않아 원문 대조를 못 했다 — 표에 넣지 않는다.
   ────────────────────────────────────────────────────── */

/** 증권거래세·농어촌특별세율(양도가액 대비 소수) — from 날짜(이상, 'YYYY-MM-DD')부터 다음 칸 전까지 양도하는 주권 */
export interface SecuritiesTxTaxPeriod {
  from: string
  /** 유가증권시장(코스피) 증권거래세 — 시행령 §5 1호 */
  kospi: number
  /** 유가증권시장 농어촌특별세 — 농어촌특별세법 §5①5호 */
  kospiRuralTax: number
  /** 코스닥시장 증권거래세 — 시행령 §5 3호가목 */
  kosdaq: number
  /** 코넥스시장 증권거래세 — 시행령 §5 2호 */
  konex: number
}

export const SECURITIES_TX_TAX_SCHEDULE: readonly SecuritiesTxTaxPeriod[] = [
  { from: '2026-01-01', kospi: 0.0005, kospiRuralTax: 0.0015, kosdaq: 0.002, konex: 0.001 },
]

/** 계산기가 쓰는 세율의 조회일 — 화면이 여는 날에 따라 바뀌지 않게(SSG·하이드레이션) 날짜를 고정한다.
 *  표에 새 기간을 더하면, 그 시행일이 지난 뒤 이 날짜를 올린다 */
export const SECURITIES_TAX_REVIEWED = '2026-12-04'

/** 날짜('YYYY-MM-DD')에 양도하는 주권의 세율 칸 — 표의 첫 날짜보다 앞이면 오류(원문 대조를 못 한 기간) */
export function securitiesTxTaxAt(date: string): SecuritiesTxTaxPeriod {
  let hit: SecuritiesTxTaxPeriod | undefined
  for (const p of SECURITIES_TX_TAX_SCHEDULE) if (p.from <= date) hit = p
  if (!hit) throw new Error(`증권거래세: ${date}의 세율은 표에 없다(${SECURITIES_TX_TAX_SCHEDULE[0].from}부터)`)
  return hit
}

export type KrMarket = 'kospi' | 'kosdaq' | 'konex'

/** 매도할 때 떼는 세금 합계(소수) — 코스피는 증권거래세 + 농어촌특별세, 코스닥·코넥스는 증권거래세만. 0.0005 + 0.0015 → 0.002 */
export function krSellTaxRate(market: KrMarket, date: string = SECURITIES_TAX_REVIEWED): number {
  const p = securitiesTxTaxAt(date)
  const r = market === 'kospi' ? p.kospi + p.kospiRuralTax : market === 'kosdaq' ? p.kosdaq : p.konex
  return Math.round(r * 1e8) / 1e8
}

/** 해외주식 양도소득세율(중소기업 외 주식) — 소득세법 §104①12호나목 */
export const FOREIGN_STOCK_CGT_RATE = 0.2
/** 해외주식 양도소득 개인지방소득세율 — 지방세법 §103의3②12호나목(1천분의 20) */
export const FOREIGN_STOCK_CGT_LOCAL_RATE = 0.02
/** 해외주식 양도세 합계(지방소득세 포함) — 0.22 */
export const FOREIGN_STOCK_CGT_TOTAL_RATE = Math.round((FOREIGN_STOCK_CGT_RATE + FOREIGN_STOCK_CGT_LOCAL_RATE) * 1e5) / 1e5
/** 주식등 양도소득 기본공제(연, 원) — 소득세법 §103①2호 */
export const STOCK_CGT_BASIC_DEDUCTION = 2_500_000
