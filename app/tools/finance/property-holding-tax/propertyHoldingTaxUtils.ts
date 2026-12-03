/* 주택 보유세 — 페이지·계산기 문구 속 법정 수치(2026-12-03).
   세율·공제·구간은 lib/krPropertyTax 값을 그대로 보간한다(손으로 치지 않기 — 법이 바뀌면 lib만 고치면 문구도 따라온다).
   page.tsx(서버)와 PropertyHoldingTaxClient(클라이언트)가 같이 쓴다. */
import {
  COMP_CREDIT_CAP,
  COMP_DEDUCT_GENERAL,
  COMP_DEDUCT_ONEHOUSE,
  COMP_ELDER_STEPS,
  COMP_GENERAL_BANDS,
  COMP_HEAVY_BANDS,
  COMP_LONGHOLD_STEPS,
  PROP_BURDEN_CAP_STEPS,
  PROP_FMV_ONEHOUSE_STEPS,
} from '@/lib/krPropertyTax'

const EOK = 100_000_000

/** 비율 → '45%' · '0.14%' (소수 둘째 자리까지) */
export const pctText = (r: number) => `${+(r * 100).toFixed(2)}%`
/** 세율표 표기 → '0.5%' · '2.0%' (소수 첫째 자리 고정) */
export const rateText = (r: number) => `${(r * 100).toFixed(1)}%`
/** 원 → '12억' · '3.6억' */
export const eokText = (v: number) => `${+(v / EOK).toFixed(2)}억`
/** 원 → '50.4만원' · '126만원' */
export const manText = (v: number) => `${+(v / 10_000).toFixed(1)}만원`

/** 구간 상한(이하) 목록 → ['3억 이하', '3~6억', '6억 초과'] */
export function bandLabels(upTos: readonly number[]): string[] {
  return upTos.map((u, i) =>
    i === 0 ? `${eokText(u)} 이하` : u === Infinity ? `${eokText(upTos[i - 1])} 초과` : `${+(upTos[i - 1] / EOK).toFixed(2)}~${eokText(u)}`,
  )
}

/* ── 재산세 ── */

/** 1세대 1주택 공정시장가액비율 — '3억 이하 43%, 3~6억 44%, 6억 초과 45%' */
export const FMV_ONEHOUSE_TEXT = bandLabels(PROP_FMV_ONEHOUSE_STEPS.map(s => s.upTo))
  .map((label, i) => `${label} ${pctText(PROP_FMV_ONEHOUSE_STEPS[i].ratio)}`)
  .join(', ')
/** 1세대 1주택 공정시장가액비율 범위 — '43~45%' */
export const FMV_ONEHOUSE_RANGE = `${+(PROP_FMV_ONEHOUSE_STEPS[0].ratio * 100).toFixed(2)}~${pctText(PROP_FMV_ONEHOUSE_STEPS[PROP_FMV_ONEHOUSE_STEPS.length - 1].ratio)}`
/** 재산세 세부담 상한 — '공시 3억 이하 105% · 3~6억 110% · 6억 초과 130%' */
export const BURDEN_CAP_TEXT = `공시 ${bandLabels(PROP_BURDEN_CAP_STEPS.map(s => s.upTo))
  .map((label, i) => `${label} ${pctText(PROP_BURDEN_CAP_STEPS[i].cap)}`)
  .join(' · ')}`

/* ── 종합부동산세 ── */

/** 기본공제 — '12억' · '9억' */
export const DEDUCT_ONE = eokText(COMP_DEDUCT_ONEHOUSE)
export const DEDUCT_GENERAL = eokText(COMP_DEDUCT_GENERAL)

/** 3주택 이상 중과가 시작되는 과세표준 — 일반세율과 세율이 처음 갈리는 구간의 하한(12억) */
const HEAVY_IDX = COMP_HEAVY_BANDS.findIndex((b, i) => b.rate !== COMP_GENERAL_BANDS[i]?.rate)
export const HEAVY_FROM = COMP_HEAVY_BANDS[HEAVY_IDX - 1].upTo
const rateRange = (bands: readonly { rate: number }[]) => `${(bands[0].rate * 100).toFixed(1)}~${rateText(bands[bands.length - 1].rate)}`
/** 중과가 붙기 전까지의 일반세율 — '0.5~1.0%' */
export const RATE_BELOW_HEAVY = rateRange(COMP_GENERAL_BANDS.slice(0, HEAVY_IDX))
/** 일반세율 전체 — '0.5~2.7%' */
export const RATE_GENERAL_RANGE = rateRange(COMP_GENERAL_BANDS)
/** 중과 구간의 일반세율 — '1.3%/1.5%/2.0%/2.7%' */
export const RATE_GENERAL_ABOVE = COMP_GENERAL_BANDS.slice(HEAVY_IDX).map(b => rateText(b.rate)).join('/')
/** 중과 구간의 중과세율 — '2.0% → 3.0% → 4.0% → 5.0%' */
export const RATE_HEAVY_ABOVE = COMP_HEAVY_BANDS.slice(HEAVY_IDX).map(b => rateText(b.rate)).join(' → ')
/** 중과세율 최고 — '5.0%' */
export const RATE_HEAVY_TOP = rateText(COMP_HEAVY_BANDS[COMP_HEAVY_BANDS.length - 1].rate)

/** 고령자 세액공제 — '60세 20% · 65세 30% · 70세 40%' */
export const ELDER_TEXT = COMP_ELDER_STEPS.map(s => `${s.from}세 ${pctText(s.rate)}`).join(' · ')
/** 장기보유 세액공제 — '5년 20% · 10년 40% · 15년 50%' */
export const LONGHOLD_TEXT = COMP_LONGHOLD_STEPS.map(s => `${s.from}년 ${pctText(s.rate)}`).join(' · ')
/** 가장 높은 구간(만 70세 · 15년) — 한도 예시에 쓴다 */
export const ELDER_TOP = COMP_ELDER_STEPS[COMP_ELDER_STEPS.length - 1]
export const LONGHOLD_TOP = COMP_LONGHOLD_STEPS[COMP_LONGHOLD_STEPS.length - 1]
/** 세액공제 합산 한도 — '80%' */
export const CREDIT_CAP_TEXT = pctText(COMP_CREDIT_CAP)
