/* ──────────────────────────────────────────────────────
   token-counter/tokenCounterData.ts
   GPT·Claude·Gemini 토큰 추정 + 모델 메타데이터
   ──────────────────────────────────────────────────────
   ⚠️ 추정치 — 각 모델의 토크나이저(o200k_base / Claude BPE / SentencePiece)는
      공개 정도가 다르고, 한국어/CJK 토큰 효율도 크게 차이. 본 도구는
      문자 분류 기반 휴리스틱으로 ±10~20% 정확도를 목표로 합니다.
   ────────────────────────────────────────────────────── */

export type Vendor = 'openai' | 'anthropic' | 'google'

export interface ModelInfo {
  id: string
  name: string
  vendor: Vendor
  vendorLabel: string
  badge?: string                // 예: '저가', '균형'
  contextWindow: number         // 토큰 — 각 사가 '컨텍스트 윈도우'로 적은 값
  /** 입력 토큰 상한이 컨텍스트와 따로 적혀 있으면(OpenAI) 그 값 */
  maxInput?: number
  inputPricePerM: number        // USD / 1M input tokens
  outputPricePerM: number       // USD / 1M output tokens
  /** 캐시 읽기(cached input·cache hit) 단가 — USD / 1M */
  cachedInputPricePerM: number
  /** 긴 프롬프트 할증 — 입력이 threshold 토큰을 넘으면 요청 전체에 이 단가 적용 (OpenAI 272K·Claude Haiku 5.5 100K) */
  longContext?: { threshold: number; inputPricePerM: number; outputPricePerM: number }
  /** 가이드 표의 한 줄 설명 */
  note: string
  /** 추정 토크나이저 효율 — 'baseline' 가중치에 곱해지는 계수 */
  efficiency: 'gpt' | 'claude' | 'gemini'
}

/** 가격 점검 시점 — page.tsx UpdatedMeta·표 제목과 Client 안내문이 함께 사용 */
export const PRICE_CHECKED = '2026년 12월'

/** 원화 환산용 고정 환율(1달러 = 1,380원) — 시세가 아니라 감을 잡기 위한 고정값. 화면·가이드·로컬 LLM 속도 계산기(dev/llm-speed)가 함께 쓴다 */
export const KRW_PER_USD = 1380

/**
 * 공개 표준 단가(USD/1M 토큰, 배치·캐시 할인 제외) — 각 사 대표 모델만 추린 참고표. 2026-12-09 확인.
 * ▸ OpenAI — https://developers.openai.com/api/docs/pricing (Standard 표의 Short/Long context 열)
 *     gpt-6.2-astra $8/$40 · gpt-6.2-sol $2/$10 · gpt-6-luna $0.10/$0.50, 캐시 입력 $0.40 · $0.10 · $0.01.
 *     입력 272K 초과 요청은 Long context 열 $16/$60 · $4/$15 · $0.20/$0.75 — 모델 페이지 문구 'more than 272K input
 *     tokens … input and cache rates double and output costs 1.5 times … for the full request'.
 *     컨텍스트 1,050,000 · 입력 최대 922,000 · 출력 최대 128,000 — https://developers.openai.com/api/docs/models/<id>, /models/compare
 *     GPT-6.1 Terra($1/$5, 시각 추론·컴퓨터 사용용)는 세 줄 틀(최고·기본·저가)을 지키려 뺐다.
 * ▸ Anthropic — https://platform.claude.com/docs/en/about-claude/pricing · https://platform.claude.com/docs/en/models/overview
 *     claude-opus-5-5 $4/$20 · claude-sonnet-5-5 $2/$10 · claude-haiku-5-5 $0.10/$0.50, 캐시 읽기 $0.20 · $0.10 · $0.01.
 *     'Long context pricing': 4.6 이후 모델은 1M 전체가 표준 단가, Claude Haiku 5.5만 프롬프트 100,000토큰 초과 요청에 $0.50/$2.50.
 *     컨텍스트 모두 1M, 출력 최대 128K. Claude Fable 5.2($8/$40)는 뺐다 — 문서가 '대부분의 작업은 Opus 5.5부터'라고 권한다.
 * ▸ Google — https://ai.google.dev/gemini-api/docs/pricing · /models · /choosing-a-model · /latest-model (→ aistudio.google.com/docs/…)
 *     gemini-4-carbon $4/$20(가장 강한 추론 모델, 입력·출력 합산 1,048,576) · gemini-4-hydrogen $1.50/$7.50
 *     (latest-model 문서의 'Default general-purpose', 입력·출력 합산 1,048,576 — 모델 페이지 'Context window (unified
 *     input and output token limit)') · gemini-3.5-flash-lite $0.30/$2.50(가장 빠르고 싼 범용 모델, 입력 1,048,576 +
 *     출력 65,536 따로), 캐시 $0.20 · $0.075 · $0.03(암시적 캐시만). 셋 다 긴 입력 할증 없음 — 세 회사 모두 고성능·균형·저가 세 줄.
 *     예전 줄의 2.5 Pro·2.5 Flash는 2026-12-01부터 요청이 3.8 Flash·3.5 Flash-Lite로 넘어간다(Gemini deprecations —
 *     2.5 Flash의 공식 후속이 3.5 Flash-Lite, 단가 같음). Gemini 4 Neon($3/$15)은 세 줄 틀을 지키려 뺐다.
 * 새 모델 출시·가격 변경이 잦으므로 PRICE_CHECKED와 함께 주기적으로 갱신할 것.
 */
