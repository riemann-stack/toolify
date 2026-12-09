/* ──────────────────────────────────────────────────────
   token-counter/mediaTokenData.ts — 이미지·PDF 입력 토큰 (각 사 공식 계산식)
   ──────────────────────────────────────────────────────
   확인 2026-12-09. 계산식·한도는 아래 문서 그대로 옮겼다(문서에 없는 값은 넣지 않음).
   ▸ Claude 이미지 — https://platform.claude.com/docs/en/build-with-claude/vision
       'Resolution and token cost': 28×28 픽셀 패치 1개 = 시각 토큰 1개, 이미지 1장 = ⌈가로/28⌉ × ⌈세로/28⌉.
       등급 표 — 고해상도 'Claude 4.7 and later models' 긴 변 2,576px · 4,784토큰,
                 표준 'All other models' 1,568px · 1,568토큰. 한도를 넘으면 비율을 지키며 줄인다.
       'Request limits': 한 요청 600장(컨텍스트 200K 모델은 100장), 장당 최대 8000×8000px,
                 한 요청에 20장을 넘기면 더 엄격한 장당 크기 한도 — 문서 권장 '각 변 3,000px 이하'.
   ▸ Claude 줄이는 규칙 — https://platform.claude.com/docs/en/build-with-claude/vision-coordinates
       'How Claude resizes and pads images'의 참조 구현 resized_size()를 그대로 옮겼다
       (긴 변을 이진 탐색, 짧은 변은 파이썬 round — 0.5는 짝수 쪽). 문서 예: A4 130DPI 1075×1520 → 표준 924×1307.
   ▸ Claude PDF — https://platform.claude.com/docs/en/build-with-claude/pdf-support
       'Estimate your costs': 쪽마다 텍스트 1,500~3,000토큰(보통, 글 밀도에 따라) + 쪽 이미지 최대 1,568토큰
       (모든 모델에서 표준 등급 한도로 맞춤). 'no additional PDF fees' — 입력 단가 그대로.
       한 요청 최대 600쪽(요청의 컨텍스트가 1M 미만이면 100쪽).
   ▸ Gemini 이미지 — https://ai.google.dev/gemini-api/docs/image-understanding (→ aistudio.google.com/docs/image-understanding)
       'Token calculation': 두 변 모두 384px 이하면 258토큰, 더 크면 768×768 타일마다 258토큰.
       타일 수 대략식(문서 표현 'rough formula'): 자르는 단위 = floor(min(가로, 세로) / 1.5),
       각 변 ÷ 단위를 올림해 곱한다 — 문서 예 960×540 → 단위 360 → 3 × 2 = 6타일.
       'File limit': 한 요청 이미지 3,600개.
       ※ 문서는 이 식에 모델 세대를 적지 않았다. media_resolution 문서가 Gemini 4·3의 값(이미지 기본 1,120)을
         따로 적어 두었으므로, 그 밖의 모델인 Gemini 2.5(이 도구 가격표)에 이 식을 쓴다.
   ▸ Gemini PDF — https://ai.google.dev/gemini-api/docs/document-processing
       'Tokens and billing': Gemini 2.5는 쪽당 258토큰 고정, 내장 텍스트는 추가 토큰 없이 함께 추출(기본 처리).
       'Limits and scaling': 파일당 50MB, PDF 1,000쪽.
   ▸ Gemini 4·3 media_resolution — https://ai.google.dev/gemini-api/docs/media-resolution
       이미지 low 280 · medium 560 · high 1,120 · ultra_high 2,240(기본 1,120),
       PDF low 280 · medium 560 · high 1,120(+ 내장 텍스트, 기본 560) — 표 이름 'approximate token counts'.
       가격표(tokenCounterData MODELS)에 없는 모델이라 계산기에는 넣지 않고 가이드 표에만 쓴다.
   ▸ OpenAI — 공식 문서(platform.openai.com/docs/guides/images-vision → developers.openai.com)에
       이 작업 환경에서 접속하지 못해(2026-12-09, 403) 넣지 않았다. 확인되면 MEDIA_MODELS에 더한다.
   단가는 tokenCounterData의 MODELS(PRICE_CHECKED 점검) 그대로 — 이미지·PDF도 입력 토큰 단가로 청구된다.
   ────────────────────────────────────────────────────── */
