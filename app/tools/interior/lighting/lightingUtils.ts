/* ──────────────────────────────────────────────────────
   interior/lighting/lightingUtils.ts
   조명 계산 — 식·상수·공간표·환산 (순수 함수. 화면 LightingClient·가이드 page.tsx·tests/lighting.test.mts가 같이 쓴다)
   가이드의 예시 숫자·표는 모두 이 파일로 빌드 때 계산한다 — 계산기 결과와 늘 같게.
   ────────────────────────────────────────────────────── */

import type { QuickAnswerSpec } from '@/lib/quickAnswer'
import { KEPCO_RESIDENTIAL_LOW_KRW_PER_KWH, ELEC_SIMPLE_KRW_PER_KWH } from '@/lib/krElectricityRates'
import { decParam, pickParam, roundTo, type ShareSpec } from '@/lib/shareSpec'

/** 입력 문자열 → 숫자. 빈 값·비숫자는 fallback, 범위 밖은 [min, max]로 클램프.
 *  onChange에서 바로 클램프하면 첫 타자가 최솟값으로 치환돼(예: '1' → 50) 입력이 오염되므로 계산 단계에서만 쓴다.
 *  (지금은 전기 단가처럼 '기본값으로 계산해도 되는' 보조 칸에만 쓴다 — 주 입력은 parseField) */
export function parseClamp(s: string, min: number, max: number, fallback = min): number {
  const x = parseFloat(s)
  if (!Number.isFinite(x)) return fallback
  return Math.min(max, Math.max(min, x))
}

/** 주 입력 검사 — 빈 값·범위 밖을 조용히 바꾸지 않고 알린다(빈 평수가 1평으로, 지우다 남은 '1' lm이 50 lm으로 계산되던 문제).
 *  value가 null이면 화면은 결과 대신 안내를 보여 준다. */
export type FieldError = 'empty' | 'min' | 'max' | null
export function parseField(s: string, min: number, max: number): { value: number | null; error: FieldError } {
  const t = s.trim()
  if (t === '') return { value: null, error: 'empty' }
  const x = parseFloat(t)
  if (!Number.isFinite(x)) return { value: null, error: 'empty' }
  if (x < min) return { value: null, error: 'min' }
  if (x > max) return { value: null, error: 'max' }
  return { value: x, error: null }
}

/* 입력 범위 */
export const PYUNG_LIMIT = { min: 1, max: 300 }
export const ROOM_SIDE_M_LIMIT = { min: 0.5, max: 100 }
export const CEILING_M_LIMIT = { min: 1.5, max: 5 }
export const LUMEN_PER_LIGHT_LIMIT = { min: 50, max: 100000 }
export const INPUT_W_LIMIT = { min: 1, max: 2000 }
export const INPUT_LM_LIMIT = { min: 1, max: 100000 }
export const KWH_PRICE_LIMIT = { min: 10, max: 1000 }

/* 한전 주택용(저압) 누진 구간별 전력량요금 (원/kWh) — lib/krElectricityRates.ts 단일 소스
 * (출처·기준일·별도 부과 항목은 lib 주석 참고) */
export const KEPCO_RESIDENTIAL_TIER_KRW = [
  KEPCO_RESIDENTIAL_LOW_KRW_PER_KWH.tier1,
  KEPCO_RESIDENTIAL_LOW_KRW_PER_KWH.tier2,
  KEPCO_RESIDENTIAL_LOW_KRW_PER_KWH.tier3,
] as const

/* 기본 전기 단가 — 1단계 전력량요금에 부가 요금 일부를 얹은 단순 가정 (사용자 조정 가능) */
export const DEFAULT_KRW_PER_KWH = ELEC_SIMPLE_KRW_PER_KWH

/* ─── 필요 루멘 식 (계산기 가정값) ───
   필요 루멘 = 면적(㎡) × 공간 lux × 밝기 × 천장 보정 × 조명 방식
   조명률·보수율은 1로 둔 약식 → 결과는 '조명 광속 합계의 최솟값'이다(실제 바닥·책상 면 조도는 이보다 낮다).
   밝기·천장·방식 계수는 표준이나 문헌 값이 아니라 이 계산기의 어림 가정값이다. */
export const PYUNG_TO_M2 = 3.3058
export const CEILING_BASE_M = 2.4          // 이 높이까지는 보정 1.0
export const CEILING_STEP_PER_M = 0.25     // 2.4m를 넘는 1m마다 +25%

