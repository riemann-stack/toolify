/* 우리 집 가계도 만들기(2026-12-09) — 데이터·호칭·배치 검산
   ─ 호칭: 예시 가족의 칸 이름이 가족 호칭 계산기와 같은 호칭인지(큰아버지·고모부·이종사촌…)
   ─ 배치: 가족을 무작위로 수백 번 더하고 지우고 순서를 바꿔도 — 모든 사람이 어느 보기에든 그려지고,
     한 줄(세대)에서 칸이 겹치지 않고, 부부는 늘 붙어 있고, 같은 높이의 자녀 가로선끼리 겹치지 않는지
   ─ 저장: 저장한 JSON을 다시 읽으면 같은 나무, 망가진 JSON은 null */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  defaultTree, sampleTree, indexTree, generations, kinInfo, listViews, layoutView, viewPeople,
  addOptions, addRelative, updatePerson, moveSibling, removalSet, removePerson, setMySex,
  parseTree, checkStructure, isPristine, yearsText, ADD_KINDS, setSex, canChangeSex, cleanTitle, TITLE_MAX,
  BOX_W, BOX_H, COUPLE_GAP, SIB_GAP, ROW, MAX_PEOPLE,
  type FamilyTree, type AddKind,
} from '../app/tools/life/family-tree/familyTreeData'

const labelsOf = (t: FamilyTree) => {
  const k = kinInfo(t, indexTree(t))
  return Object.fromEntries(Object.keys(t.people).map((id) => [id, k.get(id)?.label]))
}

/** 한 보기의 그림이 바른지 — 겹침·부부·가로선 */
function assertLayout(t: FamilyTree, ctx: string) {
  const ix = indexTree(t)
  const views = listViews(t, ix)
  const covered = new Set<string>()
  for (const v of views) {
    const L = layoutView(t, ix, v, views)
    const ppl = new Set(viewPeople(t, ix, v))
    assert.equal(L.boxes.length, ppl.size, `${ctx} ${v.label}: 칸 수 ${L.boxes.length} ≠ 사람 수 ${ppl.size}`)
    for (const b of L.boxes) { assert.ok(ppl.has(b.pid), `${ctx}: ${b.pid}가 보기 밖`); covered.add(b.pid) }
    // 한 줄에서 칸이 겹치지 않는다(반올림 1px 허용)
    const rows = new Map<number, number[]>()
    for (const b of L.boxes) rows.set(b.y, [...(rows.get(b.y) ?? []), b.x])
    for (const [y, xs] of rows) {
      xs.sort((a, b) => a - b)
      for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= BOX_W + Math.min(SIB_GAP, COUPLE_GAP) - 1, `${ctx} ${v.label}: y=${y}에서 칸 겹침 ${xs[i - 1]}·${xs[i]}`)
    }
    // 세대 = 줄
    const gens = generations(t, ix)
    const top = Math.min(...L.boxes.map((b) => b.y))
    const gMax = Math.max(...L.boxes.map((b) => gens.get(b.pid)!))
    for (const b of L.boxes) assert.equal(b.y - top, (gMax - gens.get(b.pid)!) * ROW, `${ctx}: ${b.pid} 세대 줄 어긋남`)
    // 부부는 이중선 자리만큼 붙어 있다
    for (const c of L.couples) assert.equal(c.x2 - c.x1, COUPLE_GAP, `${ctx} ${v.label}: 부부 사이 ${c.x2 - c.x1}px`)
    // 같은 높이의 자녀 가로선끼리 겹치지 않고, 내려오는 선·자녀가 가로선 안에 있다
    const byY = new Map<number, [number, number][]>()
    for (const f of L.families) {
      for (const k of f.kids) assert.ok(k.x >= f.x1 - 0.5 && k.x <= f.x2 + 0.5, `${ctx}: 자녀 선이 가로선 밖`)
      if (f.drop) assert.ok(f.drop.x >= f.x1 - 0.5 && f.drop.x <= f.x2 + 0.5 && f.drop.y < f.busY, `${ctx}: 부모 선이 가로선 밖`)
      byY.set(f.busY, [...(byY.get(f.busY) ?? []), [f.x1, f.x2]])
    }
    for (const [y, segs] of byY) {
      segs.sort((a, b) => a[0] - b[0])
      for (let i = 1; i < segs.length; i++) assert.ok(segs[i][0] > segs[i - 1][1], `${ctx} ${v.label}: y=${y} 가로선 겹침 ${JSON.stringify(segs)}`)
    }
    assert.ok(L.width > 0 && L.height >= BOX_H)
  }
  assert.equal(covered.size, Object.keys(t.people).length, `${ctx}: 어느 보기에도 없는 사람`)
}

