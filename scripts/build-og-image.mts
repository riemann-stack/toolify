/* scripts/build-og-image.mts — 공유 미리보기 이미지(카카오톡·페이스북·X 등의 og:image) 1200×630을 사이트 토큰·글꼴로 그린다 (2026-12)
   ─ 그림: 왼쪽 = 헤더 로고 + '모든 계산, 한 곳에서.' + 한 줄 소개 + youtil.kr
           오른쪽 = 종이 영수증 한 장(결과 영수증 ui-receipt·공유 카드 lib/shareCard와 같은 말: 절취선·아래 톱니·'계산 완료' 도장)
   ─ 영수증 숫자는 지어내지 않는다 — 도구와 같은 코드로 계산한다(평수 = 400/121 ㎡, BMI = bmiUtils, 더치페이 = dutchUtils).
     세율·요율처럼 해마다 바뀌는 값은 넣지 않는다(이미지는 빌드 때 다시 그리지 않으므로 시간이 지나도 맞는 예만).
   ─ 모든 페이지가 같은 이미지를 쓴다(lib/seo.ts buildMetadata, 루트는 파일 규약) → 도구 이름은 넣지 않는다(카드의 제목 줄이 대신).
   ─ 색은 app/globals.css 토큰(:root 블록·[data-cat] 규칙)을 그대로 넣고, 글꼴은 Google Fonts에서 이 그림에 쓰인 글자만 받아
     (text= 부분 글꼴) 데이터 URL로 넣는다 — 사이트와 같은 IBM Plex Sans KR·DM Mono.
   ─ 결과물: app/opengraph-image.png · app/opengraph-image.alt.txt · lib/ogImage.ts(주소 ?v=내용 해시 — 그림이 바뀌면
     주소가 바뀌어 카카오톡 등의 이미지 캐시를 피한다)
   ─ 실행: npx tsx scripts/build-og-image.mts   (Playwright(클라우드 세션에 설치돼 있음)·curl 필요. tests/og-image.test.mts가 크기·해시를 확인) */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { TOOL_ICON_PATHS } from '../lib/toolIconPaths'
import { allTools } from '../lib/tools'
import { calcBMI, classifyBMI, roundBMI } from '../app/tools/health/bmi/bmiUtils'
import { calcSimpleSplit } from '../app/tools/life/dutch/dutchUtils'

const root = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url))
const W = 1200, H = 630

export const OG_ALT = 'Youtil — 모든 계산, 한 곳에서. 평수·BMI·더치페이 결과가 적힌 계산 영수증'

/* ── 영수증 예: 도구와 같은 계산 ── */
const won = (n: number) => `${n.toLocaleString('ko-KR')}원`
function examples() {
  // 평수 변환기: 1평 = 400/121㎡, 소수 둘째 자리 반올림(app/tools/unit/area/page.tsx 본문 계산과 같은 식 — 84㎡는 변환기 3.305785로도 25.41)
  const sqm = 84
  const pyeong = Math.round((sqm / (400 / 121)) * 100) / 100
  // BMI 계산기: bmiUtils — 화면과 같은 소수 1자리 값으로 분류(대한비만학회 기준)
  const bmi = roundBMI(calcBMI(170, 65))
  const bmiClass = classifyBMI(bmi, 'KOREA').name
  // 더치페이 계산기: dutchUtils — 1원 단위 균등
  const split = calcSimpleSplit({ totalAmount: 128000, peopleCount: 4, rounding: 'exact', remainder: 'split-1won' })
  const tool = (href: string) => {
    const t = allTools.find(x => x.href === href)
    if (!t) throw new Error(`레지스트리에 없는 도구: ${href}`)
    return { cat: href.split('/')[2], icon: t.lineIcon }
  }
  return [
    { ...tool('/tools/unit/area'), name: '평수 변환', input: `${sqm}㎡`, value: String(pyeong), unit: '평' },
    { ...tool('/tools/health/bmi'), name: 'BMI', input: '170cm · 65kg', value: bmi.toFixed(1), unit: bmiClass },
    { ...tool('/tools/life/dutch'), name: '더치페이', input: `${won(128000)} ÷ 4명`, value: split.perPerson.toLocaleString('ko-KR'), unit: '원' },
  ]
}

/* ── 사이트 토큰: :root 블록과 [data-cat] 규칙을 그대로 ── */
function tokens(): string {
  const css = readFileSync(root('app/globals.css'), 'utf8')
  const rootBlock = css.match(/:root\s*\{[\s\S]*?\n\}/)?.[0]
  if (!rootBlock) throw new Error('app/globals.css 에서 :root 블록을 찾지 못했어요')
  const cats = css.split('\n').filter(l => l.startsWith('[data-cat=')).join('\n')
  return `${rootBlock}\n${cats}`
}

