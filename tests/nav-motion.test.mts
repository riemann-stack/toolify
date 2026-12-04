/* tests/nav-motion.test.mts — 화면 전환(2026-12): 링크를 눌러 바뀐 화면만 움직이고, 목록 카드의 도구 아이콘이 제목 아이콘으로 날아간다.
   ─ 전환 이름(ti-<분야>_<도구>)이 모든 도구에서 올바른 CSS 이름이고 서로 겹치지 않는지
   ─ <ViewTransition>은 아이콘이 날아갈 때만 그린다(React는 <ViewTransition>이 들어오는 전환 커밋마다 startViewTransition을 부른다 —
     늘 그려 두면 다른 이동도 글꼴을 기다리며 화면이 멈출 수 있다). 새 화면 제목 아이콘은 NavMotion이 선택자로 찾는다
   ─ 움직이는 것은 opacity·translate뿐, 값은 globals.css 토큰 */
import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { allTools } from '../lib/tools'
import { NAV_INTENT_TTL, TOOL_PATH_RE, clearNavIntent, morphName, readNavIntent, setNavIntent } from '../lib/navMotion'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const noComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

test('모든 도구 경로가 도구 경로 모양이고, 전환 이름이 올바른 CSS 이름이며 서로 다르다', () => {
  const bad = allTools.filter(t => !TOOL_PATH_RE.test(t.href)).map(t => t.href)
  assert.deepEqual(bad, [], '도구 경로 모양(/tools/<분야>/<도구>)이 아니면 아이콘이 날아가지 않는다')
  const names = new Map<string, string>()
  for (const t of allTools) {
    const n = morphName(t.href)
    assert.match(n, /^ti-[a-z0-9-]+_[a-z0-9-]+$/, `${t.href} → ${n}`)
    assert.ok(!names.has(n), `${n}: ${names.get(n)} · ${t.href}`)
    names.set(n, t.href)
  }
  assert.equal(morphName('/tools/finance/4-insurance'), 'ti-finance_4-insurance')
})

test('누른 의도는 읽을 때까지 남고, 4초가 지나면 저절로 지워진다', () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    clearNavIntent()
    assert.equal(readNavIntent(), null)
    setNavIntent({ kind: 'morph', to: '/tools/finance/salary' })
    assert.deepEqual(readNavIntent(), { kind: 'morph', to: '/tools/finance/salary' })
    mock.timers.tick(NAV_INTENT_TTL - 1)
    assert.ok(readNavIntent())
    // 새로 누르면 시간이 다시 시작된다
    setNavIntent({ kind: 'page', to: '/tools' })
    mock.timers.tick(NAV_INTENT_TTL - 1)
    assert.deepEqual(readNavIntent(), { kind: 'page', to: '/tools' })
    mock.timers.tick(1)
    assert.equal(readNavIntent(), null)
  } finally {
    clearNavIntent()
    mock.timers.reset()
  }
})

test('아이콘이 날아갈 때만 빈 <ViewTransition>을 그린다 — 경로마다 새로 들어오고, 나갈 때는 전환을 시작하지 않는다', () => {
  const nm = noComments(read('components/NavMotion.tsx'))
  const iOff = nm.indexOf("if (it === null || it.kind !== 'morph' || it.to !== pathname) return null")
  const iVt = nm.indexOf('<ViewTransition')
  assert.ok(iOff > 0 && iVt > iOff, 'morph가 아니면 <ViewTransition> 없이 null')
  assert.match(nm, /<ViewTransition key=\{pathname\} enter="[\w-]+" default="none">/)
  // 표지 안은 보이지 않는 빈 요소 하나 — 찍히는 그림이 없다
  assert.match(nm, /<span hidden \/>\s*<\/ViewTransition>/)
})

