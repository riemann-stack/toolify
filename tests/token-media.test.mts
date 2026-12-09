/* AI 토큰 카운터 '이미지·PDF' 탭 — app/tools/dev/token-counter/mediaTokenData.ts 검산 (node:test)
   실행: npx tsx --test tests/token-media.test.mts
   기대값은 모두 문서에 적힌 값(2026-12-09 확인):
   · Claude Vision 'Resolution and token cost' 예시 표 — 표준(1,568px·1,568토큰)·고해상도(2,576px·4,784토큰)
   · Claude Vision coordinates 참조 구현 resized_size() — A4 130DPI 1075×1520 → 표준 924×1307, 고해상도는 그대로(2,145토큰)
   · Claude PDF support — 쪽당 텍스트 1,500~3,000 + 쪽 이미지 최대 1,568, 한 요청 600쪽(1M 미만 컨텍스트 100쪽)
   · Gemini Image understanding — 384px 이하 258, 960×540 → 단위 360 → 6타일
   · Gemini Document processing — 2.5는 쪽당 258, PDF 1,000쪽 */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  CLAUDE_TIERS, CLAUDE_PDF_PER_PAGE_HIGH, CLAUDE_PDF_TEXT_PER_PAGE, CLAUDE_PDF_IMAGE_PER_PAGE_MAX, CLAUDE_MAX_DIM,
  GEMINI_TILE_TOKENS, GEMINI25_PDF_PER_PAGE, GEMINI_MAX_PDF_PAGES, GEMINI_MAX_IMAGES, GEMINI3_MEDIA_RES, GEMINI3_DEFAULT,
  MEDIA_MODELS, MEDIA_DEFAULT, DEFAULT_MEDIA_MODEL_ID, SIZE_PRESETS,
  claudeImageTokens, claudeResize, claudeImage, pyRound, geminiImage, estimateMedia, findMediaModel,
  fmtUsd, fmtKrw, fmtPx,
} from '../app/tools/dev/token-counter/mediaTokenData'
import { MODELS, KRW_PER_USD, priceFor } from '../app/tools/dev/token-counter/tokenCounterData'

const m = (id: string) => findMediaModel(id)

describe('Claude 이미지 — 문서 예시 표', () => {
  // [가로, 세로, 표준 줄인 크기 | null(그대로), 표준 토큰, 고해상도 줄인 크기 | null, 고해상도 토큰]
  const ROWS: [number, number, [number, number] | null, number, [number, number] | null, number][] = [
    [200, 200, null, 64, null, 64],
    [1000, 1000, null, 1296, null, 1296],
    [1092, 1092, null, 1521, null, 1521],
    [1920, 1080, [1456, 819], 1560, null, 2691],
    // 문서 표는 1269×952로 적었지만 같은 문서 묶음의 참조 구현(resized_size)은 1270×952 — 토큰(1,564)은 같다
    [2000, 1500, [1270, 952], 1564, null, 3888],
    [3840, 2160, [1456, 819], 1560, [2576, 1449], 4784],
  ]
  for (const [w, h, stdSize, stdTok, hiSize, hiTok] of ROWS) {
    test(`${w}×${h}`, () => {
      const s = claudeImage(w, h, 'standard')
      const hi = claudeImage(w, h, 'high')
      assert.deepEqual(s.size, stdSize ?? [w, h])
      assert.equal(s.resized, stdSize !== null)
      assert.equal(s.tokens, stdTok)
      assert.deepEqual(hi.size, hiSize ?? [w, h])
      assert.equal(hi.resized, hiSize !== null)
      assert.equal(hi.tokens, hiTok)
    })
  }
  test('A4 130DPI 스캔 1075×1520 → 표준 924×1307, 고해상도는 그대로 2,145토큰', () => {
    assert.deepEqual(claudeResize(1075, 1520, CLAUDE_TIERS.standard), [924, 1307])
    assert.equal(claudeImageTokens(1075, 1520), 39 * 55)
    assert.equal(claudeImageTokens(1075, 1520), 2145)
    const hi = claudeImage(1075, 1520, 'high')
    assert.equal(hi.resized, false)
    assert.equal(hi.tokens, 2145)
  })
  test('세로 이미지는 가로를 뒤집은 결과', () => {
    assert.deepEqual(claudeResize(1080, 1920, CLAUDE_TIERS.standard), [819, 1456])
    assert.deepEqual(claudeResize(2160, 3840, CLAUDE_TIERS.high), [1449, 2576])
  })
  test('등급 한도', () => {
    assert.deepEqual(CLAUDE_TIERS.high, { id: 'high', label: '고해상도', maxEdge: 2576, maxTokens: 4784 })
    assert.deepEqual(CLAUDE_TIERS.standard, { id: 'standard', label: '표준', maxEdge: 1568, maxTokens: 1568 })
  })
  test('줄인 결과는 늘 등급 한도 안(무작위 크기)', () => {
    let seed = 7
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }
    for (let i = 0; i < 400; i++) {
      const w = 1 + Math.floor(rnd() * 8000)
      const h = 1 + Math.floor(rnd() * 8000)
      for (const tier of [CLAUDE_TIERS.standard, CLAUDE_TIERS.high]) {
        const [rw, rh] = claudeResize(w, h, tier)
        assert.ok(rw >= 1 && rh >= 1 && rw <= Math.max(w, 1) && rh <= Math.max(h, 1), `${w}×${h} → ${rw}×${rh}`)
        assert.ok(Math.ceil(rw / 28) * 28 <= tier.maxEdge && Math.ceil(rh / 28) * 28 <= tier.maxEdge, `${w}×${h} 변 한도`)
        assert.ok(claudeImageTokens(rw, rh) <= tier.maxTokens, `${w}×${h} 토큰 한도`)
      }
    }
  })
  test('파이썬 round — 0.5는 짝수 쪽', () => {
    assert.equal(pyRound(952.5), 952)
    assert.equal(pyRound(953.5), 954)
    assert.equal(pyRound(951.75), 952)
    assert.equal(pyRound(0.5), 0)
    assert.equal(pyRound(1.5), 2)
    assert.equal(pyRound(2.4999), 2)
  })
})