export const INTENSITY = {
  dim:      { label: '어둡게', factor: 0.7, note: '무드' },
  standard: { label: '표준',   factor: 1.0, note: '기본' },
  bright:   { label: '밝게',   factor: 1.3, note: '활동' },
} as const
export type IntensityId = keyof typeof INTENSITY
export const INTENSITY_IDS: readonly IntensityId[] = ['dim', 'standard', 'bright']

export const LIGHTING_TYPE = {
  direct:   { label: '직접',      name: '직접 조명',  factor: 1.0, note: '천장등·펜던트' },
  mixed:    { label: '혼합',      name: '직접+간접',  factor: 1.2, note: '직접에 간접 일부' },
  indirect: { label: '간접',      name: '간접 조명',  factor: 1.5, note: '벽 반사·코브' },
} as const
export type LightingTypeId = keyof typeof LIGHTING_TYPE
export const LIGHTING_TYPE_IDS: readonly LightingTypeId[] = ['direct', 'mixed', 'indirect']

/** 천장 높이 보정 — 2.4m 이하는 1.0, 넘는 1m마다 +25% (가정값) */
export function ceilingFactor(heightM: number): number {
  return 1 + Math.max(0, heightM - CEILING_BASE_M) * CEILING_STEP_PER_M
}

/** 필요 총 루멘 */
export function neededLumens(areaM2: number, lux: number, heightM: number, type: LightingTypeId, intensity: IntensityId = 'standard'): number {
  return areaM2 * lux * INTENSITY[intensity].factor * ceilingFactor(heightM) * LIGHTING_TYPE[type].factor
}

/** 필요 조명 개수 — 필요 루멘 ÷ 1개 루멘을 올림(면적 0이면 0개) */
export function lightCountFor(totalLumens: number, lumenPerLight: number): number {
  if (!(totalLumens > 0) || !(lumenPerLight > 0)) return 0
  return Math.max(1, Math.ceil(totalLumens / lumenPerLight))
}

/* ─── 공간 12개 — lux는 계산기 가정값 ───
   국내 조도 표준은 KS A 3011(조도 기준)이지만 아래 값은 그 원문에서 옮긴 값이 아니다(원문 표 미확인, 2026-12).
   가정에서 흔히 쓰는 밝기를 어림한 이 계산기의 가정값이며, 화면·가이드도 '계산기 가정값'으로만 적는다.
   색온도(K)도 이 계산기의 추천값이다. 제품의 '전구색·주백색·주광색' 이름이 가리키는 K는 회사마다 달라 이름은 저장하지 않는다. */
export interface SpaceType {
  id: string
  name: string
  lux: number       // 계산에 쓰는 값
  luxMin: number    // 안내 범위
  luxMax: number
  kMin: number      // 추천 색온도
  kMax: number
  use: string       // 주로 하는 일 (효능 표현 없이)
}
export const SPACE_TYPES: SpaceType[] = [
  { id: 'livingRoom',   name: '거실',        lux: 300, luxMin: 200, luxMax: 400,  kMin: 3000, kMax: 4000, use: '가족 활동·TV' },
  { id: 'bedroom',      name: '침실',        lux: 150, luxMin: 100, luxMax: 200,  kMin: 2700, kMax: 3000, use: '휴식·잠자리' },
  { id: 'studyRoom',    name: '서재',        lux: 500, luxMin: 400, luxMax: 600,  kMin: 5000, kMax: 6500, use: '독서·공부' },
  { id: 'kidsRoom',     name: '아이 공부방', lux: 600, luxMin: 500, luxMax: 700,  kMin: 5000, kMax: 6500, use: '숙제·독서' },
  { id: 'kitchen',      name: '주방',        lux: 500, luxMin: 400, luxMax: 600,  kMin: 4000, kMax: 5000, use: '조리·손질' },
  { id: 'diningRoom',   name: '다이닝',      lux: 250, luxMin: 150, luxMax: 300,  kMin: 2700, kMax: 3000, use: '식사' },
  { id: 'bathroom',     name: '욕실',        lux: 300, luxMin: 200, luxMax: 400,  kMin: 4000, kMax: 5000, use: '세면·거울 앞' },
  { id: 'hallway',      name: '복도·현관',   lux: 100, luxMin: 75,  luxMax: 150,  kMin: 3000, kMax: 4000, use: '지나다니기·신발' },
  { id: 'office',       name: '홈오피스',    lux: 500, luxMin: 400, luxMax: 750,  kMin: 5000, kMax: 6500, use: '모니터·서류 작업' },
  { id: 'workshop',     name: '작업실',      lux: 750, luxMin: 500, luxMax: 1000, kMin: 5000, kMax: 6500, use: '공작·정밀 작업' },
  { id: 'walkInCloset', name: '드레스룸',    lux: 400, luxMin: 300, luxMax: 500,  kMin: 4000, kMax: 5000, use: '옷 고르기' },
  { id: 'baby',         name: '아기방',      lux: 100, luxMin: 50,  luxMax: 150,  kMin: 2700, kMax: 3000, use: '수면·수유' },
]
export function spaceById(id: string): SpaceType {
  return SPACE_TYPES.find(s => s.id === id) ?? SPACE_TYPES[0]
}