import { MODELS, priceFor, KRW_PER_USD, type ModelInfo } from './tokenCounterData'

/** 계산식·한도를 확인한 때 — 화면 안내·가이드 문구가 함께 쓴다 */
export const MEDIA_RULES_CHECKED = '2026년 12월'

// ─── Claude ──────────────────────────────────────────────
/** 패치 한 변(px) — 패치 1개 = 시각 토큰 1개 */
export const CLAUDE_PATCH_PX = 28

export type ClaudeTierId = 'high' | 'standard'
export interface ClaudeTier { id: ClaudeTierId; label: string; maxEdge: number; maxTokens: number }
/** vision 문서 'Resolution and token cost' 등급 표 */
export const CLAUDE_TIERS: Record<ClaudeTierId, ClaudeTier> = {
  high:     { id: 'high',     label: '고해상도', maxEdge: 2576, maxTokens: 4784 },
  standard: { id: 'standard', label: '표준',     maxEdge: 1568, maxTokens: 1568 },
}
/** 장당 최대 크기(px) — 넘으면 API가 받지 않는다 */
export const CLAUDE_MAX_DIM = 8000
/** 한 요청에 이 장수를 넘기면 더 엄격한 장당 크기 한도가 걸린다 */
export const CLAUDE_MANY_IMAGES = 20
/** 그때 문서가 권하는 각 변 상한(px) — 정확한 한도는 오류 메시지가 알려 준다 */
export const CLAUDE_MANY_IMAGES_SAFE_PX = 3000
/** PDF 쪽당 텍스트 토큰 — 문서의 '보통' 범위 */
export const CLAUDE_PDF_TEXT_PER_PAGE = { min: 1500, max: 3000 } as const
/** PDF 쪽 이미지 토큰 상한 — 표준 등급 한도 */
export const CLAUDE_PDF_IMAGE_PER_PAGE_MAX = CLAUDE_TIERS.standard.maxTokens
/** 넉넉히 잡은 쪽당 토큰(텍스트 보통 범위 위쪽 끝 + 쪽 이미지 상한) */
export const CLAUDE_PDF_PER_PAGE_HIGH = CLAUDE_PDF_TEXT_PER_PAGE.max + CLAUDE_PDF_IMAGE_PER_PAGE_MAX

/** 이미지 1장의 시각 토큰 = ⌈w/28⌉ × ⌈h/28⌉ */
export function claudeImageTokens(w: number, h: number): number {
  return Math.ceil(w / CLAUDE_PATCH_PX) * Math.ceil(h / CLAUDE_PATCH_PX)
}

/** 파이썬 3 round() — 0.5는 짝수 쪽으로(은행가 반올림). 양수만 쓴다 */
export function pyRound(x: number): number {
  const f = Math.floor(x)
  const d = x - f
  if (d > 0.5) return f + 1
  if (d < 0.5) return f
  return f % 2 === 0 ? f : f + 1
}

/** 참조 구현 resized_size() — 줄인 뒤 크기 [가로, 세로]. 한도 안이면 그대로 */
export function claudeResize(width: number, height: number, tier: ClaudeTier): [number, number] {
  const fits = (w: number, h: number) =>
    Math.ceil(w / CLAUDE_PATCH_PX) * CLAUDE_PATCH_PX <= tier.maxEdge &&
    Math.ceil(h / CLAUDE_PATCH_PX) * CLAUDE_PATCH_PX <= tier.maxEdge &&
    claudeImageTokens(w, h) <= tier.maxTokens
  if (fits(width, height)) return [width, height]
  if (height > width) {
    const [rh, rw] = claudeResize(height, width, tier)
    return [rw, rh]
  }
  // 긴 변(가로)을 이진 탐색 — lo는 늘 들어가고 hi는 늘 넘친다
  const aspect = width / height
  let lo = 1
  let hi = width
  while (lo + 1 < hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (fits(mid, Math.max(pyRound(mid / aspect), 1))) lo = mid
    else hi = mid
  }
  return [lo, Math.max(pyRound(lo / aspect), 1)]
}