test('처음 화면 — 나·부모·친가·외가 조부모 7칸, 친가·외가 한 장', () => {
  const t = defaultTree()
  assert.ok(checkStructure(t))
  assert.ok(isPristine(t))
  const L = labelsOf(t)
  assert.deepEqual([L.me, L.p1, L.p2, L.p3, L.p4, L.p5, L.p6], ['나', '아버지', '어머니', '할아버지', '할머니', '외할아버지', '외할머니'])
  const views = listViews(t, indexTree(t))
  assert.equal(views[0].label, '친가·외가')
  assertLayout(t, '처음')
  // 친가 조부모는 왼쪽, 외가 조부모는 오른쪽
  const lay = layoutView(t, indexTree(t), views[0])
  const x = (id: string) => lay.boxes.find((b) => b.pid === id)!.x
  assert.ok(x('p3') < x('p4') && x('p4') < x('p5') && x('p5') < x('p6'))
  assert.ok(x('p1') < x('p2'))
})

test('예시 가족 — 칸 이름이 가족 호칭 계산기 호칭', () => {
  const t = sampleTree()
  assert.ok(checkStructure(t))
  assert.ok(!isPristine(t))
  const L = labelsOf(t)
  assert.equal(L.p7, '큰아버지')   // 아버지의 형
  assert.equal(L.p8, '큰어머니')
  assert.equal(L.p9, '고모')
  assert.equal(L.p10, '고모부')
  assert.equal(L.p11, '이모')
  assert.equal(L.p12, '외삼촌')
  assert.equal(L.p13, '사촌')
  assert.equal(L.p14, '고종사촌')
  assert.equal(L.p15, '여동생')
  assert.equal(L.p16, '아내')
  assert.equal(L.p17, '딸')
  assertLayout(t, '예시')
  // 여성 화자면 형제 호칭이 바뀐다(오빠·언니)
  const f = setMySex(t, 'f')
  assert.equal(labelsOf(f).p16, '남편')
  assert.equal(f.people.p16.sex, 'm')
  assert.equal(f.unions.u6.h, 'p16')
  assert.equal(f.unions.u6.w, 'me')
  assertLayout(f, '예시·여성')
})

test('호칭 — 표에 없는 경로는 앞사람 호칭에 이어 붙이고, 혈족이면 촌수', () => {
  let t = sampleTree()
  // 고종사촌(p14)의 아들 — 표에 없는 경로
  const r = addRelative(t, 'p14', 'son')!
  t = r.tree
  const info = kinInfo(t, indexTree(t)).get(r.id)!
  assert.equal(info.node, null)
  assert.equal(info.label, '고종사촌의 아들')
  assert.equal(info.path, '아버지의 여동생의 딸의 아들')
  // 사촌(p13)의 아들 = 당질(표에 있음)
  const r2 = addRelative(t, 'p13', 'son')!
  assert.equal(kinInfo(r2.tree, indexTree(r2.tree)).get(r2.id)!.label, '당질')
  // 손위·손아래는 자녀 순서 — 아버지의 동생은 작은아버지
  const r3 = addRelative(r2.tree, 'p1', 'youngerBro')!
  assert.equal(kinInfo(r3.tree, indexTree(r3.tree)).get(r3.id)!.label, '작은아버지')
  // 출생 연도를 다 넣으면 손위부터 다시 줄 선다 — 작은아버지를 1955년생으로 하면 큰아버지가 된다
  const t4 = updatePerson(r3.tree, r3.id, { birth: 1955 })
  assert.equal(kinInfo(t4, indexTree(t4)).get(r3.id)!.label, '큰아버지')
})

