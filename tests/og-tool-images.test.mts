/* 도구별 공유 미리보기 이미지(app/og/tools/[cat]/[slug] → lib/toolOgCard.ts, 주소·버전은 lib/toolOgImage.ts).
   ─ 레지스트리의 도구가 모두 그림을 갖고, 도구 페이지 메타데이터·구조화 데이터가 그 주소(?v=)를 쓰는지
   ─ 그리는 글꼴(assets/og-fonts)이 이름·설명의 모든 글자를 갖는지 — 새 글자가 빠지면 npx tsx scripts/build-og-fonts.mts
   ─ 줄 나누기(마침표가 혼자 다음 줄로 가지 않음, 두 줄을 넘으면 '…')와 실제 PNG 한 장 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { categories, allTools } from '../lib/tools'
import { fontCodePoints } from '../lib/fontTables'
import { TOOL_OG_FIXED, TOOL_OG_SIZE, toolOgImage, toolOgParams, toolOgSpec } from '../lib/toolOgImage'
import { OG_FONT_DIR, OG_FONT_FILES, breakLines, renderToolOg, toolOgLayout } from '../lib/toolOgCard'
import { buildMetadata } from '../lib/seo'
import { OG_IMAGE } from '../lib/ogImage'

const root = new URL('../', import.meta.url)

test('레지스트리의 도구마다 그림 경로가 하나씩 있다', () => {
  const params = toolOgParams()
  assert.equal(params.length, allTools.length)
  assert.equal(new Set(params.map(p => `${p.cat}/${p.slug}`)).size, allTools.length)
  for (const t of allTools) {
    const s = toolOgSpec(t.href)
    assert.ok(s, `${t.href}: 그릴 값이 없다(경로가 /tools/<분야>/<slug> 모양이어야 함)`)
    assert.ok(params.some(p => `/tools/${p.cat}/${p.slug}` === t.href), t.href)
  }
  assert.ok(existsSync(new URL('app/og/tools/[cat]/[slug]/route.ts', root)))
})

test('주소는 /og/tools/<분야>/<slug>?v=해시 — 이름·설명이 바뀌면 해시도 바뀐다', () => {
  const img = toolOgImage('/tools/finance/salary')!
  assert.match(img.url, /^\/og\/tools\/finance\/salary\?v=[0-9a-f]{10}$/)
  assert.deepEqual([img.width, img.height], [TOOL_OG_SIZE.width, TOOL_OG_SIZE.height])
  assert.ok(img.alt.includes('연봉 실수령액 계산기'))
  // 도구가 아닌 경로·분야 첫 화면은 사이트 기본 그림
  assert.equal(toolOgImage('/tools/finance'), null)
  assert.equal(toolOgImage('/guides/salary-raise'), null)
  assert.equal(toolOgImage('/tools/finance/no-such-tool'), null)
  const urls = new Set(allTools.map(t => toolOgImage(t.href)!.url.split('?v=')[1]))
  assert.equal(urls.size, allTools.length, '도구마다 해시가 다르다')
})

test('도구 페이지 메타데이터(og·twitter)는 도구별 그림, 그 밖은 사이트 기본 그림', () => {
  const tool = buildMetadata({ path: '/tools/cooking/ramen', title: '라면 물양 계산기', description: 'x' })
  const url = toolOgImage('/tools/cooking/ramen')!.url
  assert.equal((tool.openGraph?.images as { url: string }[])[0].url, url)
  assert.equal((tool.twitter?.images as { url: string }[])[0].url, url)
  const page = buildMetadata({ path: '/about', title: '소개', description: 'x' })
  assert.equal((page.openGraph?.images as { url: string }[])[0].url, OG_IMAGE.url)
})

test('구조화 데이터(WebApplication)에도 같은 그림을 단다', () => {
  const src = readFileSync(new URL('lib/toolMeta.ts', root), 'utf8')
  assert.match(src, /toolOgImage\(m\.slug\)/)
  assert.match(src, /image: `\$\{SITE\}\$\{og\.url\}`/)
})

test('글꼴이 이름·설명·분야 이름의 모든 글자를 그린다(빠지면 npx tsx scripts/build-og-fonts.mts)', () => {
  const sets = new Map<number, Set<number>[]>([[500, []], [700, []]])
  for (const f of OG_FONT_FILES) {
    const p = `${OG_FONT_DIR}/${f.file}`
    if (f.name === 'Mono' || !existsSync(p)) continue
    sets.get(f.weight)!.push(fontCodePoints(readFileSync(p)))
  }
  const has = (cp: number) => [...sets.values()].flat().some(s => s.has(cp))
  const missing = new Map<string, string>()
  const check = (text: string, where: string) => {
    for (const ch of text) if (!/\s/.test(ch) && !has(ch.codePointAt(0)!)) missing.set(ch, where)
  }
  for (const c of categories) {
    check(c.name, `분야 ${c.id}`)
    for (const t of c.tools) { check(t.name, t.href); check(t.desc, t.href) }
  }
  check(TOOL_OG_FIXED.brand + TOOL_OG_FIXED.tagline + '…', '고정 문구')
  assert.equal(missing.size, 0, [...missing].map(([ch, w]) => `${ch} U+${ch.codePointAt(0)!.toString(16).toUpperCase()} (${w})`).join(', '))
  // 이름·설명은 Plex 원본이 주 글꼴(보충 글꼴은 몇 글자뿐)
  const plexBold = fontCodePoints(readFileSync(`${OG_FONT_DIR}/IBMPlexSansKR-Bold.woff`))
  assert.ok(plexBold.has('계'.codePointAt(0)!) && plexBold.size > 11000)
})

test('줄 나누기 — 띄어쓰기에서 나누고 문장 부호를 혼자 보내지 않으며, 넘치면 …', () => {
  const m = (s: string) => Array.from(s).length * 10 // 글자 하나 10px
  // 마침표는 앞 낱말에 붙어 함께 넘어간다(이미지 생성기의 keep-all은 '.'만 다음 줄로 보낸다)
  assert.deepEqual(breakLines('가나다 라마바 사아자.', m, 70, 2).lines, ['가나다 라마바', '사아자.'])
  // 두 줄을 넘으면 마지막 줄을 낱말 단위로 줄이고 …
  assert.deepEqual(breakLines('가나다 라마바 사아자 차카타 파하.', m, 70, 2), { lines: ['가나다 라마바', '사아자…'], clamped: true })
  // 한 줄에 다 들어가면 그대로
  assert.deepEqual(breakLines('짧은 글.', m, 200, 2), { lines: ['짧은 글.'], clamped: false })
  // 두 줄인데 마지막 줄이 짧으면 띄어쓰기 위치를 다시 골라 맞춘다
  assert.deepEqual(breakLines('가나 다라 마바 사아 자차', m, 120, 2).lines, ['가나 다라', '마바 사아 자차'])
  for (const t of allTools) {
    const L = toolOgLayout(toolOgSpec(t.href)!)
    assert.ok(L.name.lines.length >= 1 && L.name.lines.length <= 2, t.href)
    assert.ok(L.desc.lines.length >= 1 && L.desc.lines.length <= 2, t.href)
    for (const line of [...L.name.lines, ...L.desc.lines]) assert.doesNotMatch(line, /^[.,·)!?]/, `${t.href}: 줄이 문장 부호로 시작 — ${line}`)
  }
})

test('그림 코드에 색을 적지 않는다(토큰 → lib/toolOgImage)', () => {
  const src = readFileSync(new URL('lib/toolOgCard.ts', root), 'utf8')
  assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b/)
  assert.doesNotMatch(src, /rgba?\(/)
})

test('PNG 한 장을 실제로 그린다(1200×630)', async () => {
  const res = renderToolOg('/tools/finance/dsr')
  assert.equal(res.headers.get('content-type'), 'image/png')
  const png = Buffer.from(await res.arrayBuffer())
  assert.equal(png.subarray(1, 4).toString('latin1'), 'PNG')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
  assert.ok(png.length < 300_000, `너무 큼: ${png.length} bytes`)
  assert.equal(renderToolOg('/tools/finance/no-such-tool').status, 404)
})