export interface ClaudeImageResult {
  tier: ClaudeTier
  /** 줄인 뒤 크기 — 줄이지 않았으면 입력 그대로 */
  size: [number, number]
  resized: boolean
  /** 패치 수 [가로, 세로] */
  patches: [number, number]
  tokens: number
}

export function claudeImage(w: number, h: number, tierId: ClaudeTierId): ClaudeImageResult {
  const tier = CLAUDE_TIERS[tierId]
  const size = claudeResize(w, h, tier)
  const patches: [number, number] = [Math.ceil(size[0] / CLAUDE_PATCH_PX), Math.ceil(size[1] / CLAUDE_PATCH_PX)]
  return { tier, size, resized: size[0] !== w || size[1] !== h, patches, tokens: patches[0] * patches[1] }
}

// ─── Gemini 2.5 ──────────────────────────────────────────
/** 타일 1개(또는 작은 이미지 1장) 토큰 */
export const GEMINI_TILE_TOKENS = 258
/** 두 변 모두 이 값 이하면 타일 1개로 센다 */
export const GEMINI_SMALL_MAX_PX = 384
/** 타일 한 변(px) — 문서 설명용 */
export const GEMINI_TILE_PX = 768
/** PDF 쪽당 토큰(Gemini 2.5) */
export const GEMINI25_PDF_PER_PAGE = 258
/** 한 요청 이미지 수 상한 */
export const GEMINI_MAX_IMAGES = 3600
/** PDF 한 파일 쪽수 상한 · 파일 크기 상한(MB) */
export const GEMINI_MAX_PDF_PAGES = 1000
export const GEMINI_MAX_FILE_MB = 50

export interface GeminiImageResult {
  small: boolean
  /** 자르는 단위(px) — 작은 이미지면 0 */
  unit: number
  tiles: [number, number]
  tokens: number
}

/** 문서의 타일 대략식 */
export function geminiImage(w: number, h: number): GeminiImageResult {
  if (w <= GEMINI_SMALL_MAX_PX && h <= GEMINI_SMALL_MAX_PX) {
    return { small: true, unit: 0, tiles: [1, 1], tokens: GEMINI_TILE_TOKENS }
  }
  // 아주 가는 이미지(짧은 변 1px)에서 0으로 나누지 않게 단위는 1px 이상
  const unit = Math.max(1, Math.floor(Math.min(w, h) / 1.5))
  const tiles: [number, number] = [Math.ceil(w / unit), Math.ceil(h / unit)]
  return { small: false, unit, tiles, tokens: tiles[0] * tiles[1] * GEMINI_TILE_TOKENS }
}

/** Gemini 4·3 media_resolution 대략값 — 가이드 표 전용(가격표에 없는 모델) */
export const GEMINI3_MEDIA_RES: { level: string; image: number | null; pdf: number | null; isDefault?: 'image' | 'pdf' }[] = [
  { level: 'low',        image: 280,  pdf: 280 },
  { level: 'medium',     image: 560,  pdf: 560 },
  { level: 'high',       image: 1120, pdf: 1120 },
  { level: 'ultra_high', image: 2240, pdf: null },
]
/** 아무것도 정하지 않았을 때(unspecified) 기본값 */
export const GEMINI3_DEFAULT = { image: 1120, pdf: 560 } as const

// ─── 모델 ────────────────────────────────────────────────
export type MediaRule = 'claude-high' | 'claude-standard' | 'gemini-25'

export interface MediaModel {
  id: string
  info: ModelInfo
  rule: MediaRule
  /** 한 요청 이미지 수 상한 */
  maxImages: number
  /** 한 요청(Claude)·한 파일(Gemini) PDF 쪽수 상한 */
  maxPdfPages: number
}