/** 색온도 → 빛 느낌(물리적 경향만: 낮은 K = 노란빛, 높은 K = 푸른빛). 제품 이름은 회사마다 달라 쓰지 않는다 */
export function colorTempTone(kMin: number, kMax: number): string {
  if (kMax <= 3000) return '노란빛이 도는 따뜻한 흰색'
  if (kMin >= 5000) return '푸른빛이 도는 흰색'
  return '중간 흰색'
}

/** 추천 색온도가 같은 공간끼리 — 가이드 색온도 카드·FAQ가 이 묶음을 그대로 쓴다(K 오름차순) */
export function colorTempGroups(): { kMin: number; kMax: number; spaces: string[] }[] {
  const map = new Map<string, { kMin: number; kMax: number; spaces: string[] }>()
  for (const s of SPACE_TYPES) {
    const key = `${s.kMin}-${s.kMax}`
    const g = map.get(key) ?? { kMin: s.kMin, kMax: s.kMax, spaces: [] }
    g.spaces.push(s.name)
    map.set(key, g)
  }
  return [...map.values()].sort((a, b) => a.kMin - b.kMin || a.kMax - b.kMax)
}

/* ─── LED 프리셋 (1개당 루멘 — LED 평균 100 lm/W 가정) ─── */
export const LED_PRESETS = [
  { w: 6,  lm: 600,  name: '소형 LED 6W',     room: '복도·작은방' },
  { w: 9,  lm: 900,  name: 'LED 전구 9W',     room: '욕실·작은방' },
  { w: 12, lm: 1200, name: 'LED 전구 12W',    room: '침실·서재' },
  { w: 15, lm: 1500, name: 'LED 전구 15W',    room: '침실·중간방' },
  { w: 20, lm: 2000, name: 'LED 천장등 20W',  room: '큰방·거실' },
  { w: 30, lm: 3000, name: 'LED 천장등 30W',  room: '거실' },
  { w: 50, lm: 5000, name: 'LED 거실등 50W',  room: '큰 거실' },
  { w: 75, lm: 7500, name: 'LED 거실등 75W',  room: '대형 거실' },
] as const
export const DEFAULT_LUMEN_PER_LIGHT = 1500

/* ─── 광원별 평균 효율 (lm/W, 계산기 가정값) ───
   백열전구는 와트에 따라 효율이 달라 고정 효율 대신 아래 INCANDESCENT_EQUIV 표로 환산한다. */
export type BulbId = 'incandescent' | 'halogen' | 'fluorescent' | 'cfl' | 'led' | 'ledHigh'
export interface Bulb { id: BulbId; name: string; lmPerW: number; effLabel: string; lifespan: string }
export const BULB_EFFICIENCY: Bulb[] = [
  { id: 'incandescent', name: '백열전구',      lmPerW: 12,  effLabel: '11~16', lifespan: '1,000시간' },
  { id: 'halogen',      name: '할로겐',        lmPerW: 18,  effLabel: '18',    lifespan: '2,000시간' },
  { id: 'fluorescent',  name: '형광등',        lmPerW: 65,  effLabel: '65',    lifespan: '10,000시간' },
  { id: 'cfl',          name: '컴팩트 형광등', lmPerW: 60,  effLabel: '60',    lifespan: '8,000시간' },
  { id: 'led',          name: 'LED',           lmPerW: 100, effLabel: '100',   lifespan: '25,000시간' },
  { id: 'ledHigh',      name: 'LED 고효율',    lmPerW: 130, effLabel: '130',   lifespan: '40,000시간' },
]
export const LED_LM_PER_W = 100
export const FLUO_LM_PER_W = 65
export const HALOGEN_LM_PER_W = 18
export function bulbById(id: string): Bulb {
  return BULB_EFFICIENCY.find(b => b.id === id) ?? BULB_EFFICIENCY[0]
}

