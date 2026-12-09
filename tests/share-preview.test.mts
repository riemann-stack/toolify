/* 결과 미리보기 공유(2026-12) — 공유 주소 youtil.kr/s/<분야>/<도구>?입력값 과 결과 그림 /og/r/<분야>/<도구>?입력값&ogv=판.
   ─ 목록(lib/sharePreview, 브라우저)과 서버 목록(lib/shareRegistry)이 같은지, 자산·몸무게 순위(개인 값)는 빠졌는지
   ─ 도구마다: 링크 쿼리 → 결과 → 그 결과의 쿼리 → 같은 결과(받은 사람·미리보기·화면 이미지가 같은 값을 본다), 잘못된 쿼리는 null
   ─ 그림 글꼴(assets/og-fonts)이 카드의 모든 글자를 그리는지(한자 대부분은 없다 — 카드에 넣지 않는다), 큰 숫자가 한 줄에 다 들어가는지
   ─ /s/ 응답: 미리보기 태그·noindex·도구 주소로 옮기는 스크립트·이스케이프, 결과를 못 만들면 302, 목록 밖 404
   ─ /og/r/ 응답: PNG, 결과를 못 만들면 도구별 그림으로 302
   ─ 도구 화면이 같은 함수(<도구>Share)로 공유 카드를 만드는지 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { SHARE_PREVIEW_PATHS, sharePreviewPath } from '../lib/sharePreview'
import { RESULT_OG_VERSION_KEY, SHARE_BUILDERS, buildShare, isSharePreviewPath, resultOgImage } from '../lib/shareRegistry'
import { shareQuery, type ShareSpec } from '../lib/shareSpec'
import { RESULT_VALUE_SIZE, resultOgLayout, usesMono } from '../lib/resultOgCard'
import { OG_FONT_DIR, OG_FONT_FILES, measurer } from '../lib/toolOgCard'
import { toolOgImage, toolOgSpec } from '../lib/toolOgImage'
import { fontCodePoints } from '../lib/fontTables'
import { allTools } from '../lib/tools'
import { GET as shareGET } from '../app/s/[cat]/[slug]/route'
import { GET as ogGET } from '../app/og/r/[cat]/[slug]/route'

const root = new URL('../', import.meta.url)

/** 도구마다 링크 예 — 기본값·끝값·다른 탭·직접 입력을 고루 */
const SAMPLES: Record<(typeof SHARE_PREVIEW_PATHS)[number], string[]> = {
  '/tools/cooking/ramen': ['r=shin', 'r=shin&n=2', 'r=buldak&n=1&p=egg.cheese&t=firm&b=mild', 'r=jin&n=5&t=soft'],
  '/tools/art/vocal-range': ['lo=48&hi=67', 'lo=55&hi=74&f=79&g=f', 'lo=40&hi=72&g=m', 'lo=60&hi=62'],
  '/tools/date/lunar': ['c=s&d=2026-12-04', 'c=l&d=2025-06-15&leap=1', 'c=l&d=2026-01-01', 'c=s&d=1900-01-31', 'c=s&d=2049-12-31'],
  '/tools/interior/lighting': ['s=livingRoom&py=15', 's=bedroom&w=3.2&l=4&h=2.7&i=bright&k=mixed&lm=1200', 's=kitchen&py=8'],
  '/tools/date/history-era': ['tab=ad2era&y=1592', 'tab=ad2era&y=1919', 'tab=ad2era&y=57&bce=1', 'tab=era2ad&k=4&y=28', 'tab=era2ad&e=dangi&y=4359'],
  '/tools/dev/network-test': ['p=12.345&j=1.27&d=85.33', 'p=62.1&j=17.2&x=2', 'p=250&j=80&x=19'],
  '/tools/life/height-rank': ['g=M&a=25-29&h=181', 'g=F&a=40-44&h=158.5', 'g=M&a=60-69&h=200', 'g=F&a=20-24&h=121'],
  '/tools/sports/fitness-rank': ['i=grip&g=M&a=30-34&v=50', 'i=reach&g=F&a=50-54&v=-3.5', 'i=shuttle&g=M&a=19-24&v=120', 'i=situps&g=F&a=60-64&v=0'],
  '/tools/life/marriage-age': ['g=F&a=31', 'g=M&a=18', 'g=M&a=79'],
  '/tools/life/commute-time': ['t=45&g=서울특별시', 't=95', 't=50&g=전철,지하철', 't=0', 't=300&g=개인형 이동장치'],
  '/tools/finance/historical-money': ['d=p&y=1970&v=10000', 'd=p&y=1950&v=10000', 'd=n&y=1950&v=100000000000', 'd=n&y=2025&v=1', 'd=p&y=1945&v=999999999999999'],
  '/tools/date/military': ['e=2025-06-02&s=army', 'e=2025-08-31&s=social', 'e=2026-01-15&s=custom&c=7', 'e=2024-02-29&s=research'],
  '/tools/art/hieroglyph': ['n=홍길동', 'n=이서연&d=f', 'n=Cleopatra&c=0', 'n=황보찬혁&o=v', "n=O'Brien&d=m", 'n=Jean-Luc&d=m&c=0&o=v', 'n=Elizabeth Taylor'],
}

