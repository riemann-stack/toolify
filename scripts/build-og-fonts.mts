// 도구별 공유 이미지 보충 글꼴 — IBM Plex Sans KR(assets/og-fonts, IBM 원본 WOFF)에 없는 글자만
// Noto Sans KR 부분 글꼴로 받아 assets/og-fonts/NotoSansKR-fallback-{500,700}.ttf 에 둔다.
// Plex Sans KR에는 한자·그리스 문자 등이 없다(예: 화폐가치 설명의 圓, 방사선 μ). 빌드는 저장소의 글꼴만 쓴다(네트워크 불필요).
// 이집트 상형문자 이름 변환기의 결과 카드(큰 값이 상형문자 글자)용으로 그 도구가 그리는 기호만 담은
// Noto Sans Egyptian Hieroglyphs 부분 글꼴(assets/og-fonts/NotoSansEgyptianHieroglyphs-subset.ttf, OFL 1.1)도 만든다.
//
// 실행: npx tsx scripts/build-og-fonts.mts
//   도구 이름·설명·분야 이름에 Plex에 없는 새 글자가 들어가면 tests/og-tool-images.test.mts가 알려 준다 → 이 스크립트를 다시 돌린다.
//   글자가 모두 Plex에 있으면 보충 글꼴을 지운다. Google Fonts(css2 ?text=)가 그 글자만 담은 TTF를 준다(OFL 1.1, Noto Sans KR).
//   상형문자 변환기에 기호를 더하면(hieroglyphData.ts HIERO_GLYPHS) tests/hieroglyph.test.mts가 알려 준다 → 이 스크립트를 다시 돌린다.
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { categories } from '../lib/tools'
import { fontCodePoints } from '../lib/fontTables'
import { TOOL_OG_FIXED } from '../lib/toolOgImage'
import { HIERO_GLYPHS } from '../app/tools/art/hieroglyph/hieroglyphData'

const DIR = join(process.cwd(), 'assets', 'og-fonts')
const plex = {
  500: fontCodePoints(readFileSync(join(DIR, 'IBMPlexSansKR-Medium.woff'))),
  700: fontCodePoints(readFileSync(join(DIR, 'IBMPlexSansKR-Bold.woff'))),
}

// 결과 미리보기 그림(lib/resultOgCard.ts)의 카드에 들어가는, Plex에 없는 글자 — 화폐가치 환산기의 옛 화폐 단위(1945~1952년)
const RESULT_CARD_EXTRA = '圓'

// 굵기별로 그리는 글 — lib/toolOgCard.ts: 이름·분야·브랜드·문구 700, 설명 500(+ 줄임표) / lib/resultOgCard.ts: 결과 카드 500
const text = {
  500: categories.flatMap(c => c.tools.map(t => t.desc)).join('') + '…' + RESULT_CARD_EXTRA,
  700: categories.flatMap(c => [c.name, ...c.tools.map(t => t.name)]).join('') + TOOL_OG_FIXED.brand + TOOL_OG_FIXED.tagline,
}

function curl(url: string): Buffer {
  return execFileSync('curl', ['-sSfL', '--retry', '3', url], { maxBuffer: 64 * 1024 * 1024 })
}

/** css2 ?text= 응답의 TTF 주소 하나(사용자 에이전트 없이 부르면 truetype) */
function ttfUrl(css: string): string {
  const url = css.match(/url\((https:[^)]+)\)\s*format\('truetype'\)/)?.[1]
  if (!url) throw new Error(`Google Fonts 응답에 TTF 주소가 없음:\n${css}`)
  return url
}

for (const w of [500, 700] as const) {
  const missing = [...new Set(Array.from(text[w]))].filter(ch => !/\s/.test(ch) && !plex[w].has(ch.codePointAt(0)!)).sort()
  const out = join(DIR, `NotoSansKR-fallback-${w}.ttf`)
  if (missing.length === 0) {
    if (existsSync(out)) rmSync(out)
    console.log(`${w}: Plex에 모두 있음 — 보충 글꼴 없음`)
    continue
  }
  // 사용자 에이전트 없이 부르면 TTF(truetype)를 준다 — 이미지 생성기는 WOFF2를 못 읽는다
  const ttf = curl(ttfUrl(curl(`https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@${w}&text=${encodeURIComponent(missing.join(''))}`).toString()))
  const have = fontCodePoints(ttf)
  const still = missing.filter(ch => !have.has(ch.codePointAt(0)!))
  if (still.length) throw new Error(`Noto Sans KR에도 없는 글자(${w}): ${still.map(ch => `${ch} U+${ch.codePointAt(0)!.toString(16).toUpperCase()}`).join(', ')} — 이름·설명에서 바꾸거나 다른 글꼴을 더한다`)
  writeFileSync(out, ttf)
  console.log(`${w}: ${missing.join('')} → ${out.replace(process.cwd() + '/', '')} (${ttf.length} bytes)`)
}

// 이집트 상형문자 — 결과 카드의 큰 값(lib/resultOgCard.ts가 상형문자 글꼴로 그린다). 그 도구가 그리는 기호 전부(HIERO_GLYPHS)만
{
  const out = join(DIR, 'NotoSansEgyptianHieroglyphs-subset.ttf')
  const ttf = curl(ttfUrl(curl(`https://fonts.googleapis.com/css2?family=Noto+Sans+Egyptian+Hieroglyphs&text=${encodeURIComponent(HIERO_GLYPHS)}`).toString()))
  const have = fontCodePoints(ttf)
  const still = Array.from(HIERO_GLYPHS).filter(ch => !have.has(ch.codePointAt(0)!))
  if (still.length) throw new Error(`Noto Sans Egyptian Hieroglyphs에 없는 기호: ${still.map(ch => `U+${ch.codePointAt(0)!.toString(16).toUpperCase()}`).join(', ')}`)
  writeFileSync(out, ttf)
  console.log(`상형문자 ${Array.from(HIERO_GLYPHS).length}자 → ${out.replace(process.cwd() + '/', '')} (${ttf.length} bytes)`)
}