export const MODELS: ModelInfo[] = [
  // OpenAI — 입력 272K 초과 요청은 입력 2배·출력 1.5배
  {
    id: 'gpt-6.2-astra', name: 'GPT-6.2 Astra', vendor: 'openai', vendorLabel: 'OpenAI', badge: '고성능',
    contextWindow: 1_050_000, maxInput: 922_000, inputPricePerM: 8.00, outputPricePerM: 40.00, cachedInputPricePerM: 0.40,
    longContext: { threshold: 272_000, inputPricePerM: 16.00, outputPricePerM: 60.00 },
    efficiency: 'gpt', note: '가장 뛰어난 모델 — 어려운 코딩·긴 프로젝트',
  },
  {
    id: 'gpt-6.2-sol', name: 'GPT-6.2 Sol', vendor: 'openai', vendorLabel: 'OpenAI', badge: '균형',
    contextWindow: 1_050_000, maxInput: 922_000, inputPricePerM: 2.00, outputPricePerM: 10.00, cachedInputPricePerM: 0.10,
    longContext: { threshold: 272_000, inputPricePerM: 4.00, outputPricePerM: 15.00 },
    efficiency: 'gpt', note: '일상 업무 기본형 — 코딩·에이전트',
  },
  {
    id: 'gpt-6-luna', name: 'GPT-6 Luna', vendor: 'openai', vendorLabel: 'OpenAI', badge: '저가',
    contextWindow: 1_050_000, maxInput: 922_000, inputPricePerM: 0.10, outputPricePerM: 0.50, cachedInputPricePerM: 0.01,
    longContext: { threshold: 272_000, inputPricePerM: 0.20, outputPricePerM: 0.75 },
    efficiency: 'gpt', note: '가장 효율적 — 대량 분류·요약·추출',
  },
  // Anthropic — Haiku 5.5만 프롬프트 100K 초과 요청에 할증
  {
    id: 'claude-opus-5-5', name: 'Claude Opus 5.5', vendor: 'anthropic', vendorLabel: 'Anthropic', badge: '고성능',
    contextWindow: 1_000_000, inputPricePerM: 4.00, outputPricePerM: 20.00, cachedInputPricePerM: 0.20,
    efficiency: 'claude', note: '대부분 작업의 출발점 — 긴 코딩·지식 작업',
  },
  {
    id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', vendor: 'anthropic', vendorLabel: 'Anthropic', badge: '균형',
    contextWindow: 1_000_000, inputPricePerM: 2.00, outputPricePerM: 10.00, cachedInputPricePerM: 0.10,
    efficiency: 'claude', note: '속도·지능 균형형',
  },
  {
    id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', vendor: 'anthropic', vendorLabel: 'Anthropic', badge: '저가',
    contextWindow: 1_000_000, inputPricePerM: 0.10, outputPricePerM: 0.50, cachedInputPricePerM: 0.01,
    longContext: { threshold: 100_000, inputPricePerM: 0.50, outputPricePerM: 2.50 },
    efficiency: 'claude', note: '가장 빠름 — 분류·추출·라우팅',
  },
  // Google — 긴 입력 할증 없음
  {
    id: 'gemini-4-carbon', name: 'Gemini 4 Carbon', vendor: 'google', vendorLabel: 'Google', badge: '고성능',
    contextWindow: 1_048_576, inputPricePerM: 4.00, outputPricePerM: 20.00, cachedInputPricePerM: 0.20,
    efficiency: 'gemini', note: '가장 강한 추론 — 복잡한 코딩·긴 에이전트 작업',
  },
  {
    id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen', vendor: 'google', vendorLabel: 'Google', badge: '균형',
    contextWindow: 1_048_576, inputPricePerM: 1.50, outputPricePerM: 7.50, cachedInputPricePerM: 0.075,
    efficiency: 'gemini', note: '기본 범용 — 빠른 코딩·에이전트·멀티모달',
  },
  {
    id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite', vendor: 'google', vendorLabel: 'Google', badge: '저가',
    contextWindow: 1_048_576, inputPricePerM: 0.30, outputPricePerM: 2.50, cachedInputPricePerM: 0.03,
    efficiency: 'gemini', note: '가장 빠르고 저렴 — 번역·요약·대량 추출',
  },
]