const RULES: { id: string; rule: MediaRule; maxImages: number; maxPdfPages: number }[] = [
  // Opus 5·Sonnet 5 = 'Claude 4.7 and later'(고해상도), 컨텍스트 1M → 이미지 600장·PDF 600쪽
  { id: 'claude-opus-5',    rule: 'claude-high',     maxImages: 600, maxPdfPages: 600 },
  { id: 'claude-sonnet-5',  rule: 'claude-high',     maxImages: 600, maxPdfPages: 600 },
  // Haiku 4.5 = 표준 등급(문서의 비용 예시도 'Claude Haiku 4.5 … (standard tier)'), 컨텍스트 200K → 100장·100쪽
  { id: 'claude-haiku-4-5', rule: 'claude-standard', maxImages: 100, maxPdfPages: 100 },
  { id: 'gemini-2.5-pro',   rule: 'gemini-25',       maxImages: GEMINI_MAX_IMAGES, maxPdfPages: GEMINI_MAX_PDF_PAGES },
  { id: 'gemini-2.5-flash', rule: 'gemini-25',       maxImages: GEMINI_MAX_IMAGES, maxPdfPages: GEMINI_MAX_PDF_PAGES },
]

export const MEDIA_MODELS: MediaModel[] = RULES.map((r) => {
  const info = MODELS.find((m) => m.id === r.id)
  if (!info) throw new Error(`mediaTokenData: 가격표에 없는 모델 ${r.id}`)
  return { ...r, info }
})

export const DEFAULT_MEDIA_MODEL_ID = 'claude-sonnet-5'

export function findMediaModel(id: string): MediaModel {
  return MEDIA_MODELS.find((m) => m.id === id) ?? MEDIA_MODELS.find((m) => m.id === DEFAULT_MEDIA_MODEL_ID)!
}

// ─── 입력 ────────────────────────────────────────────────
export type MediaKind = 'image' | 'pdf'

export interface MediaInput {
  kind: MediaKind
  /** 이미지 가로·세로(px) */
  w: number
  h: number
  /** 한 요청에 담는 이미지 수 */
  images: number
  /** PDF 쪽수(한 요청에 PDF 하나) */
  pages: number
  /** 같은 요청을 보내는 횟수 */
  calls: number
}

/** 입력 상한 — 이보다 큰 값은 잘라 쓴다 */
export const PX_MAX = 20000
export const IMAGES_MAX = 100000
export const PAGES_MAX = 100000
export const CALLS_MAX = 10_000_000

/** 이미지 크기 예시 — 모두 vision 문서의 예시 크기 */
export const SIZE_PRESETS: { id: string; label: string; w: number; h: number; note: string }[] = [
  { id: '1mp',  label: '1MP',     w: 1000, h: 1000, note: '1000×1000' },
  { id: 'fhd',  label: 'FHD',     w: 1920, h: 1080, note: '1920×1080 화면' },
  { id: '4k',   label: '4K',      w: 3840, h: 2160, note: '3840×2160' },
  { id: 'a4',   label: 'A4 스캔', w: 1075, h: 1520, note: '130DPI 1075×1520' },
]
export const PAGE_PRESETS = [10, 50, 100, 300]
export const IMAGE_COUNT_PRESETS = [1, 10, 100]
export const CALL_PRESETS = [1, 100, 1000, 10000]

export const MEDIA_DEFAULT: MediaInput = { kind: 'image', w: 1920, h: 1080, images: 1, pages: 10, calls: 1 }

// ─── 계산 ────────────────────────────────────────────────
export type MediaWarning =
  | { code: 'too-large'; max: number }                       // Claude 장당 8000px 초과 — 거절
  | { code: 'many-images'; count: number; safePx: number }   // Claude 20장 초과 + 3,000px 넘는 변
  | { code: 'too-many-items'; max: number; unit: '장' | '쪽' } // 한 요청 장수·쪽수 초과
  | { code: 'context'; limit: number }                       // 한 요청 토큰이 컨텍스트 한도 초과