describe('Gemini 2.5 이미지 — 문서의 타일 대략식', () => {
  test('두 변 모두 384px 이하는 258토큰', () => {
    assert.equal(geminiImage(384, 384).tokens, 258)
    assert.equal(geminiImage(200, 100).tokens, 258)
    assert.equal(geminiImage(384, 384).small, true)
  })
  test('960×540 → 단위 360 → 3 × 2 = 6타일', () => {
    const g = geminiImage(960, 540)
    assert.equal(g.unit, 360)
    assert.deepEqual(g.tiles, [3, 2])
    assert.equal(g.tokens, 6 * GEMINI_TILE_TOKENS)
  })
  test('한 변이라도 384px를 넘으면 타일로', () => {
    const g = geminiImage(385, 384)
    assert.equal(g.small, false)
    assert.ok(g.tokens > 258)
  })
  test('아주 가는 이미지도 0으로 나누지 않는다', () => {
    const g = geminiImage(1000, 1)
    assert.ok(Number.isFinite(g.tokens) && g.tokens > 0)
  })
})

describe('모델 목록', () => {
  test('가격표(tokenCounterData MODELS)에 있는 Claude·Gemini만, OpenAI는 없음', () => {
    for (const mm of MEDIA_MODELS) {
      assert.ok(MODELS.some((x) => x.id === mm.id), mm.id)
      assert.notEqual(mm.info.vendor, 'openai')
    }
    assert.deepEqual(MEDIA_MODELS.map((x) => x.id), ['claude-opus-5', 'claude-sonnet-5', 'claude-haiku-4-5', 'gemini-2.5-pro', 'gemini-2.5-flash'])
    assert.equal(m(DEFAULT_MEDIA_MODEL_ID).id, 'claude-sonnet-5')
    assert.equal(m('없는 모델').id, DEFAULT_MEDIA_MODEL_ID)
  })
  test('Claude 4.7 이후(Opus 5·Sonnet 5)는 고해상도, Haiku 4.5는 표준', () => {
    assert.equal(m('claude-opus-5').rule, 'claude-high')
    assert.equal(m('claude-sonnet-5').rule, 'claude-high')
    assert.equal(m('claude-haiku-4-5').rule, 'claude-standard')
  })
  test('한 요청 한도 — 컨텍스트 200K 모델은 100장·100쪽', () => {
    assert.equal(m('claude-opus-5').maxImages, 600)
    assert.equal(m('claude-haiku-4-5').maxImages, 100)
    assert.equal(m('claude-sonnet-5').maxPdfPages, 600)
    assert.equal(m('claude-haiku-4-5').maxPdfPages, 100)
    assert.equal(m('claude-haiku-4-5').info.contextWindow, 200_000)
    assert.equal(m('gemini-2.5-flash').maxImages, GEMINI_MAX_IMAGES)
    assert.equal(GEMINI_MAX_IMAGES, 3600)
    assert.equal(m('gemini-2.5-pro').maxPdfPages, GEMINI_MAX_PDF_PAGES)
    assert.equal(GEMINI_MAX_PDF_PAGES, 1000)
  })
})