/** 입력 토큰 수에 따라 적용되는 단가 (긴 프롬프트 할증 반영) */
export function priceFor(m: ModelInfo, inputTokens: number): { input: number; output: number } {
  if (m.longContext && inputTokens > m.longContext.threshold) {
    return { input: m.longContext.inputPricePerM, output: m.longContext.outputPricePerM }
  }
  return { input: m.inputPricePerM, output: m.outputPricePerM }
}

/** 컨텍스트 한도 표기 — 1,048,576(2^20)·1,000,000은 1M, 1,050,000은 1.05M, 그 밖은 K 단위 */
export function fmtContext(n: number): string {
  if (n % 1_048_576 === 0) return `${n / 1_048_576}M`
  if (n >= 1_000_000) return `${Number((n / 1_000_000).toFixed(2))}M`
  return `${Math.round(n / 1000).toLocaleString('en-US')}K`
}

/** 컨텍스트 막대 기준(가장 큰 모델 한도) */
export const MAX_CONTEXT = Math.max(...MODELS.map((m) => m.contextWindow))

export const VENDOR_COLOR: Record<Vendor, string> = {
  openai:    '#10A37F',
  anthropic: '#D97757',
  google:    '#4285F4',
}

// ─── 문자 분류 ────────────────────────────────────────────
export type CharClass = 'hangul' | 'cjk' | 'latin' | 'digit' | 'ws' | 'punct' | 'other'