/* ─── 백열전구 W ↔ lm 등가표 — 미국 에너지부(DOE) 'Lumens and the Lighting Facts Label'
   (백열 40W 450 lm · 60W 800 lm · 75W 1,100 lm · 100W 1,600 lm). 표 사이는 직선 보간,
   표 밖은 가까운 끝점의 효율(40W 11.25 lm/W · 100W 16 lm/W)로 비례(어림). ─── */
export const INCANDESCENT_EQUIV = [
  { w: 40,  lm: 450 },
  { w: 60,  lm: 800 },
  { w: 75,  lm: 1100 },
  { w: 100, lm: 1600 },
] as const

function interp(x: number, pts: readonly { x: number; y: number }[]): number {
  const first = pts[0], last = pts[pts.length - 1]
  if (x <= first.x) return x * (first.y / first.x)
  if (x >= last.x) return x * (last.y / last.x)
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    if (x <= b.x) return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x)
  }
  return x * (last.y / last.x)
}
/** 백열전구 W → 같은 밝기 lm */
export function incandescentLm(w: number): number {
  return interp(w, INCANDESCENT_EQUIV.map(p => ({ x: p.w, y: p.lm })))
}
/** lm → 같은 밝기를 내는 백열전구 W */
export function incandescentW(lm: number): number {
  return interp(lm, INCANDESCENT_EQUIV.map(p => ({ x: p.lm, y: p.w })))
}

/** 광원 W → lm */
export function lumensFromWatts(bulbId: BulbId, w: number): number {
  return bulbId === 'incandescent' ? incandescentLm(w) : w * bulbById(bulbId).lmPerW
}
/** lm → 광원 W */
export function wattsForLumens(bulbId: BulbId, lm: number): number {
  return bulbId === 'incandescent' ? incandescentW(lm) : lm / bulbById(bulbId).lmPerW
}
/** 같은 밝기(lm)를 내는 광원별 W */
export function equivalentRows(lm: number): (Bulb & { w: number })[] {
  return BULB_EFFICIENCY.map(b => ({ ...b, w: wattsForLumens(b.id, lm) }))
}

/* ─── 연간 전기료 (백열 vs LED, 같은 밝기) — 하루 사용 시간·단가는 가정(단가는 화면에서 바꿀 수 있음) ─── */
export const DAILY_HOURS = 5
export function annualCost(incW: number, ledW: number, krwPerKwh: number, dailyHours = DAILY_HOURS) {
  const incCost = (incW * dailyHours * 365) / 1000 * krwPerKwh
  const ledCost = (ledW * dailyHours * 365) / 1000 * krwPerKwh
  const saving = incCost - ledCost
  return { incCost, ledCost, saving, savingPct: incCost > 0 ? (saving / incCost) * 100 : 0, max: Math.max(incCost, ledCost, 1) }
}

/** 가이드 빠른 참조표 — 백열 열은 DOE 등가표, 나머지는 계산기 평균 효율로 나눈 값 */
export function quickRefRows() {
  return INCANDESCENT_EQUIV.map(p => ({
    lm: p.lm,
    inc: p.w,
    halogen: p.lm / HALOGEN_LM_PER_W,
    fluo: p.lm / FLUO_LM_PER_W,
    led: p.lm / LED_LM_PER_W,
  }))
}