const icon = (name: string, size: number) => {
  const paths = TOOL_ICON_PATHS[name]
  if (!paths) throw new Error(`아이콘 표에 없는 이름: ${name}`)
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths.map(d => `<path d="${d}"/>`).join('')}</svg>`
}

/* 헤더 로고(components/Nav.tsx)와 같은 그림 — 28 격자 */
const LOGO = `<svg class="mark" viewBox="0 0 28 28" aria-hidden="true"><rect width="28" height="28" rx="8" fill="var(--accent)"/><rect x="7.5" y="9.5" width="13" height="3" rx="1.5" fill="var(--bg2)"/><rect x="7.5" y="15.5" width="8.5" height="3" rx="1.5" fill="var(--bg2)"/></svg>`

function body(rows: ReturnType<typeof examples>): string {
  const teeth = 14
  const tw = 420 / teeth
  let zig = `M0 0 H420 V8`
  for (let i = 0; i < teeth; i++) zig += ` L${(420 - i * tw - tw / 2).toFixed(1)} 22 L${(420 - (i + 1) * tw).toFixed(1)} 8`
  zig += ' Z'
  return `
<div class="left">
  <div class="brand">${LOGO}<span class="word">Youtil</span><span class="tag">계산기·도구 모음</span></div>
  <h1>모든 <em>계산</em>,<br>한 곳에서.</h1>
  <p class="sub">연봉·대출·BMI·만 나이·평수까지<br>로그인 없이 바로 계산하세요.</p>
  <p class="url">youtil.kr</p>
</div>
<div class="slip">
  <div class="paper">
    <div class="head"><span>계산 영수증</span><span class="no">No. 001</span></div>
    ${rows.map(r => `
    <div class="row" data-cat="${r.cat}">
      <span class="ic">${icon(r.icon, 24)}</span>
      <span class="what"><b>${r.name}</b><small>${r.input}</small></span>
      <span class="val">${r.value}<small>${r.unit}</small></span>
    </div>`).join('')}
    <div class="total"><span>로그인</span><span class="val">0<small>회</small></span></div>
    <div class="stamp"><span>계산<br>완료</span></div>
  </div>
  <svg class="teeth" width="420" height="22" viewBox="0 0 420 22" aria-hidden="true"><path d="${zig}" fill="var(--bg2)"/></svg>
</div>`
}

const STYLE = `
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${W}px; height: ${H}px; }
body { position: relative; overflow: hidden; background: var(--bg); color: var(--text); font-family: var(--font-sans); -webkit-font-smoothing: antialiased; }
.left { position: absolute; left: 80px; top: 70px; bottom: 64px; width: 600px; display: flex; flex-direction: column; }
.brand { display: flex; align-items: center; gap: 14px; }
.mark { width: 56px; height: 56px; flex-shrink: 0; }
.word { font-size: 42px; font-weight: 700; letter-spacing: -0.02em; }
.tag { margin-left: 6px; padding-left: 16px; border-left: 2px solid var(--border); font-size: 22px; font-weight: 500; color: var(--muted); }
h1 { margin-top: 58px; font-size: 82px; font-weight: 700; line-height: 1.12; letter-spacing: -0.035em; }
h1 em { font-style: normal; color: var(--accent); }
.sub { margin-top: 26px; font-size: 27px; font-weight: 500; line-height: 1.55; color: var(--muted-strong); }
.url { margin-top: auto; font-family: var(--font-num); font-size: 26px; font-weight: 500; letter-spacing: 0.01em; color: var(--accent-ink); }
.slip { position: absolute; right: 88px; top: 52px; width: 420px; transform: rotate(-2.5deg); transform-origin: 50% 0;
  filter: drop-shadow(0 26px 34px color-mix(in srgb, var(--text) 22%, transparent)) drop-shadow(0 2px 2px color-mix(in srgb, var(--text) 12%, transparent)); }