describe('계산 — estimateMedia', () => {
  test('기본값(FHD 1장, Sonnet 5) = 2,691토큰 × $2/1M', () => {
    const e = estimateMedia(MEDIA_DEFAULT, m('claude-sonnet-5'))
    assert.equal(e.perItem, 2691)
    assert.equal(e.total, 2691)
    assert.equal(e.inputPricePerM, 2)
    assert.ok(Math.abs(e.costUsd - 2691 * 2 / 1e6) < 1e-12)
    assert.deepEqual(e.warnings, [])
  })
  test('이미지 수·요청 횟수는 곱해진다', () => {
    const e = estimateMedia({ ...MEDIA_DEFAULT, images: 10, calls: 100 }, m('claude-haiku-4-5'))
    assert.equal(e.perItem, 1560)
    assert.equal(e.perRequest, 15_600)
    assert.equal(e.total, 1_560_000)
    assert.ok(Math.abs(e.costUsd - 1.56) < 1e-12)
  })
  test('Claude PDF는 쪽당 3,000 + 1,568 = 4,568(넉넉히)', () => {
    assert.equal(CLAUDE_PDF_TEXT_PER_PAGE.min, 1500)
    assert.equal(CLAUDE_PDF_TEXT_PER_PAGE.max, 3000)
    assert.equal(CLAUDE_PDF_IMAGE_PER_PAGE_MAX, 1568)
    assert.equal(CLAUDE_PDF_PER_PAGE_HIGH, 4568)
    const e = estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 100 }, m('claude-sonnet-5'))
    assert.equal(e.upper, true)
    assert.equal(e.perItem, 4568)
    assert.equal(e.total, 456_800)
    assert.deepEqual(e.pdfTextRange, { min: 1500, max: 3000 })
  })
  test('Gemini 2.5 PDF는 쪽당 258', () => {
    assert.equal(GEMINI25_PDF_PER_PAGE, 258)
    const e = estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 100 }, m('gemini-2.5-flash'))
    assert.equal(e.upper, false)
    assert.equal(e.total, 25_800)
    assert.ok(Math.abs(e.costUsd - 25_800 * 0.3 / 1e6) < 1e-12)
  })
  test('Gemini 2.5 Pro — 한 요청 20만 토큰을 넘으면 긴 입력 단가', () => {
    const pro = m('gemini-2.5-pro')
    const small = estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 700 }, pro)   // 180,600
    const big = estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 1000 }, pro)    // 258,000
    assert.equal(small.inputPricePerM, priceFor(pro.info, 180_600).input)
    assert.equal(small.inputPricePerM, 1.25)
    assert.equal(big.inputPricePerM, 2.5)
    // 같은 양을 나눠 보내면(요청 횟수) 할증 판단은 한 요청 기준
    const split = estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 500, calls: 2 }, pro)
    assert.equal(split.total, 258_000)
    assert.equal(split.inputPricePerM, 1.25)
  })
  test('경고 — 장당 8000px 초과, 20장 초과 + 3,000px 넘는 변, 한 요청 장·쪽수, 컨텍스트', () => {
    const sonnet = m('claude-sonnet-5')
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, w: CLAUDE_MAX_DIM + 1, h: 100 }, sonnet).warnings.map((w) => w.code), ['too-large'])
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, w: CLAUDE_MAX_DIM, h: CLAUDE_MAX_DIM }, sonnet).warnings, [])
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, w: 4000, h: 3000, images: 21 }, sonnet).warnings.map((w) => w.code), ['many-images'])
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, w: 3000, h: 2000, images: 21 }, sonnet).warnings, [])
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, w: 4000, h: 3000, images: 20 }, sonnet).warnings, [])
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, images: 101 }, m('claude-haiku-4-5')).warnings.map((w) => w.code), ['too-many-items'])
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, images: 100 }, m('claude-haiku-4-5')).warnings, [])
    // Haiku 4.5 PDF 100쪽 = 456,800 > 200K
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 100 }, m('claude-haiku-4-5')).warnings.map((w) => w.code), ['context'])
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 1001 }, m('gemini-2.5-flash')).warnings.map((w) => w.code), ['too-many-items'])
    // Gemini는 크기 한도 경고가 없다(문서에 없음)
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, w: 9000, h: 9000 }, m('gemini-2.5-flash')).warnings, [])
  })
  test('잘못된 값은 1 이상으로 자른다', () => {
    const e = estimateMedia({ kind: 'image', w: NaN, h: -5, images: 0, pages: 0, calls: 0 }, m('claude-sonnet-5'))
    assert.equal(e.perItem, 1)
    assert.equal(e.total, 1)
  })
})

describe('Gemini 4·3 media_resolution (가이드 표)', () => {
  test('문서 표 그대로', () => {
    assert.deepEqual(GEMINI3_MEDIA_RES.map((r) => [r.level, r.image, r.pdf]), [
      ['low', 280, 280], ['medium', 560, 560], ['high', 1120, 1120], ['ultra_high', 2240, null],
    ])
    assert.deepEqual(GEMINI3_DEFAULT, { image: 1120, pdf: 560 })
  })
})

describe('표기', () => {
  test('크기 예시는 문서의 예시 크기', () => {
    assert.deepEqual(SIZE_PRESETS.map((p) => fmtPx(p.w, p.h)), ['1000×1000', '1920×1080', '3840×2160', '1075×1520'])
  })
  test('원화 = 달러 × 고정 환율', () => {
    assert.equal(KRW_PER_USD, 1380)
    assert.equal(fmtKrw(1), '₩1,380')
    assert.equal(fmtKrw(0.005382), '₩7.4')
    assert.equal(fmtUsd(0.005382), '$0.00538')
    assert.equal(fmtUsd(0.9136), '$0.9136')
    assert.equal(fmtUsd(5.382), '$5.38')
  })
})