test('새 화면 제목 아이콘을 찾는 선택자가 모든 도구 페이지 모양과 맞는다(h1 바로 안의 ToolIconBadge → .ui-toolIc 타일)', () => {
  const nm = noComments(read('components/NavMotion.tsx'))
  assert.match(nm, /const TARGET = 'main h1 \.ui-toolIc'/)
  assert.match(read('app/layout.tsx'), /<main>\{children\}<\/main>/)
  assert.match(noComments(read('components/ToolIconBadge.tsx')), /if \(href\) return <ToolIconTile href=\{href\} size="lg" \/>/)
  // 레이아웃 효과에서 그 타일에 이름을 붙인다(카드 타일과 같은 함수·같은 이름)
  assert.match(nm, /if \(it\.kind === 'morph'\) \{\s*const tile = document\.querySelector<HTMLElement>\(TARGET\)\s*if \(tile\) \{\s*const name = morphName\(it\.to\)\s*markTile\(tile, name\)/)
  assert.match(nm, /afterTransition\(/, '전환이 끝나면 제목 아이콘 이름을 뗀다')
  const bad: string[] = []
  for (const t of allTools) {
    const src = read(`app${t.href}/page.tsx`)
    const m = src.match(/<h1\b[^>]*>\s*<ToolIconBadge href="([^"]+)" \/>/)
    if (!m || m[1] !== t.href) bad.push(t.href)
  }
  assert.deepEqual(bad, [], '제목 h1 맨 앞에 자기 경로의 ToolIconBadge')
})

test('<ViewTransition>은 NavMotion 한 곳에서만 쓴다', () => {
  const hits: string[] = []
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f)
      if (statSync(p).isDirectory()) { if (f !== 'node_modules' && !f.startsWith('.')) walk(p); continue }
      if (/\.tsx?$/.test(f) && /<ViewTransition\b/.test(noComments(readFileSync(p, 'utf8')))) hits.push(p)
    }
  }
  for (const d of ['app', 'components', 'lib']) walk(new URL(`../${d}`, import.meta.url).pathname)
  assert.deepEqual(hits.map(h => h.replace(/^.*?\/(app|components|lib)\//, '$1/')), ['components/NavMotion.tsx'])
})

test('NavMotion: 레이아웃에 있고, <main>만 opacity·translate로 움직이며 값은 토큰에서 읽는다', () => {
  const layout = noComments(read('app/layout.tsx'))
  assert.match(layout, /<NavMotion \/>/)
  const nm = noComments(read('components/NavMotion.tsx'))
  const call = nm.slice(nm.indexOf('main.animate('), nm.indexOf('duration:'))
  assert.ok(call.length > 20, 'main.animate( 호출')
  const keys = [...call.matchAll(/\{([^{}]*)\}/g)].flatMap(m => [...m[1].matchAll(/(\w+):/g)].map(k => k[1]))
  assert.ok(keys.length >= 2)
  assert.deepEqual([...new Set(keys)].sort(), ['opacity', 'translate'], '움직이는 것은 opacity·translate뿐')
  const css = read('app/globals.css')
  for (const t of nm.matchAll(/token(?:Ms)?\('(--[\w-]+)'/g)) {
    assert.match(css, new RegExp(`${t[1]}:\\s*[^;]+;`), `${t[1]} 토큰이 globals.css에 있다`)
  }
  assert.match(nm, /document\.addEventListener\('click', onClick, true\)/, '캡처 단계 — Link가 이동을 시작하기 전에 적는다')
  assert.match(nm, /addEventListener\('popstate'/, '뒤로·앞으로 가기면 의도를 지운다')
  assert.match(nm, /prefers-reduced-motion: reduce/)
  assert.match(nm, /\.ui-toolIc/, '카드의 도구 아이콘 타일(.ui-toolIc)을 찾는다')
})

test('카드 타일은 .ui-toolIc, 눌러서 닫히는 목록은 data-morph="off"', () => {
  assert.match(read('components/ToolIcon.tsx'), /'ui-toolIc'/)
  assert.match(read('components/HomeSearch.tsx'), /id="home-q-list"[^>]*data-morph="off"/)
})

test('globals.css: 전환 중 누르기 허용 · 바탕 겹침 없음 · 아이콘 스프링 · 동작 줄이기', () => {
  const css = read('app/globals.css')
  assert.match(css, /::view-transition \{ pointer-events: none; \}/)
  assert.match(css, /::view-transition-old\(root\),\s*::view-transition-new\(root\) \{ animation: none; \}/)
  const g = css.match(/::view-transition-group\(\.tool-morph\) \{([^}]*)\}/)
  assert.ok(g, 'tool-morph 그룹 규칙')
  assert.match(g[1], /var\(--motion-spring-small-duration\)/)
  assert.match(g[1], /var\(--motion-spring-small-easing\)/)
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*::view-transition-group\(\.tool-morph\) \{ animation-duration: 0s; \}/)
})