/** 결과를 만들면 안 되는 쿼리(빠진 값·범위 밖·없는 날짜·지수 표기) */
const BAD: Record<(typeof SHARE_PREVIEW_PATHS)[number], string[]> = {
  '/tools/cooking/ramen': ['', 'r=nope', 'r=1e2'],
  '/tools/art/vocal-range': ['lo=70&hi=60', 'lo=1e2&hi=120'],
  '/tools/date/lunar': ['c=l&d=2026-02-30', 'c=s&d=2050-01-01', 'd=2026-01-01'],
  '/tools/interior/lighting': ['s=livingRoom', 's=nope&py=15'],
  '/tools/date/history-era': ['tab=era2ad&k=4&y=99', 'tab=ad2era'],
  '/tools/dev/network-test': ['p=1e3&j=1', 'j=1'],
  '/tools/life/height-rank': ['g=M&a=25-29', 'g=M&a=25-29&h=225', 'g=X&a=25-29&h=181', 'g=M&a=99-99&h=181'],
  '/tools/sports/fitness-rank': ['i=situps&g=M&a=70-74&v=30', 'i=grip&g=M&a=30-34&v=500', 'i=grip&g=M&a=30-34'],
  '/tools/life/marriage-age': ['g=F', 'g=F&a=31.5', 'g=F&a=90'],
  '/tools/life/commute-time': ['t=45&g=없는곳', 't=45.5', 't=301'],
  '/tools/finance/historical-money': ['d=p&y=1970', 'd=p&y=2026&v=1000', 'd=x&y=1970&v=1000', 'd=p&y=1970&v=0'],
  '/tools/date/military': ['e=2026-02-30&s=army', 'e=2025-06-02', 'e=2025-06-02&s=custom', 'e=2025-06-02&s=custom&c=61'],
  // 빈 이름·숫자·기호·한자·자모, 앞뒤·겹친 빈칸, 21자 이상, 한 줄에 다 그릴 수 없는 긴 이름
  '/tools/art/hieroglyph': ['', 'n=', 'n=김민준!', 'n=1234', 'n=金敏俊', 'n=ㄱㄴ', 'n= 홍길동', 'n=홍  길동', 'n=가나다라마바사아자차카타파하가나다라마바사', 'n=Maximilian Alexander'],
}

const specsOf = (path: (typeof SHARE_PREVIEW_PATHS)[number]): ShareSpec[] =>
  SAMPLES[path].map(q => {
    const s = buildShare(path, new URLSearchParams(q))
    assert.ok(s, `${path}?${q}: 결과가 없다`)
    return s
  })

test('목록 — 브라우저(lib/sharePreview)와 서버(lib/shareRegistry)가 같고, 모두 레지스트리 도구다', () => {
  assert.deepEqual([...SHARE_PREVIEW_PATHS].sort(), Object.keys(SHARE_BUILDERS).sort())
  for (const p of SHARE_PREVIEW_PATHS) {
    assert.ok(allTools.some(t => t.href === p), `${p}: 레지스트리에 없는 도구`)
    assert.ok(toolOgSpec(p), p)
    assert.equal(sharePreviewPath(p), `/s/${p.slice('/tools/'.length)}`)
    assert.ok(isSharePreviewPath(p))
  }
  // 링크에 금액·몸무게를 담지 않는 도구는 결과를 다시 만들 수 없어 넣지 않는다(지금처럼 도구 주소)
  for (const p of ['/tools/finance/wealth-rank', '/tools/health/weight-rank', '/tools/life/weight-rank']) {
    assert.equal(sharePreviewPath(p), null, p)
    assert.equal(isSharePreviewPath(p), false, p)
  }
  assert.equal(sharePreviewPath('/tools/finance/salary'), null)
})