/* ─── 추천 조합 — 합계가 필요량의 1.5배를 넘는 조합은 숨긴다(1평 거실에 30W 등 과한 추천 방지) ─── */
export const RECOMMEND_MAX_RATIO = 1.5
export interface LedOption { title: string; desc: string; total: number; oversized: boolean }
export function recommendLeds(need: number): LedOption[] {
  if (!(need > 0)) return []
  const cands: LedOption[] = []
  const one = LED_PRESETS.find(p => p.lm >= need)
  if (one) cands.push({ title: `${one.name} × 1개`, desc: `메인 1개로 충당 (${one.w}W)`, total: one.lm, oversized: false })
  for (const w of [30, 20] as const) {
    const led = LED_PRESETS.find(p => p.w === w)!
    const cnt = Math.ceil(need / led.lm)
    cands.push({ title: `${led.name} × ${cnt}개`, desc: `${w === 30 ? '중형 분산' : '소형 분산, 균일'} (${led.w * cnt}W)`, total: led.lm * cnt, oversized: false })
  }
  const seen = new Set<string>()
  const uniq = cands.filter(o => (seen.has(o.title) ? false : (seen.add(o.title), true)))
  const fit = uniq.filter(o => o.total <= need * RECOMMEND_MAX_RATIO)
  if (fit.length) return fit.slice(0, 3)
  /* 필요량이 아주 작아 어떤 조합도 1.5배 안에 들지 않으면 — 목록에서 가장 작은 조명 하나만, '넉넉함'으로 표시 */
  const smallest = LED_PRESETS.find(p => p.lm >= need) ?? LED_PRESETS[0]
  return [{ title: `${smallest.name} × 1개`, desc: `목록에서 가장 작은 조명 — 필요량의 약 ${(smallest.lm / need).toFixed(1)}배`, total: smallest.lm, oversized: true }]
}

/* ─── 배치도 격자 — 개수 → 열·줄 (10개 = 4·4·2, 3줄) ─── */
export function gridLayout(cnt: number): { cols: number; rows: number; perRow: number[] } {
  if (!(cnt > 0)) return { cols: 0, rows: 0, perRow: [] }
  const cols = cnt === 1 ? 1 : cnt <= 4 ? 2 : cnt <= 9 ? 3 : 4
  const rows = Math.ceil(cnt / cols)
  const perRow = Array.from({ length: rows }, (_, r) => Math.min(cols, cnt - r * cols))
  return { cols, rows, perRow }
}

/* ─── 결과 공유(2026-12, lib/shareSpec) — 밝기 계산 탭 ───
   링크 ?s=livingRoom&py=15 (평수, 정사각형 가정) 또는 ?s=bedroom&w=3.2&l=4 (가로×세로 m),
   천장 h·밝기 i·방식 k·1개 루멘 lm은 기본값(2.4m·표준·직접·1,500 lm)이면 뺀다. 범위 밖이면 null. */
export interface LightingShareInput {
  spaceId: string
  /** 평수 — null이면 가로×세로 */
  pyung: number | null
  widthM: number
  lengthM: number
  heightM: number
  intensity: IntensityId
  type: LightingTypeId
  lumenPerLight: number
}

export function lightingShareInput(p: URLSearchParams): LightingShareInput | null {
  const sp = p.get('s')
  if (!sp || !SPACE_TYPES.some(x => x.id === sp)) return null
  const py = decParam(p, 'py', PYUNG_LIMIT.min, PYUNG_LIMIT.max)
  const w = decParam(p, 'w', ROOM_SIDE_M_LIMIT.min, ROOM_SIDE_M_LIMIT.max)
  const l = decParam(p, 'l', ROOM_SIDE_M_LIMIT.min, ROOM_SIDE_M_LIMIT.max)
  if (py === null && (w === null || l === null)) return null
  const hasH = p.has('h')
  const h = decParam(p, 'h', CEILING_M_LIMIT.min, CEILING_M_LIMIT.max)
  const hasLm = p.has('lm')
  const lm = decParam(p, 'lm', LUMEN_PER_LIGHT_LIMIT.min, LUMEN_PER_LIGHT_LIMIT.max)
  if ((hasH && h === null) || (hasLm && lm === null)) return null
  return {
    spaceId: sp,
    pyung: py,
    widthM: w ?? 0,
    lengthM: l ?? 0,
    heightM: h ?? CEILING_BASE_M,
    intensity: pickParam(p, 'i', INTENSITY_IDS) ?? 'standard',
    type: pickParam(p, 'k', LIGHTING_TYPE_IDS) ?? 'direct',
    lumenPerLight: lm ?? DEFAULT_LUMEN_PER_LIGHT,
  }
}

const num = (v: number, dec = 0) => roundTo(v, dec).toLocaleString('ko-KR')

