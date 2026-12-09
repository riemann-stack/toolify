/* 가족 호칭 계산기(2026-12-09) — 관계 표·호칭 검색·가계도 배치 검산
   ─ 표: 전이 대상·성별·검색어 표가 모두 있는 관계를 가리키는지, 모든 관계가 어느 성별로든 닿는지
   ─ 가계도(화면 폭 맞춤): 5단계까지 닿는 모든 경로에서 선이 이웃 칸끼리만 곧게 이어지는지(부모·자녀 = 세로, 형제·부부 = 가로),
     칸이 겹치지 않는지, 4칸을 넘지 않는지(360px에서 칸 폭 ≥ 67px), 칸의 세대가 관계 표의 generation과 같은지
   ─ 호칭 검색: '매형'·'외삼촌'·'사돈총각'처럼 실제로 넣는 말이 그 관계를 맨 앞에 내는지, 찾은 경로를 따라가면 그 관계인지 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  NODES, TRANSITIONS, SEX, SEARCH_TERMS, PRESETS, MAX_DEPTH,
  resolvePath, allowedSteps, pick, treeName, treeNameBreak, treeLayout, callTerms, cleanQuery,
  searchKin, describeNode, shortestPaths, kinshipQuickAnswer, pathText,
  type Gender, type StepId,
} from '../app/tools/life/kinship/kinshipData'

const GENDERS: Gender[] = ['male', 'female']

/** 성별마다 5단계까지 닿는 모든 경로 */
function allPaths(g: Gender): StepId[][] {
  const out: StepId[][] = []
  const walk = (steps: StepId[]) => {
    for (const st of allowedSteps(steps, g)) {
      const next = [...steps, st]
      out.push(next)
      walk(next)
    }
  }
  walk([])
  return out
}
const PATHS: Record<Gender, StepId[][]> = { male: allPaths('male'), female: allPaths('female') }

test('관계 표 — 전이·성별·검색어가 있는 관계만 가리킨다', () => {
  for (const [from, tos] of Object.entries(TRANSITIONS)) {
    assert.ok(NODES[from], `전이 출발 ${from} 없음`)
    for (const [step, to] of Object.entries(tos)) assert.ok(NODES[to!], `${from} --${step}--> ${to} 없음`)
  }
  for (const id of Object.keys(NODES)) {
    assert.equal(NODES[id].id, id, `${id}: id 불일치`)
    assert.ok(id in SEX, `${id}: SEX(성별) 없음`)
  }
  for (const id of Object.keys(SEARCH_TERMS)) assert.ok(NODES[id], `검색어 표 ${id} 없음`)
})

test('관계 표 — 모든 관계가 닿고, 호칭·역방향·나이 갈림이 두 성별 모두 비어 있지 않다', () => {
  for (const id of Object.keys(NODES)) {
    if (id === 'me') continue
    const reach = GENDERS.filter((g) => shortestPaths(g).has(id))
    assert.ok(reach.length > 0, `${id}: 어느 성별로도 닿지 않음`)
    for (const g of reach) {
      const n = NODES[id]
      assert.ok(pick(n.call, g).trim(), `${id}/${g}: 호칭 비어 있음`)
      assert.ok(pick(n.reverse, g).trim(), `${id}/${g}: 역방향 비어 있음`)
      if (n.ageVariant) {
        assert.ok(pick(n.ageVariant.older, g).trim() && pick(n.ageVariant.younger, g).trim(), `${id}/${g}: 나이 갈림 비어 있음`)
      }
    }
    /* 성별 전용 검색어(m·f)는 그 성별로 닿는 관계에만 — 아니면 색인에 안 들어가 찾지 못한다 */
    const t = SEARCH_TERMS[id]
    if (t?.m?.length) assert.ok(shortestPaths('male').has(id), `${id}: 남성 화자 검색어가 있는데 남성으로 닿지 않음`)
    if (t?.f?.length) assert.ok(shortestPaths('female').has(id), `${id}: 여성 화자 검색어가 있는데 여성으로 닿지 않음`)
  }
})

test('가계도 칸 줄바꿈 자리 — 다섯 글자 넘는 한 낱말은 앞말·뒷말 사이에서만', () => {
  assert.equal(treeNameBreak('시아주버니'), '시\u200B아주버니')
  assert.equal(treeNameBreak('작은할아버지'), '작은\u200B할아버지')
  assert.equal(treeNameBreak('외증조할아버지'), '외증조\u200B할아버지')
  assert.equal(treeNameBreak('손위 동서'), '손위 동서') // 띄어쓰기가 있으면 그 자리에서
  assert.equal(treeNameBreak('외삼촌'), '외삼촌')
  /* 넣은 자리를 빼면 원래 이름 그대로 */
  for (const id of Object.keys(NODES)) for (const g of GENDERS) {
    const n = treeName(NODES[id], g)
    assert.equal(treeNameBreak(n).replace(/\u200B/g, ''), n)
  }
})