.paper { position: relative; background: var(--bg2); padding: 30px 32px 30px; border-radius: 14px 14px 0 0; }
.teeth { display: block; margin-top: -8px; }
.head { display: flex; justify-content: space-between; align-items: baseline; padding-bottom: 18px; border-bottom: 2px dashed var(--border); font-size: 20px; font-weight: 700; color: var(--text); }
.head .no { font-family: var(--font-num); font-size: 16px; font-weight: 500; color: var(--muted); letter-spacing: 0.06em; }
.row { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto; align-items: center; gap: 14px; padding: 18px 0; border-bottom: 1px solid var(--divider); }
.ic { width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; background: var(--c-soft); color: var(--c-ink); }
.what b { display: block; font-size: 20px; font-weight: 600; color: var(--muted-strong); }
.what small { display: block; margin-top: 2px; font-size: 16px; font-weight: 500; color: var(--muted); font-variant-numeric: tabular-nums; }
.val { font-family: var(--font-num); font-size: 32px; font-weight: 500; letter-spacing: -0.02em; color: var(--text); white-space: nowrap; }
.val small { margin-left: 3px; font-family: var(--font-sans); font-size: 17px; font-weight: 600; letter-spacing: 0; color: var(--muted-strong); }
.total { display: flex; justify-content: space-between; align-items: baseline; margin-top: 16px; padding-top: 18px; border-top: 2px dashed var(--border); font-size: 22px; font-weight: 700; }
.total .val { font-size: 44px; color: var(--accent-ink); }
.total .val small { color: var(--accent-ink); }
/* 도장: 합계 줄의 이름과 값 사이 빈자리에 — 숫자를 가리지 않게 */
.stamp { position: absolute; left: 178px; bottom: 8px; width: 108px; height: 108px; border-radius: 50%; border: 5px solid var(--accent); display: grid; place-items: center; transform: rotate(-14deg); opacity: 0.86; }
.stamp::before { content: ''; position: absolute; inset: 7px; border-radius: 50%; border: 2px solid var(--accent); }
.stamp span { font-size: 22px; font-weight: 700; line-height: 1.15; text-align: center; color: var(--accent); }
`

/* ── 글꼴: 이 그림에 쓰인 글자만 담은 부분 글꼴(Google Fonts text=)을 데이터 URL로 ── */
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
const curl = (url: string) => execFileSync('curl', ['-sSfL', '--max-time', '60', '-A', UA, url], { maxBuffer: 32 * 1024 * 1024 })
function fontFaces(text: string): string {
  const chars = Array.from(new Set(Array.from(text.replace(/\s+/g, '')))).join('') + ' '
  const q = 'family=IBM+Plex+Sans+KR:wght@500;600;700&family=DM+Mono:wght@500&display=block&text=' + encodeURIComponent(chars)
  const css = curl(`https://fonts.googleapis.com/css2?${q}`).toString('utf8')
  const faces = css.replace(/url\((https:[^)]+)\)/g, (_, u: string) => {
    const data = curl(u)
    const type = u.includes('.woff2') || data.subarray(0, 4).toString('latin1') === 'wOF2' ? 'font/woff2' : 'font/ttf'
    return `url(data:${type};base64,${data.toString('base64')})`
  })
  if (!/IBM Plex Sans KR/.test(faces) || !/DM Mono/.test(faces)) throw new Error('Google Fonts 응답에 글꼴이 없어요')
  return faces
}

interface PwPage {
  setContent(html: string, o: { waitUntil: 'load' }): Promise<void>
  evaluate<T>(fn: () => T | Promise<T>): Promise<T>
  screenshot(o: { type: 'png'; clip: { x: number; y: number; width: number; height: number } }): Promise<Buffer>
}
interface PwBrowser {
  newPage(o: { viewport: { width: number; height: number }; deviceScaleFactor: number }): Promise<PwPage>
  close(): Promise<void>
}

async function main() {
  const rows = examples()
  const html0 = body(rows)
  const textOnly = html0.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ')
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${fontFaces(textOnly)}\n${tokens()}\n${STYLE}</style></head><body>${html0}</body></html>`

  // Playwright는 클라우드 세션에 전역으로 설치돼 있다(package.json 의존성이 아님) — 쓰는 메서드만 타입으로 적는다
  const { chromium } = createRequire(import.meta.url)('playwright') as { chromium: { launch(): Promise<PwBrowser> } }
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
    await page.setContent(html, { waitUntil: 'load' })
    await page.evaluate(async () => { await document.fonts.ready; return true })
    const missing = await page.evaluate(() => ['700 82px "IBM Plex Sans KR"', '500 32px "DM Mono"'].filter(f => !document.fonts.check(f, '계산0')))
    if (missing.length) throw new Error(`글꼴을 불러오지 못했어요: ${missing.join(', ')}`)
    const shot = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: W, height: H } })
    const png = await sharp(shot).png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer()
    writeFileSync(root('app/opengraph-image.png'), png)
    writeFileSync(root('app/opengraph-image.alt.txt'), OG_ALT + '\n')
    const v = createHash('sha256').update(png).digest('hex').slice(0, 10)
    writeFileSync(root('lib/ogImage.ts'), `/* lib/ogImage.ts — 공유 미리보기 이미지(app/opengraph-image.png)의 주소·크기·설명.
   scripts/build-og-image.mts 가 이미지와 함께 만든다(손으로 고치지 않기). ?v= 는 이미지 내용 해시 앞 10자 —
   그림이 바뀔 때만 주소가 바뀌어 카카오톡·페이스북 등이 예전 이미지를 계속 보여 주지 않게 한다. */
export const OG_IMAGE = {
  url: '/opengraph-image.png?v=${v}',
  width: ${W},
  height: ${H},
  alt: '${OG_ALT.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}',
} as const
`)
    console.log(`wrote app/opengraph-image.png (${png.length.toLocaleString()} bytes, v=${v}) · alt · lib/ogImage.ts`)
    console.log('영수증:', rows.map(r => `${r.name} ${r.input} → ${r.value}${r.unit}`).join(' / '))
  } finally {
    await browser.close()
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(e => { console.error(e); process.exit(1) })
}