test('도구마다 — 링크 → 결과 → 그 결과의 링크 → 같은 결과(기본값은 링크에서 빠진다)', () => {
  for (const path of SHARE_PREVIEW_PATHS) {
    for (const spec of specsOf(path)) {
      const q = shareQuery(spec.params)
      const again = buildShare(path, new URLSearchParams(q))
      assert.deepEqual(again, spec, `${path}${q}: 다시 만든 결과가 다르다`)
      assert.ok(!(RESULT_OG_VERSION_KEY in spec.params), `${path}: 입력값 이름 '${RESULT_OG_VERSION_KEY}'가 그림 판 이름과 겹친다`)
      // 그림 주소의 판 쿼리가 붙어도 같은 결과
      assert.deepEqual(buildShare(path, new URLSearchParams(`${q.slice(1)}&${RESULT_OG_VERSION_KEY}=0123456789`)), spec)
      assert.ok(spec.text.length > 0 && spec.card.value.length > 0 && spec.card.label.length > 0, path)
      assert.ok((spec.card.lines ?? []).length <= 3, `${path}: 항목은 3줄까지(공유 이미지)`)
    }
    for (const q of BAD[path]) assert.equal(buildShare(path, new URLSearchParams(q)), null, `${path}?${q}: 결과를 만들면 안 된다`)
  }
  assert.equal(buildShare('/tools/finance/salary', new URLSearchParams('a=1')), null)
  // 고르는 값(개수·농도·면 익힘)이 틀리면 기본값으로 — 도구 화면도 같은 함수로 읽어 같은 결과
  const ramen = (q: string) => buildShare('/tools/cooking/ramen', new URLSearchParams(q))
  assert.deepEqual(ramen('r=shin&n=99&b=x&t=y'), ramen('r=shin'))
})

test('카드에는 날짜에 따라 바뀌는 값이 없다 — 같은 링크는 언제 열어도 같은 미리보기', () => {
  // 전역일: 미리보기 카드는 D-day가 아니라 전역일(화면 공유 카드만 D-day를 덧붙인다)
  const mil = buildShare('/tools/date/military', new URLSearchParams('e=2025-06-02&s=army'))!
  assert.equal(mil.card.label, '전역일')
  assert.equal(mil.card.value, '2026년 12월 1일 (화)')
  assert.ok(!/D[-+]\d|D-DAY/.test(JSON.stringify(mil)), 'D-day가 들어가면 미리보기가 날마다 틀려진다')
  const lunar = buildShare('/tools/date/lunar', new URLSearchParams('c=s&d=2026-12-04'))!
  assert.ok(!/앞으로|올해|오늘/.test(JSON.stringify(lunar.card)))
})

test('그림 글꼴이 카드의 모든 글자를 그린다 — 한자는 보충 글꼴에 있는 것(圓)만', () => {
  const cps = (file: string) => fontCodePoints(readFileSync(`${OG_FONT_DIR}/${file}`))
  const plex = new Set<number>()
  const mono = new Set<number>()
  for (const f of OG_FONT_FILES) {
    let set: Set<number>
    try { set = cps(f.file) } catch { continue } // 보충 글꼴이 없는 굵기
    for (const c of set) (f.name === 'Mono' ? mono : plex).add(c)
  }
  const missing = new Map<string, string>()
  const check = (where: string, text: string, withMono: boolean) => {
    for (const ch of text) {
      const cp = ch.codePointAt(0)!
      if (/\s/.test(ch) || plex.has(cp) || (withMono && mono.has(cp))) continue
      missing.set(ch, where)
    }
  }
  for (const path of SHARE_PREVIEW_PATHS) {
    for (const s of specsOf(path)) {
      const c = s.card
      check(`${path} 도구 이름`, c.tool, false)
      check(`${path} 입력 요약`, c.context ?? '', false)
      check(`${path} 설명`, c.label, false)
      check(`${path} 큰 숫자`, c.value, usesMono(c.value))
      for (const l of c.lines ?? []) { check(`${path} 항목 이름`, l.label, false); check(`${path} 항목 값`, l.value, usesMono(l.value)) }
      check(`${path} 기준`, c.basis ?? '', false)
    }
  }
  assert.deepEqual(
    [...missing].map(([ch, w]) => `${ch} U+${ch.codePointAt(0)!.toString(16).toUpperCase()} (${w})`),
    [],
    '그림 글꼴에 없는 글자 — 카드 문구를 바꾸거나 scripts/build-og-fonts.mts의 보충 글자에 더한다',
  )
})