test('가계도 칸 이름 — 괄호 없이 짧게(7글자 이하)', () => {
  for (const id of Object.keys(NODES)) {
    for (const g of GENDERS) {
      const name = treeName(NODES[id], g)
      assert.ok(name.length > 0 && name.length <= 7, `${id}/${g}: 칸 이름 '${name}'`)
      assert.ok(!/[()]/.test(name), `${id}/${g}: 칸 이름에 괄호 '${name}'`)
    }
  }
})

test('가계도 배치 — 모든 경로에서 선은 이웃 칸끼리 곧게, 칸은 겹치지 않고 4칸 이하, 세대는 표와 같다', () => {
  let n = 0
  let maxCols = 0
  for (const g of GENDERS) {
    for (const steps of PATHS[g]) {
      const r = resolvePath(steps, g)
      assert.equal(r.blockedAt, null)
      const L = treeLayout(r.trail, steps)
      const where = `${g} ${pathText(steps, g)}`
      assert.equal(L.cells.length, steps.length + 1, where)
      assert.equal(L.links.length, steps.length, where)
      const seen = new Set<string>()
      for (const c of L.cells) {
        const key = `${c.col},${c.gen}`
        assert.ok(!seen.has(key), `${where}: 칸 겹침 ${key}`)
        seen.add(key)
        assert.equal(c.gen, NODES[c.id].generation, `${where}: ${c.id} 세대 ${c.gen} ≠ 표 ${NODES[c.id].generation}`)
        assert.ok(c.col >= 0 && c.col < L.cols, where)
        assert.ok(L.genTop - c.gen >= 0 && L.genTop - c.gen < L.rows, where)
      }
      for (const k of L.links) {
        const a = L.cells[k.a], b = L.cells[k.b]
        const dc = b.col - a.col, dg = b.gen - a.gen
        assert.equal(Math.abs(dc) + Math.abs(dg), 1, `${where}: ${a.id}→${b.id} 선이 이웃 칸이 아님`)
        if (k.kind === 'parent') assert.equal(dc, 0, `${where}: 부모·자녀 선이 세로가 아님`)
        else assert.equal(dg, 0, `${where}: 형제·부부 선이 가로가 아님`)
      }
      assert.ok(L.cols <= 4, `${where}: ${L.cols}칸`)
      maxCols = Math.max(maxCols, L.cols)
      n++
    }
  }
  assert.ok(n > 500, `경로 ${n}개 — 너무 적음`)
  assert.equal(maxCols, 4)
})

test('자주 찾는 관계 — 모두 막힘 없이 열린다', () => {
  for (const p of PRESETS) {
    const r = resolvePath(p.steps, p.gender ?? 'male')
    assert.equal(r.blockedAt, null, p.label)
    assert.ok(r.node && r.node.id !== 'me', p.label)
  }
  /* 새로 넣은 관계 몇 가지 — 경로 → 관계 */
  assert.equal(resolvePath(['OB', 'W', 'F'], 'male').node?.id, 'sajang')
  assert.equal(resolvePath(['H', 'F', 'F'], 'female').node?.id, 'sgF')
  assert.equal(resolvePath(['W', 'YB', 'D'], 'male').node?.id, 'wNephewB')
  assert.equal(resolvePath(['F', 'OB', 'S', 'W'], 'female').node?.id, 'cousinPW')
  assert.equal(resolvePath(['YB', 'S', 'W'], 'male').node?.id, 'nephewBW')
  /* 바로 앞 사람으로 되돌아가는 단계(아버지의 아내의 남편 = 아버지)는 막는다 — 같은 사람이 두 번 그려지고 칸이 5개가 된다 */
  assert.equal(resolvePath(['F', 'W', 'H'], 'male').blockedAt, 2)
  assert.ok(!allowedSteps(['F', 'W'], 'male').includes('H'))
  assert.equal(resolvePath(['M', 'H'], 'female').node?.id, 'father') // 어머니의 남편은 그대로 아버지
})

test('호칭 검색어 뽑기 — 괄호 설명은 빼고, 낱말 앞 괄호는 붙인다', () => {
  assert.deepEqual(callTerms('도련님(미혼)·서방님(기혼)'), ['도련님', '서방님'])
  assert.deepEqual(callTerms('(새)언니·올케'), ['새언니', '올케'])
  assert.deepEqual(callTerms('장인어른 (아버님)'), ['장인어른'])
  assert.deepEqual(callTerms('이름 (조카)'), [])
  assert.equal(cleanQuery(' 매형 호칭? '), '매형')
  assert.equal(cleanQuery('외 삼촌'), '외삼촌')
})