export function classifyChar(ch: string): CharClass {
  const code = ch.charCodeAt(0)
  if (code >= 0xAC00 && code <= 0xD7AF) return 'hangul'  // 한글 음절
  if (code >= 0x3130 && code <= 0x318F) return 'hangul'  // 한글 자모
  if (code >= 0x4E00 && code <= 0x9FFF) return 'cjk'     // CJK 통합 한자
  if (code >= 0x3040 && code <= 0x30FF) return 'cjk'     // 히라가나·가타카나
  if ((code >= 0x41 && code <= 0x5A) || (code >= 0x61 && code <= 0x7A)) return 'latin'
  if (code >= 0x30 && code <= 0x39) return 'digit'
  if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') return 'ws'
  if (/[.,!?;:'"`(){}\[\]<>/\\|@#$%^&*\-+=_~]/.test(ch)) return 'punct'
  return 'other'
}

/**
 * 모델별 문자당 토큰 가중치 — 실제 토크나이저 대비 ±10~20% 근사.
 *
 * Claude: 한국어·CJK에서 비교적 비효율 (1.5+ tokens/syllable).
 * GPT 계열: o200k_base 기준 추정 — GPT-4o 세대에 도입된 토크나이저로, 이전 cl100k 대비 한국어 30~40% ↓.
 * Gemini (SentencePiece): GPT와 비슷하거나 약간 더 효율적.
 */
const WEIGHTS: Record<'gpt' | 'claude' | 'gemini', Record<CharClass, number>> = {
  gpt:    { hangul: 0.95, cjk: 1.05, latin: 0.25, digit: 0.33, ws: 0.25, punct: 0.50, other: 1.00 },
  claude: { hangul: 1.55, cjk: 1.35, latin: 0.28, digit: 0.40, ws: 0.28, punct: 0.60, other: 1.20 },
  gemini: { hangul: 0.90, cjk: 1.00, latin: 0.25, digit: 0.33, ws: 0.25, punct: 0.50, other: 0.95 },
}

export interface CountResult {
  tokens: number
  chars: number
  breakdown: Record<CharClass, number>  // 문자 분포
}

export function countTokens(text: string, eff: 'gpt' | 'claude' | 'gemini'): CountResult {
  const w = WEIGHTS[eff]
  let tokens = 0
  const breakdown: Record<CharClass, number> = {
    hangul: 0, cjk: 0, latin: 0, digit: 0, ws: 0, punct: 0, other: 0,
  }
  for (const ch of text) {
    const cls = classifyChar(ch)
    breakdown[cls]++
    tokens += w[cls]
  }
  return { tokens: Math.ceil(tokens), chars: Array.from(text).length, breakdown }
}

/** 한국어 비중 (한글 + CJK) 비율 */
export function koreanRatio(breakdown: Record<CharClass, number>, chars: number): number {
  if (chars === 0) return 0
  return (breakdown.hangul + breakdown.cjk) / chars
}

/** 한국어를 영문으로 번역했을 때 토큰 절감 추정.
 *  대략 한글 1자 ≈ 영문 1.4단어 정도의 정보량 → 영문 토큰은 한글 토큰의 ~40% */
export function estimateEnglishTokens(breakdown: Record<CharClass, number>, eff: 'gpt' | 'claude' | 'gemini'): number {
  const w = WEIGHTS[eff]
  // 한글·CJK 부분을 영문화한다고 가정 — 평균 5자 단어 ~ 1.2토큰
  const koreanChars = breakdown.hangul + breakdown.cjk
  const koreanAsEnglishTokens = koreanChars * 0.6   // 영문 환산
  // 비한글 부분(이미 영문/숫자/공백·구두점)은 그대로
  const restTokens =
    breakdown.latin * w.latin +
    breakdown.digit * w.digit +
    breakdown.ws    * w.ws +
    breakdown.punct * w.punct +
    breakdown.other * w.other
  return Math.ceil(koreanAsEnglishTokens + restTokens)
}

// ─── 샘플 텍스트 ───────────────────────────────────────────
export const SAMPLES: { id: string; label: string; text: string }[] = [
  {
    id: 'kr',
    label: '한국어 글',
    text: '인공지능 챗봇이 대중화되면서 토큰 비용이 새로운 가계부 항목이 됐다. 특히 한국어는 영어보다 토큰 효율이 떨어져, 같은 의미를 표현해도 더 많은 토큰을 소비하는 경향이 있다.',
  },
  {
    id: 'en',
    label: '영문',
    text: 'AI assistants have changed how we think about productivity. The pricing of large language models is now measured per million tokens, and Korean text typically uses 50% more tokens than equivalent English.',
  },
  {
    id: 'mix',
    label: '한영 혼합',
    text: 'API 응답의 latency가 길면 streaming으로 받고, system prompt는 영문으로 짧게 유지하세요. context window가 1M token이어도 비용은 input token 수에 비례합니다.',
  },
  {
    id: 'code',
    label: '코드',
    text: `function countTokens(text, model) {
  let tokens = 0
  for (const ch of text) {
    const cls = classify(ch)
    tokens += WEIGHTS[model][cls]
  }
  return Math.ceil(tokens)
}`,
  },
]