test('큰 숫자는 한 줄에 다 들어가고(줄이지 않음), 다른 줄도 폭을 넘지 않는다', () => {
  for (const path of SHARE_PREVIEW_PATHS) {
    for (const s of specsOf(path)) {
      const L = resultOgLayout(s)
      assert.equal(L.value.text, s.card.value, `${path}: 큰 숫자 '${s.card.value}'가 잘렸다`)
      assert.ok(L.value.size >= RESULT_VALUE_SIZE.min && L.value.size <= RESULT_VALUE_SIZE.max, `${path}: 글자 크기 ${L.value.size}`)
      assert.ok(!L.label.clamped && L.label.lines.join(' ') === s.card.label, `${path}: 설명 '${s.card.label}'이 잘렸다`)
      assert.equal(L.tool, s.card.tool, `${path}: 도구 이름이 잘렸다`)
      const w = measurer(500, L.value.size, 0, L.value.mono)(L.value.text)
      assert.ok(w <= (1000 - 112) * 0.975 + 0.5, `${path}: 큰 숫자 폭 ${w}`)
      assert.ok(L.lines.length <= 2)
    }
  }
})

test('그림 주소 — /og/r/<분야>/<도구>?입력값&ogv=해시, 결과가 바뀌면 해시도 바뀐다', () => {
  const a = buildShare('/tools/life/height-rank', new URLSearchParams('g=M&a=25-29&h=181'))!
  const b = buildShare('/tools/life/height-rank', new URLSearchParams('g=M&a=25-29&h=182'))!
  const ia = resultOgImage('/tools/life/height-rank', a)
  const ib = resultOgImage('/tools/life/height-rank', b)
  assert.match(ia.url, new RegExp(`^/og/r/life/height-rank\\?g=M&a=25-29&h=181&${RESULT_OG_VERSION_KEY}=[0-9a-f]{10}$`))
  assert.notEqual(ia.url.split(`${RESULT_OG_VERSION_KEY}=`)[1], ib.url.split(`${RESULT_OG_VERSION_KEY}=`)[1])
  assert.deepEqual([ia.width, ia.height], [1200, 630])
  assert.ok(ia.alt.startsWith(a.text))
})

const ctx = (cat: string, slug: string) => ({ params: Promise.resolve({ cat, slug }) })

test('/s/ — 미리보기 태그·noindex·도구 주소로 옮기는 스크립트, 못 만들면 302, 목록 밖 404', async () => {
  const res = await shareGET(new Request('https://youtil.kr/s/life/height-rank?h=181&a=25-29&g=M&utm_source=x'), ctx('life', 'height-rank'))
  assert.equal(res.status, 200)
  assert.match(res.headers.get('content-type') ?? '', /text\/html/)
  assert.equal(res.headers.get('x-robots-tag'), 'noindex')
  const html = await res.text()
  const spec = buildShare('/tools/life/height-rank', new URLSearchParams('g=M&a=25-29&h=181'))!
  assert.ok(html.includes(`<meta property="og:title" content="${spec.text}">`))
  assert.ok(html.includes('<meta name="robots" content="noindex">'))
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'))
  // og:url은 이 공유 주소 자신(입력값 포함 — 쿼리 순서는 정리된 순서), og:image는 결과 그림
  assert.ok(html.includes('<meta property="og:url" content="https://youtil.kr/s/life/height-rank?g=M&amp;a=25-29&amp;h=181">'))
  assert.match(html, /<meta property="og:image" content="https:\/\/youtil\.kr\/og\/r\/life\/height-rank\?g=M&amp;a=25-29&amp;h=181&amp;ogv=[0-9a-f]{10}">/)
  // 사람은 곧바로 같은 입력값의 도구 페이지로(추적 쿼리 등 모르는 값은 버린다). 메타 새로고침은 쓰지 않는다
  assert.ok(html.includes('location.replace("/tools/life/height-rank?g=M&a=25-29&h=181")'))
  assert.ok(!/http-equiv="refresh"/i.test(html))
  assert.ok(!/rel="canonical"/.test(html))

  // 결과를 못 만드는 쿼리 → 도구 페이지로(쿼리 그대로 — 도구가 읽을 수 있는 값만 쓴다)
  const partial = await shareGET(new Request('https://youtil.kr/s/life/height-rank?g=F'), ctx('life', 'height-rank'))
  assert.equal(partial.status, 302)
  assert.equal(partial.headers.get('location'), '/tools/life/height-rank?g=F')
  // 목록에 없는 도구
  const none = await shareGET(new Request('https://youtil.kr/s/finance/salary?a=1'), ctx('finance', 'salary'))
  assert.equal(none.status, 404)
  const weird = await shareGET(new Request('https://youtil.kr/s/..%2F..%2Fetc/passwd'), ctx('..%2F..%2Fetc', 'passwd'))
  assert.equal(weird.status, 404)
})

