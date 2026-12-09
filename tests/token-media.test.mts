/* AI 토큰 카운터 '이미지·PDF' 탭 — app/tools/dev/token-counter/mediaTokenData.ts 검산 (node:test)
   실행: npx tsx --test tests/token-media.test.mts
   기대값은 모두 문서에 적힌 값(2026-12-09 확인)과 그 값으로 손으로 한 계산:
   · Claude Vision 'Resolution and token cost' 예시 표 — 표준(1,568px·1,568토큰)·고해상도(2,576px·4,784토큰),
     'Claude 4.7 and later models'가 고해상도. Haiku 5.5도 고해상도(Haiku 5.5 migration guide)
   · Claude Vision 'Request limits' — 한 요청 600장(컨텍스트 200K 모델은 100장), 장당 8000×8000px, 20장 초과 시 더 엄격한 한도
   · Claude Vision coordinates 참조 구현 resized_size() — A4 130DPI 1075×1520 → 표준 924×1307, 고해상도는 그대로(2,145토큰)
   · Claude PDF support — 쪽당 텍스트 1,500~3,000 + 쪽 이미지 최대 1,568, 한 요청 600쪽(1M 미만 컨텍스트 100쪽)
   · Claude pricing 'Long context pricing' — Haiku 5.5는 프롬프트 100,000토큰 초과 요청에 $0.50/$2.50(기본 $0.10/$0.50)
   · Gemini Media resolution 'Token counts'(Gemini 4·3, 대략값) — 이미지 기본 1,120, PDF 쪽당 기본 560
   · Gemini Image understanding — 한 요청 이미지 3,600개 / Document processing — PDF 1,000쪽·50MB */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  CLAUDE_TIERS, CLAUDE_PDF_PER_PAGE_HIGH, CLAUDE_PDF_TEXT_PER_PAGE, CLAUDE_PDF_IMAGE_PER_PAGE_MAX, CLAUDE_MAX_DIM,
  GEMINI_MEDIA_RES, GEMINI_MEDIA_DEFAULT, GEMINI_MAX_PDF_PAGES, GEMINI_MAX_IMAGES, GEMINI_MAX_FILE_MB, GEMINI_TILE_DOC,
  MEDIA_MODELS, MEDIA_DEFAULT, DEFAULT_MEDIA_MODEL_ID, SIZE_PRESETS,
  claudeImageTokens, claudeResize, claudeImage, claudeMaxImages, claudeMaxPdfPages, pyRound, estimateMedia, findMediaModel,
  fmtUsd, fmtKrw, fmtPx,
} from '../app/tools/dev/token-counter/mediaTokenData'
import { MODELS, KRW_PER_USD } from '../app/tools/dev/token-counter/tokenCounterData'