export function lightingShare(input: LightingShareInput): ShareSpec | null {
  // 링크에 담는 자릿수(길이 소수 2자리·루멘 정수)로 먼저 맞춘다 — 카드와 받은 사람의 결과가 같게
  const i: LightingShareInput = {
    ...input,
    pyung: input.pyung !== null ? roundTo(input.pyung, 2) : null,
    widthM: roundTo(input.widthM, 2),
    lengthM: roundTo(input.lengthM, 2),
    heightM: roundTo(input.heightM, 2),
    lumenPerLight: roundTo(input.lumenPerLight, 0),
  }
  const area = i.pyung !== null ? i.pyung * PYUNG_TO_M2 : i.widthM * i.lengthM
  if (!(area > 0) || !(i.lumenPerLight > 0)) return null
  const space = spaceById(i.spaceId)
  const total = neededLumens(area, space.lux, i.heightM, i.type, i.intensity)
  const count = lightCountFor(total, i.lumenPerLight)
  const size = i.pyung !== null ? `${num(i.pyung, 1)}평` : `${num(i.widthM, 2)}×${num(i.lengthM, 2)}m`
  const lux = Math.round(space.lux * INTENSITY[i.intensity].factor)
  const opts = [
    i.intensity !== 'standard' && INTENSITY[i.intensity].label,
    i.type !== 'direct' && LIGHTING_TYPE[i.type].name,
  ].filter(Boolean).join(' · ')
  return {
    card: {
      tool: '조명 밝기 계산기',
      context: `${space.name} ${size} (${num(area, 1)}㎡) · 천장 ${num(i.heightM, 2)}m${opts ? ` · ${opts}` : ''}`,
      label: `1개 ${num(i.lumenPerLight)} lm 조명으로`,
      value: `${count.toLocaleString('ko-KR')}개`,
      lines: [
        { label: '필요한 총 밝기', value: `${num(total)} lm` },
        { label: '목표 밝기', value: `${lux.toLocaleString('ko-KR')} lux` },
        { label: '추천 색온도', value: `${space.kMin.toLocaleString('ko-KR')}~${space.kMax.toLocaleString('ko-KR')}K` },
      ],
      basis: '공간별 밝기는 계산기 가정값 · 약식 계산(조명률·보수율 미반영)',
    },
    params: {
      s: i.spaceId,
      py: i.pyung ?? undefined,
      w: i.pyung === null ? i.widthM : undefined,
      l: i.pyung === null ? i.lengthM : undefined,
      h: i.heightM !== CEILING_BASE_M ? i.heightM : undefined,
      i: i.intensity !== 'standard' ? i.intensity : undefined,
      k: i.type !== 'direct' ? i.type : undefined,
      lm: i.lumenPerLight !== DEFAULT_LUMEN_PER_LIGHT ? i.lumenPerLight : undefined,
    },
    text: `${space.name} ${size}에는 ${num(i.lumenPerLight)} lm 조명 ${count}개 (필요 밝기 ${num(total)} lm)`,
  }
}

/* ─── 한 줄 답(2026-12, lib/quickAnswer) — 해설 맨 위 상자와 홈 '요즘 많이 찾는 계산기' 한 줄이 같이 쓴다. 숫자는 계산기와 같은 함수로 ─── */
export function lightingQuickAnswer(): QuickAnswerSpec {
  const living = spaceById('livingRoom')
  const bed = spaceById('bedroom')
  const lm = (s: SpaceType, py: number) => neededLumens(py * PYUNG_TO_M2, s.lux, CEILING_BASE_M, 'direct')
  const r10 = (v: number) => Math.round(v / 10) * 10
  const living5 = lm(living, 5)
  const n = lightCountFor(living5, DEFAULT_LUMEN_PER_LIGHT)
  const v = `약 ${num(r10(living5))} lm`
  return {
    q: '방 크기에 맞는 조명 밝기는 몇 루멘?',
    a: `천장 ${CEILING_BASE_M}m·직접 조명 기준으로 ${living.name} 5평(${num(5 * PYUNG_TO_M2, 1)}㎡)은 ${v} — ${num(DEFAULT_LUMEN_PER_LIGHT)} lm 조명 ${n}개, ${bed.name} 3평은 약 ${num(r10(lm(bed, 3)))} lm이 필요해요.`,
    em: v,
    short: `${living.name} 5평 ${v} · ${num(DEFAULT_LUMEN_PER_LIGHT)} lm ${n}개`,
    note: `공간별 밝기(${living.name} ${living.lux} lux·${bed.name} ${bed.lux} lux)는 계산기 가정값 · 조명률·보수율을 넣지 않은 약식 계산`,
  }
}