test('부모를 더할 수 있는 사람 — 나·배우자와 그 윗대만, 고조부모·처조부모까지', () => {
  const t = sampleTree()
  const ix = indexTree(t)
  const g = generations(t, ix)
  const opt = (p: string) => addOptions(t, ix, g, p)
  assert.equal(opt('p8').father.ok, false)  // 큰어머니(결혼으로 들어옴)
  assert.equal(opt('p8').olderSis.ok, false)
  assert.equal(opt('p7').olderBro.ok, true) // 큰아버지의 형 = 할아버지 자녀
  assert.equal(opt('p3').father.ok, true)   // 할아버지 → 증조
  assert.equal(opt('p4').father.ok, true)   // 할머니 → 할머니 집안
  assert.equal(opt('p16').father.ok, true)  // 아내 → 장인
  assert.equal(opt('me').spouse.ok, false)  // 이미 아내
  // 고조부모 위로는 막힌다
  let u = t
  let cur = 'p3'
  for (let i = 0; i < 2; i++) { const r = addRelative(u, cur, 'father')!; u = r.tree; cur = r.id }
  const ix2 = indexTree(u)
  assert.equal(addOptions(u, ix2, generations(u, ix2), cur).father.ok, false)
  assert.equal(kinInfo(u, ix2).get(cur)!.label, '고조할아버지')
  // 처가는 처조부모까지
  const a = addRelative(t, 'p16', 'father')!
  const b = addRelative(a.tree, a.id, 'father')!
  const ix3 = indexTree(b.tree)
  assert.equal(kinInfo(b.tree, ix3).get(b.id)!.label, '처조부')
  assert.equal(addOptions(b.tree, ix3, generations(b.tree, ix3), b.id).father.ok, false)
  assert.equal(listViews(b.tree, ix3).at(-1)!.label, '처가')
  assertLayout(b.tree, '처가')
})

test('지우기 — 아버지를 지우면 친가 쪽이 함께, 나는 지울 수 없다', () => {
  const t = sampleTree()
  assert.deepEqual(removalSet(t, 'me'), [])
  const gone = new Set(removalSet(t, 'p1'))
  for (const id of ['p1', 'p3', 'p4', 'p7', 'p8', 'p9', 'p10', 'p13', 'p14']) assert.ok(gone.has(id), `${id} 같이 지워져야`)
  for (const id of ['p2', 'p5', 'p15', 'p16', 'p17']) assert.ok(!gone.has(id), `${id}는 남아야`)
  const u = removePerson(t, 'p1')
  assert.ok(checkStructure(u))
  assert.equal(listViews(u, indexTree(u))[0].label, '외가')
  assertLayout(u, '아버지 지움')
  // 딸만 지우면 그 사람만
  assert.deepEqual(removalSet(t, 'p17'), ['p17'])
})

test('저장·불러오기 — 같은 나무로 돌아오고, 망가진 값은 받지 않는다', () => {
  const t = sampleTree()
  assert.deepEqual(parseTree(JSON.parse(JSON.stringify(t))), t)
  const bad: unknown[] = [
    null, 1, 'x', {}, { ...t, v: 2 }, { ...t, me: 'nobody' },
    { ...t, people: { ...t.people, p3: { ...t.people.p3, sex: 'x' } } },
    { ...t, unions: { ...t.unions, u2: { ...t.unions.u2, h: 'p4' } } }, // 남편 자리에 여성
    { ...t, unions: { ...t.unions, u9: { id: 'u9', h: null, w: null, kids: ['p1'] } } }, // 한 사람이 두 묶음의 자녀
    { ...t, unions: { ...t.unions, u1: { ...t.unions.u1, kids: ['me', 'p3'] } } }, // 할아버지가 내 형제 — 세대 어긋남
  ]
  for (const b of bad) assert.equal(parseTree(b), null, JSON.stringify(b)?.slice(0, 80))
  // 나와 이어지지 않은 사람은 버린다
  const loose = { ...t, people: { ...t.people, z1: { id: 'z1', sex: 'm', name: '떨어진 사람', birth: null, deceased: false, death: null } } }
  const parsed = parseTree(loose)!
  assert.ok(parsed && !parsed.people.z1)
  // 고인이 아니면 별세 연도를 두지 않는다, 연도 범위
  const x = updatePerson(t, 'p4', { deceased: false, death: 2000 })
  assert.equal(x.people.p4.death, null)
  assert.equal(updatePerson(t, 'p4', { birth: 3000 }).people.p4.birth, null)
  assert.equal(yearsText(t.people.p3), '1931–2012')
  assert.equal(yearsText(t.people.p4), '1935년생')
  assert.equal(yearsText(t.people.p4, true), '')
})