const m = (id: string) => findMediaModel(id)
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-12, `${a} ≠ ${b}`)
const codes = (e: ReturnType<typeof estimateMedia>) => e.warnings.map((w) => w.code)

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
    // ⌈1075/28⌉ = 39, ⌈1520/28⌉ = 55 → 39 × 55 = 2,145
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
  test('Haiku 4.5(표준) → Haiku 5.5(고해상도): 2000×1500은 1,564 → 3,888토큰, 약 2.5배(migration guide)', () => {
    // 3,888 ÷ 1,564 = 2.486…
    const up = claudeImage(2000, 1500, 'high').tokens / claudeImage(2000, 1500, 'standard').tokens
    assert.equal(up.toFixed(1), '2.5')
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

describe('모델 목록', () => {
  test('가격표(tokenCounterData MODELS)에 있는 Claude·Gemini만, OpenAI는 없음', () => {
    for (const mm of MEDIA_MODELS) {
      assert.ok(MODELS.some((x) => x.id === mm.id), mm.id)
      assert.notEqual(mm.info.vendor, 'openai')
    }
    assert.deepEqual(MEDIA_MODELS.map((x) => x.id), [
      'claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5', 'gemini-4-carbon', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite',
    ])
    assert.equal(m(DEFAULT_MEDIA_MODEL_ID).id, 'claude-sonnet-5-5')
    assert.equal(m('없는 모델').id, DEFAULT_MEDIA_MODEL_ID)
    // 예전 줄의 모델은 기본 모델로
    assert.equal(m('claude-haiku-4-5').id, DEFAULT_MEDIA_MODEL_ID)
    assert.equal(m('gemini-2.5-flash').id, DEFAULT_MEDIA_MODEL_ID)
  })
  test('Claude 5.5 셋은 모두 고해상도(4.7 이후), Gemini는 media_resolution 규칙', () => {
    assert.equal(m('claude-opus-5-5').rule, 'claude-high')
    assert.equal(m('claude-sonnet-5-5').rule, 'claude-high')
    assert.equal(m('claude-haiku-5-5').rule, 'claude-high')
    assert.equal(m('gemini-4-carbon').rule, 'gemini-res')
    assert.equal(m('gemini-4-hydrogen').rule, 'gemini-res')
    assert.equal(m('gemini-3.5-flash-lite').rule, 'gemini-res')
  })
  test('한 요청 한도 — Claude는 컨텍스트로 정해지고(1M → 600장·600쪽), Gemini는 3,600장·1,000쪽', () => {
    assert.equal(claudeMaxImages(200_000), 100)
    assert.equal(claudeMaxImages(1_000_000), 600)
    assert.equal(claudeMaxPdfPages(999_999), 100)
    assert.equal(claudeMaxPdfPages(1_000_000), 600)
    for (const id of ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5']) {
      assert.equal(m(id).info.contextWindow, 1_000_000, id)
      assert.equal(m(id).maxImages, 600, id)
      assert.equal(m(id).maxPdfPages, 600, id)
    }
    for (const id of ['gemini-4-carbon', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite']) {
      assert.equal(m(id).maxImages, GEMINI_MAX_IMAGES, id)
      assert.equal(m(id).maxPdfPages, GEMINI_MAX_PDF_PAGES, id)
    }
    assert.equal(GEMINI_MAX_IMAGES, 3600)
    assert.equal(GEMINI_MAX_PDF_PAGES, 1000)
    assert.equal(GEMINI_MAX_FILE_MB, 50)
  })
})

describe('계산 — estimateMedia', () => {
  test('기본값(FHD 1장, Sonnet 5.5) = 2,691토큰 × $2/1M = $0.005382', () => {
    // 고해상도: ⌈1920/28⌉ = 69, ⌈1080/28⌉ = 39 → 69 × 39 = 2,691(줄이지 않음)
    const e = estimateMedia(MEDIA_DEFAULT, m('claude-sonnet-5-5'))
    assert.equal(e.perItem, 2691)
    assert.equal(e.total, 2691)
    assert.equal(e.inputPricePerM, 2)
    close(e.costUsd, 0.005382)
    assert.equal(e.approx, false)
    assert.deepEqual(e.warnings, [])
  })
  test('이미지 수·요청 횟수는 곱해진다(Haiku 5.5, FHD 10장 × 100번)', () => {
    // 한 요청 2,691 × 10 = 26,910(100K 이하 → $0.10), 전체 × 100 = 2,691,000 → $0.2691
    const e = estimateMedia({ ...MEDIA_DEFAULT, images: 10, calls: 100 }, m('claude-haiku-5-5'))
    assert.equal(e.perItem, 2691)
    assert.equal(e.perRequest, 26_910)
    assert.equal(e.total, 2_691_000)
    assert.equal(e.inputPricePerM, 0.1)
    close(e.costUsd, 0.2691)
  })
  test('Claude PDF는 쪽당 3,000 + 1,568 = 4,568(넉넉히) — Sonnet 5.5 100쪽 456,800토큰 = $0.9136', () => {
    assert.equal(CLAUDE_PDF_TEXT_PER_PAGE.min, 1500)
    assert.equal(CLAUDE_PDF_TEXT_PER_PAGE.max, 3000)
    assert.equal(CLAUDE_PDF_IMAGE_PER_PAGE_MAX, 1568)
    assert.equal(CLAUDE_PDF_PER_PAGE_HIGH, 4568)
    const e = estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 100 }, m('claude-sonnet-5-5'))
    assert.equal(e.upper, true)
    assert.equal(e.approx, false)
    assert.equal(e.perItem, 4568)
    assert.equal(e.total, 456_800)
    assert.deepEqual(e.pdfTextRange, { min: 1500, max: 3000 })
    close(e.costUsd, 0.9136)   // 456,800 × $2 / 1M
  })
  test('Haiku 5.5 — 한 요청이 100,000토큰을 넘으면 긴 입력 단가($0.10 → $0.50)', () => {
    const haiku = m('claude-haiku-5-5')
    // 21쪽 × 4,568 = 95,928 ≤ 100,000 → $0.10 → 95,928 × 0.10 / 1M = $0.0095928
    const small = estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 21 }, haiku)
    assert.equal(small.perRequest, 95_928)
    assert.equal(small.inputPricePerM, 0.1)
    close(small.costUsd, 0.0095928)
    // 22쪽 × 4,568 = 100,496 > 100,000 → $0.50 → 100,496 × 0.50 / 1M = $0.050248
    const big = estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 22 }, haiku)
    assert.equal(big.perRequest, 100_496)
    assert.equal(big.inputPricePerM, 0.5)
    close(big.costUsd, 0.050248)
    // 같은 양을 나눠 보내면(11쪽 × 2번) 할증 판단은 한 요청(50,248) 기준 → $0.10
    const split = estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 11, calls: 2 }, haiku)
    assert.equal(split.total, 100_496)
    assert.equal(split.inputPricePerM, 0.1)
    // Sonnet 5.5는 1M 전체가 표준 단가 — 218쪽(995,824)도 $2
    assert.equal(estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 218 }, m('claude-sonnet-5-5')).inputPricePerM, 2)
  })
  test('Gemini 이미지는 크기와 관계없이 장당 기본값 1,120(대략값)', () => {
    const carbon = m('gemini-4-carbon')
    for (const [w, h] of [[200, 200], [1920, 1080], [3840, 2160]]) {
      const e = estimateMedia({ ...MEDIA_DEFAULT, w, h }, carbon)
      assert.equal(e.perItem, 1120, `${w}×${h}`)
      assert.equal(e.claude, null)
      assert.equal(e.approx, true)
      assert.equal(e.upper, false)
    }
    // 1,120 × $4 / 1M = $0.00448
    close(estimateMedia(MEDIA_DEFAULT, carbon).costUsd, 0.00448)
  })
  test('Gemini PDF는 쪽당 기본값 560 — 100쪽 56,000토큰: Carbon $0.224 · Flash-Lite $0.0168', () => {
    const carbon = estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 100 }, m('gemini-4-carbon'))
    const lite = estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 100 }, m('gemini-3.5-flash-lite'))
    for (const e of [carbon, lite]) {
      assert.equal(e.perItem, 560)
      assert.equal(e.total, 56_000)
      assert.equal(e.upper, false)
      assert.equal(e.approx, true)
      assert.equal(e.pdfTextRange, null)
    }
    close(carbon.costUsd, 0.224)    // 56,000 × $4 / 1M
    close(lite.costUsd, 0.0168)     // 56,000 × $0.30 / 1M
    // Gemini는 긴 입력 할증이 없다 — 1,000쪽(560,000)도 기본 단가
    assert.equal(estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 1000 }, m('gemini-4-carbon')).inputPricePerM, 4)
  })
  test('경고 — Claude: 장당 8000px 초과, 20장 초과 + 3,000px 넘는 변, 한 요청 600장·600쪽, 컨텍스트 1M', () => {
    const sonnet = m('claude-sonnet-5-5')
    assert.deepEqual(codes(estimateMedia({ ...MEDIA_DEFAULT, w: CLAUDE_MAX_DIM + 1, h: 100 }, sonnet)), ['too-large'])
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, w: CLAUDE_MAX_DIM, h: CLAUDE_MAX_DIM }, sonnet).warnings, [])
    assert.deepEqual(codes(estimateMedia({ ...MEDIA_DEFAULT, w: 4000, h: 3000, images: 21 }, sonnet)), ['many-images'])
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, w: 3000, h: 2000, images: 21 }, sonnet).warnings, [])
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, w: 4000, h: 3000, images: 20 }, sonnet).warnings, [])
    // 200×200(64토큰) 601장 = 38,464토큰 — 장수만 넘는다
    assert.deepEqual(codes(estimateMedia({ ...MEDIA_DEFAULT, w: 200, h: 200, images: 601 }, sonnet)), ['too-many-items'])
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, w: 200, h: 200, images: 600 }, sonnet).warnings, [])
    // PDF 219쪽 × 4,568 = 1,000,392 > 1,000,000 / 218쪽 = 995,824
    assert.deepEqual(codes(estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 219 }, sonnet)), ['context'])
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 218 }, sonnet).warnings, [])
    // 601쪽 — 쪽수(600)도 컨텍스트(2,745,368)도 넘는다
    assert.deepEqual(codes(estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 601 }, sonnet)), ['too-many-items', 'context'])
    const w601 = estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 601 }, sonnet).warnings[0]
    assert.deepEqual(w601, { code: 'too-many-items', max: 600, unit: '쪽' })
  })
  test('경고 — Gemini: PDF 1,000쪽, 이미지 3,600장, 컨텍스트 1,048,576(크기 한도 경고는 없음)', () => {
    const lite = m('gemini-3.5-flash-lite')
    // 1,001쪽 × 560 = 560,560 — 쪽수만 넘는다
    assert.deepEqual(codes(estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 1001 }, lite)), ['too-many-items'])
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, kind: 'pdf', pages: 1000 }, lite).warnings, [])
    // 937장 × 1,120 = 1,049,440 > 1,048,576 / 936장 = 1,048,320
    assert.deepEqual(codes(estimateMedia({ ...MEDIA_DEFAULT, images: 937 }, lite)), ['context'])
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, images: 936 }, lite).warnings, [])
    // 3,601장 — 장수(3,600)도 컨텍스트(4,033,120)도 넘는다
    assert.deepEqual(codes(estimateMedia({ ...MEDIA_DEFAULT, images: 3601 }, lite)), ['too-many-items', 'context'])
    assert.deepEqual(estimateMedia({ ...MEDIA_DEFAULT, w: 9000, h: 9000 }, lite).warnings, [])
  })
  test('잘못된 값은 1 이상으로 자른다', () => {
    const e = estimateMedia({ kind: 'image', w: NaN, h: -5, images: 0, pages: 0, calls: 0 }, m('claude-sonnet-5-5'))
    assert.equal(e.perItem, 1)
    assert.equal(e.total, 1)
  })
})