export interface MediaEstimate {
  model: MediaModel
  kind: MediaKind
  /** 장(쪽)당 토큰 — Claude PDF는 넉넉히 잡은 값 */
  perItem: number
  /** Claude PDF처럼 범위가 있는 경우 텍스트 토큰 범위(쪽당) */
  pdfTextRange: { min: number; max: number } | null
  /** 이미지 계산 세부 */
  claude: ClaudeImageResult | null
  gemini: GeminiImageResult | null
  /** 한 요청 입력 토큰(이미지·PDF만) */
  perRequest: number
  /** 전체 = 한 요청 × 횟수 */
  total: number
  /** 적용 단가(USD/1M, 한 요청 토큰으로 긴 입력 할증 판단) */
  inputPricePerM: number
  /** 입력 비용(USD) — 전체 */
  costUsd: number
  /** Claude PDF처럼 값이 넉넉히 잡은 위쪽 끝인지 */
  upper: boolean
  /** 문서의 대략식인지(Gemini 타일) */
  approx: boolean
  warnings: MediaWarning[]
}

const clampInt = (n: number, min: number, max: number) =>
  Number.isFinite(n) ? Math.min(max, Math.max(min, Math.floor(n))) : min

export function estimateMedia(input: MediaInput, model: MediaModel): MediaEstimate {
  const w = clampInt(input.w, 1, PX_MAX)
  const h = clampInt(input.h, 1, PX_MAX)
  const images = clampInt(input.images, 1, IMAGES_MAX)
  const pages = clampInt(input.pages, 1, PAGES_MAX)
  const calls = clampInt(input.calls, 1, CALLS_MAX)
  const isClaude = model.rule !== 'gemini-25'
  const warnings: MediaWarning[] = []

  let perItem: number
  let claude: ClaudeImageResult | null = null
  let gemini: GeminiImageResult | null = null
  let pdfTextRange: MediaEstimate['pdfTextRange'] = null
  let count: number

  if (input.kind === 'image') {
    count = images
    if (isClaude) {
      claude = claudeImage(w, h, model.rule === 'claude-high' ? 'high' : 'standard')
      perItem = claude.tokens
      if (w > CLAUDE_MAX_DIM || h > CLAUDE_MAX_DIM) warnings.push({ code: 'too-large', max: CLAUDE_MAX_DIM })
      else if (images > CLAUDE_MANY_IMAGES && Math.max(w, h) > CLAUDE_MANY_IMAGES_SAFE_PX) {
        warnings.push({ code: 'many-images', count: CLAUDE_MANY_IMAGES, safePx: CLAUDE_MANY_IMAGES_SAFE_PX })
      }
    } else {
      gemini = geminiImage(w, h)
      perItem = gemini.tokens
    }
    if (images > model.maxImages) warnings.push({ code: 'too-many-items', max: model.maxImages, unit: '장' })
  } else {
    count = pages
    if (isClaude) {
      perItem = CLAUDE_PDF_PER_PAGE_HIGH
      pdfTextRange = { ...CLAUDE_PDF_TEXT_PER_PAGE }
    } else {
      perItem = GEMINI25_PDF_PER_PAGE
    }
    if (pages > model.maxPdfPages) warnings.push({ code: 'too-many-items', max: model.maxPdfPages, unit: '쪽' })
  }

  const perRequest = perItem * count
  if (perRequest > model.info.contextWindow) warnings.push({ code: 'context', limit: model.info.contextWindow })
  const total = perRequest * calls
  const inputPricePerM = priceFor(model.info, perRequest).input
  const costUsd = (total / 1_000_000) * inputPricePerM

  return {
    model, kind: input.kind, perItem, pdfTextRange, claude, gemini, perRequest, total,
    inputPricePerM, costUsd,
    upper: input.kind === 'pdf' && isClaude,
    approx: input.kind === 'image' && !isClaude,
    warnings,
  }
}

// ─── 표기 ────────────────────────────────────────────────
export const fmtTok = (n: number) => Math.round(n).toLocaleString('en-US')
export function fmtUsd(n: number): string {
  if (n === 0) return '$0'
  if (n < 0.01) return `$${n.toFixed(5)}`
  if (n < 1) return `$${n.toFixed(4)}`
  if (n < 100) return `$${n.toFixed(2)}`
  return `$${Math.round(n).toLocaleString('en-US')}`
}
export function fmtKrw(usd: number): string {
  const krw = usd * KRW_PER_USD
  if (krw < 100) return `₩${krw.toFixed(1)}`
  return `₩${Math.round(krw).toLocaleString('ko-KR')}`
}
export const fmtPx = (w: number, h: number) => `${w}×${h}`