test('/s/ — 결과 문장·주소를 HTML에 넣을 때 이스케이프한다', async () => {
  // 출퇴근 수단 이름처럼 쉼표·괄호가 든 값, 쿼리의 따옴표·꺾쇠
  const res = await shareGET(new Request('https://youtil.kr/s/life/commute-time?t=40&g=%EC%8A%B9%EC%9A%A9%EC%B0%A8%2C%EC%8A%B9%ED%95%A9%EC%B0%A8(%EB%B2%A4)&x=%22%3E%3Cscript%3E'), ctx('life', 'commute-time'))
  assert.equal(res.status, 200)
  const html = await res.text()
  assert.ok(!html.includes('"><script>'))
  assert.equal((html.match(/<script>/g) ?? []).length, 1)
  assert.ok(html.includes('승용차·승합차로 출근하는 사람 100명 중'))
})

test('/og/r/ — PNG 한 장, 결과를 못 만들면 그 도구의 그림으로', async () => {
  const ok = await ogGET(new Request('https://youtil.kr/og/r/date/military?e=2025-06-02&s=army&ogv=abc'), ctx('date', 'military'))
  assert.equal(ok.status, 200)
  assert.equal(ok.headers.get('content-type'), 'image/png')
  const buf = Buffer.from(await ok.arrayBuffer())
  assert.equal(buf.subarray(1, 4).toString('latin1'), 'PNG')
  assert.equal(buf.readUInt32BE(16), 1200)
  assert.equal(buf.readUInt32BE(20), 630)

  const bad = await ogGET(new Request('https://youtil.kr/og/r/date/military?e=2026-02-30&s=army'), ctx('date', 'military'))
  assert.equal(bad.status, 302)
  assert.equal(bad.headers.get('location'), toolOgImage('/tools/date/military')!.url)
  const none = await ogGET(new Request('https://youtil.kr/og/r/finance/salary'), ctx('finance', 'salary'))
  assert.equal(none.status, 404)
})

test('도구 화면이 같은 함수로 공유 카드를 만든다(미리보기와 화면 이미지가 어긋나지 않게)', () => {
  const clients: Record<string, [string, string]> = {
    '/tools/cooking/ramen': ['app/tools/cooking/ramen/RamenClient.tsx', 'ramenShare('],
    '/tools/art/vocal-range': ['app/tools/art/vocal-range/VocalRangeClient.tsx', 'vocalShare('],
    '/tools/date/lunar': ['app/tools/date/lunar/LunarClient.tsx', 'lunarShare('],
    '/tools/interior/lighting': ['app/tools/interior/lighting/LightingClient.tsx', 'lightingShare('],
    '/tools/date/history-era': ['app/tools/date/history-era/HistoryEraClient.tsx', 'historyEraShare('],
    '/tools/dev/network-test': ['app/tools/dev/network-test/NetworkTestClient.tsx', 'networkShare('],
    '/tools/life/height-rank': ['app/tools/life/height-rank/HeightRankClient.tsx', 'heightRankShare('],
    '/tools/sports/fitness-rank': ['app/tools/sports/fitness-rank/FitnessRankClient.tsx', 'fitnessRankShare('],
    '/tools/life/marriage-age': ['app/tools/life/marriage-age/MarriageAgeClient.tsx', 'marriageAgeShare('],
    '/tools/life/commute-time': ['app/tools/life/commute-time/CommuteTimeClient.tsx', 'commuteShare('],
    '/tools/finance/historical-money': ['app/tools/finance/historical-money/HistoricalMoneyClient.tsx', 'historicalMoneyShare('],
    '/tools/date/military': ['app/tools/date/military/MilitaryClient.tsx', 'militaryShare('],
    '/tools/art/hieroglyph': ['app/tools/art/hieroglyph/HieroglyphClient.tsx', 'hieroglyphShare('],
  }
  assert.deepEqual(Object.keys(clients).sort(), [...SHARE_PREVIEW_PATHS].sort())
  for (const [path, [file, fn]] of Object.entries(clients)) {
    const src = readFileSync(new URL(file, root), 'utf8')
    assert.ok(src.includes(fn), `${file}: ${fn}…)로 공유 값을 만들어야 한다`)
    assert.ok(src.includes(`path="${path}"`), `${file}: ShareResult path`)
    // 카드를 화면에서 따로 적지 않는다(전역일만 D-day를 덧붙인다)
    if (!path.endsWith('/military')) assert.ok(!/<ShareResult[^>]*\bcard=\{\{/.test(src), `${file}: 카드를 손으로 적지 말고 ${fn}…)를 쓴다`)
  }
})