describe('Gemini 4·3 media_resolution', () => {
  test('문서 표 그대로(대략값, 장·쪽당 최대 토큰)', () => {
    assert.deepEqual(GEMINI_MEDIA_RES.map((r) => [r.level, r.image, r.pdf]), [
      ['low', 280, 280], ['medium', 560, 560], ['high', 1120, 1120], ['ultra_high', 2240, null],
    ])
    assert.deepEqual(GEMINI_MEDIA_DEFAULT, { image: 1120, pdf: 560 })
  })
  test('Image understanding의 타일 값은 설명용 인용(계산에 쓰지 않음)', () => {
    assert.deepEqual(GEMINI_TILE_DOC, { tokens: 258, smallMaxPx: 384, tilePx: 768 })
    // 384px 이하 이미지도 계산은 기본값 1,120
    assert.equal(estimateMedia({ ...MEDIA_DEFAULT, w: 384, h: 384 }, m('gemini-4-carbon')).perItem, GEMINI_MEDIA_DEFAULT.image)
  })
})

describe('표기', () => {
  test('크기 예시는 문서의 예시 크기', () => {
    assert.deepEqual(SIZE_PRESETS.map((p) => fmtPx(p.w, p.h)), ['1000×1000', '1920×1080', '3840×2160', '1075×1520'])
  })
  test('원화 = 달러 × 고정 환율', () => {
    assert.equal(KRW_PER_USD, 1380)
    assert.equal(fmtKrw(1), '₩1,380')
    assert.equal(fmtKrw(0.005382), '₩7.4')    // 0.005382 × 1,380 = 7.427…
    assert.equal(fmtKrw(0.224), '₩309')       // 0.224 × 1,380 = 309.12
    assert.equal(fmtUsd(0.005382), '$0.00538')
    assert.equal(fmtUsd(0.0168), '$0.0168')
    assert.equal(fmtUsd(0.9136), '$0.9136')
    assert.equal(fmtUsd(5.382), '$5.38')
  })
})