/* 무작위 편집 — 시드 고정 난수(테스트가 매번 같게) */
function rng(seed: number) {
  let s = seed >>> 0
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 }
}

test('무작위 편집 수백 번 — 늘 바른 구조와 겹치지 않는 그림', () => {
  for (const seed of [1, 7, 42, 2026, 9001]) {
    const r = rng(seed)
    let t = seed % 2 ? defaultTree() : sampleTree()
    for (let step = 0; step < 220; step++) {
      const ids = Object.keys(t.people)
      const p = ids[Math.floor(r() * ids.length)]
      const roll = r()
      if (roll < 0.72) {
        const ix = indexTree(t)
        const opts = addOptions(t, ix, generations(t, ix), p)
        const ok = ADD_KINDS.filter((k) => opts[k].ok)
        if (!ok.length) continue
        const kind: AddKind = ok[Math.floor(r() * ok.length)]
        const res = addRelative(t, p, kind)
        assert.ok(res, `seed ${seed}: ${kind} 실패`)
        t = res.tree
        if (r() < 0.3) t = updatePerson(t, res.id, { birth: 1900 + Math.floor(r() * 120) })
      } else if (roll < 0.82) {
        t = moveSibling(t, p, r() < 0.5 ? -1 : 1)
      } else if (roll < 0.97) {
        if (p !== t.me && Object.keys(t.people).length > 12) t = removePerson(t, p)
      } else {
        t = setMySex(t, t.people[t.me].sex === 'm' ? 'f' : 'm')
      }
      assert.ok(Object.keys(t.people).length <= MAX_PEOPLE)
      assert.ok(checkStructure(t), `seed ${seed} step ${step}: 구조 깨짐`)
      if (step % 11 === 0 || step > 200) assertLayout(t, `seed ${seed} step ${step}`)
      // 모든 사람에게 칸 이름이 있다
      const k = kinInfo(t, indexTree(t))
      for (const id of Object.keys(t.people)) assert.ok(k.get(id)?.label, `seed ${seed}: ${id} 호칭 없음`)
    }
    assert.deepEqual(parseTree(JSON.parse(JSON.stringify(t))), t, `seed ${seed}: 저장 왕복`)
  }
})

test('성별 고치기·가계도 이름 — 배우자·자녀가 있으면 그대로, 이름은 30자까지', () => {
  const t = sampleTree()
  const ix = indexTree(t)
  // 여동생(p15)은 배우자·자녀가 없어 남동생으로 고칠 수 있다
  assert.equal(canChangeSex(t, ix, 'p15'), true)
  const t2 = setSex(t, 'p15', 'm')
  assert.equal(t2.people.p15.sex, 'm')
  assert.equal(labelsOf(t2).p15, '남동생')
  assert.equal(t.people.p15.sex, 'f', '원본은 그대로')
  // 큰아버지(p7)는 큰어머니와 부부 — 성별을 바꾸면 남편·아내 자리가 어긋나므로 그대로 돌려준다
  assert.equal(canChangeSex(t, ix, 'p7'), false)
  assert.equal(setSex(t, 'p7', 'f'), t)
  // 나는 언제나 바꿀 수 있고 배우자 성별도 함께
  const t3 = setSex(t, 'me', 'f')
  assert.equal(t3.people.p16.sex, 'm')
  assert.ok(checkStructure(t3))
  // 가계도 이름 — 제어 문자를 빼고 TITLE_MAX까지(사람 이름 한도 20자에서 잘리지 않게)
  const long = '가'.repeat(40)
  assert.equal(cleanTitle(long).length, TITLE_MAX)
  assert.equal(cleanTitle('김씨네\u0007 가계도'), '김씨네 가계도')
  const back = parseTree(JSON.parse(JSON.stringify({ ...t, title: '나'.repeat(25) })))
  assert.equal(back?.title.length, 25)
})