test('호칭 검색 — 실제로 넣는 말이 그 관계를 맨 앞에 낸다', () => {
  const top = (q: string, g: Gender = 'male') => searchKin(q, g)[0]
  const cases: [string, Gender, string[]][] = [
    ['매형', 'male', ['osisH']],
    ['형부', 'female', ['osisH']],
    ['형부', 'male', ['osisH']], // 남성 화자로 찾아도 — 여성 화자 말이라고 알려 준다
    ['외삼촌', 'male', ['uncleM']],
    ['큰아버지', 'female', ['uncleO']],
    ['고모부', 'male', ['auntPH']],
    ['외할머니', 'male', ['gmM']],
    ['당숙', 'male', ['dangsuk']],
    ['형수', 'male', ['obroW']],
    ['올케', 'female', ['obroW', 'ybroW']],
    ['도련님', 'female', ['sYB']],
    ['아가씨', 'female', ['sYS']],
    ['처제', 'male', ['wYS']],
    ['처남댁', 'male', ['wOBW', 'wYBW']],
    ['동서', 'male', ['wOSH', 'wYSH']],
    ['동서', 'female', ['sOBW', 'sYBW']],
    ['사장어른', 'male', ['sajang']],
    ['사돈총각', 'female', ['sadonSibM', 'sadonKidM']],
    ['사돈처녀', 'male', ['sadonSibF', 'sadonKidF']],
    ['시조카', 'female', ['sNephewO', 'sNephewY', 'sNephewS']],
    ['처조카', 'male', ['wNephewB', 'wNephewS']],
    ['조카며느리', 'male', ['nephewBW', 'nephewSW']],
    ['조카사위', 'female', ['nieceBH', 'nieceSH']],
    ['손자며느리', 'male', ['grandsonW']],
    ['이모할머니', 'male', ['imoHalmP', 'imoHalmM']],
    ['시할머니', 'female', ['sgM']],
    ['외숙모', 'male', ['uncleMW']],
  ]
  for (const [q, g, ids] of cases) {
    const h = top(q, g)
    assert.ok(h, `「${q}」 결과 없음`)
    assert.ok(ids.includes(h.id), `「${q}」(${g}) 맨 앞이 ${h.id} — 기대 ${ids.join('/')}`)
    assert.equal(h.rank, 0, `「${q}」 맨 앞이 정확히 맞지 않음`)
  }
  assert.deepEqual(top('형부', 'male').genders, ['female'])
  assert.deepEqual(searchKin('없는호칭말'), [])
  assert.deepEqual(searchKin('  '), [])
})

test('호칭 검색 — 찾은 경로를 따라가면 그 관계, 검색어 표의 말은 모두 찾힌다', () => {
  for (const [id, t] of Object.entries(SEARCH_TERMS)) {
    for (const [words, gs] of [[t.b, GENDERS], [t.m, ['male']], [t.f, ['female']]] as const) {
      for (const w of words ?? []) {
        for (const g of gs as readonly Gender[]) {
          if (!shortestPaths(g).has(id)) continue
          const hit = searchKin(w, g, 200).find((h) => h.id === id)
          assert.ok(hit, `「${w}」로 ${id}(${g})를 못 찾음`)
          assert.equal(hit.rank, 0, `「${w}」 → ${id} 정확히 맞지 않음`)
        }
      }
    }
  }
  for (const q of ['매형', '형', '삼촌', '사돈', '서방', '아버님', '조카', '처', '시']) {
    for (const g of GENDERS) {
      for (const h of searchKin(q, g, 200)) {
        for (const hg of h.genders) {
          const r = resolvePath(h.steps[hg]!, hg)
          assert.equal(r.node?.id, h.id, `「${q}」 ${h.id}: ${hg} 경로가 다른 관계로 감`)
        }
      }
    }
  }
})

test('관계 설명 — 한 자리만 다른 경로는 합친다', () => {
  assert.equal(describeNode('uncleM', 'male'), '어머니의 오빠·남동생')
  assert.equal(describeNode('osisH', 'male'), '누나의 남편')
  assert.equal(describeNode('osisH', 'female'), '언니의 남편')
  assert.equal(describeNode('dangsuk', 'male'), '아버지의 사촌 형제')
})

test('한 줄 답 — 당숙 5촌, 계산기와 같은 값', () => {
  const qa = kinshipQuickAnswer()
  const dang = resolvePath(['F', 'F', 'OB', 'S'], 'male').node!
  assert.equal(qa.em, '당숙')
  assert.ok(qa.a.includes(qa.em!), 'em이 답에 없음')
  assert.ok(qa.a.includes(`${dang.chon}촌`) && dang.chon === 5)
  assert.ok(qa.a.includes('「당숙」이나 「아저씨」'))
  assert.ok(qa.short.length <= 34)
  assert.ok(MAX_DEPTH >= 5)
})
