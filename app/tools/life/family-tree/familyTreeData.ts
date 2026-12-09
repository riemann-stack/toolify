// ─────────────────────────────────────────────
// 우리 집 가계도 만들기 — 데이터·계산 (순수 함수, tests/family-tree.test.mts가 검산)
//  모델: 사람(Person) + 부부·자녀 묶음(Union = 남편·아내·자녀 순서, 자녀는 손위부터).
//        한 사람은 많아야 한 묶음의 자녀, 한 묶음의 배우자다(배우자 한 명 — 재혼은 아직 그리지 않는다).
//  호칭: 가족 호칭 계산기(../kinship/kinshipData)의 전이 표를 그대로 따라간다. 나에서 부·모·형제·자녀·배우자
//        단계로 가장 짧은 경로를 찾고, 표에 있는 경로면 그 호칭(국립국어원 『표준 언어 예절』 기준),
//        없으면 '사촌의 아들'처럼 바로 앞 사람의 호칭에 관계를 이어 붙인다(지어내지 않는다).
//  부모를 더할 수 있는 사람: 나·배우자와 그 윗대(내 쪽 고조부모·배우자 쪽 조부모까지) — 결혼으로 들어온
//        친척(큰어머니 등)의 집안까지 넓히면 한 장에 겹치지 않게 그릴 수 없어서다. 그 집안은 따로 보기로 그린다.
//  배치: 묶음마다 아래로 자녀를 펼치는 정돈된 나무(윤곽선 contour 방식, 남편이 왼쪽).
//        '친가·외가'는 친가 나무(아버지가 형제 중 맨 오른쪽)와 외가 나무(어머니가 맨 왼쪽)를 부모 부부에서 맞붙인다.
// ─────────────────────────────────────────────
import { NODES, TRANSITIONS, treeName, pick, type Gender, type StepId, type KinNode } from '../kinship/kinshipData'

export type Sex = 'm' | 'f'

export interface Person {
  id: string
  sex: Sex
  /** 비어 있으면 칸에 호칭만 보인다 */
  name: string
  birth: number | null
  deceased: boolean
  /** 고인일 때만 의미가 있다 */
  death: number | null
}

export interface Union {
  id: string
  h: string | null
  w: string | null
  /** 자녀 — 손위부터. 부모를 모르는 형제자매 묶음은 h·w가 모두 null */
  kids: string[]
}

export interface FamilyTree {
  v: 1
  title: string
  me: string
  people: Record<string, Person>
  unions: Record<string, Union>
}

export const STORAGE_KEY = 'youtil:family-tree:tree-v1'
export const MAX_PEOPLE = 150
export const NAME_MAX = 20
export const TITLE_MAX = 30
export const DEFAULT_TITLE = '우리 집 가계도'
export const YEAR_MIN = 1700
export const YEAR_MAX = 2100
/** 내 윗대는 고조부모(4대)까지, 배우자 쪽은 처·시조부모(2대)까지, 아래로는 증손(3대)까지 */
export const GEN_UP_ME = 4
export const GEN_UP_SPOUSE = 2
export const GEN_DOWN = -3

/* ── 칸·선 크기 (화면과 이미지가 같은 값을 쓴다) ── */
export const BOX_W = 84
export const BOX_H = 72
/** 부부 칸 사이(이중선이 지나는 자리) */
export const COUPLE_GAP = 16
/** 부부 이중선 두 줄 사이 */
export const COUPLE_LINE = 5
/** 형제자매 칸 사이 */
export const SIB_GAP = 14
/** 다른 집 칸 사이 */
export const FAM_GAP = 28
/** 세대 줄 사이(자녀 가로선이 지나는 자리) */
export const ROW_GAP = 52
export const ROW = BOX_H + ROW_GAP
/** 왼쪽 세대 이름 칸(세로쓰기) */
export const LABEL_W = 28
export const PAD_X = 12
export const PAD_Y = 16

/* ─────────────────────────────────────────────
   찾아보기 표
   ───────────────────────────────────────────── */
export interface Ix {
  /** 사람 → 자녀로 속한 묶음 */
  parentU: Map<string, string>
  /** 사람 → 배우자로 속한 묶음 */
  ownU: Map<string, string>
}

export function indexTree(t: FamilyTree): Ix {
  const parentU = new Map<string, string>()
  const ownU = new Map<string, string>()
  for (const u of Object.values(t.unions)) {
    if (u.h) ownU.set(u.h, u.id)
    if (u.w) ownU.set(u.w, u.id)
    for (const k of u.kids) parentU.set(k, u.id)
  }
  return { parentU, ownU }
}

const fatherOf = (t: FamilyTree, ix: Ix, p: string) => { const u = ix.parentU.get(p); return u ? t.unions[u].h : null }
const motherOf = (t: FamilyTree, ix: Ix, p: string) => { const u = ix.parentU.get(p); return u ? t.unions[u].w : null }
export function spouseOf(t: FamilyTree, ix: Ix, p: string): string | null {
  const u = ix.ownU.get(p)
  if (!u) return null
  const U = t.unions[u]
  return U.h === p ? U.w : U.h
}

/** 한 묶음에 이어진 모든 사람(부부·자녀) — 이웃 찾기용 */
function unionMembers(u: Union): string[] {
  const out: string[] = []
  if (u.h) out.push(u.h)
  if (u.w) out.push(u.w)
  out.push(...u.kids)
  return out
}

/** 나와 이어진 사람들(지울 때 끊기는 사람 찾기) — skip은 없는 셈 친다 */
function reachable(t: FamilyTree, ix: Ix, skip: string | null): Set<string> {
  const seen = new Set<string>([t.me])
  const q = [t.me]
  while (q.length) {
    const p = q.shift()!
    for (const uid of [ix.parentU.get(p), ix.ownU.get(p)]) {
      if (!uid) continue
      for (const m of unionMembers(t.unions[uid])) {
        if (m === skip || seen.has(m)) continue
        seen.add(m)
        q.push(m)
      }
    }
  }
  return seen
}

/** 세대 — 나 0, 부모 +1, 자녀 −1, 배우자·형제 같은 세대 */
export function generations(t: FamilyTree, ix: Ix): Map<string, number> {
  const g = new Map<string, number>([[t.me, 0]])
  const q = [t.me]
  while (q.length) {
    const p = q.shift()!
    const gp = g.get(p)!
    const visit = (x: string | null, v: number) => { if (x && !g.has(x)) { g.set(x, v); q.push(x) } }
    const pu = ix.parentU.get(p)
    if (pu) {
      const U = t.unions[pu]
      visit(U.h, gp + 1)
      visit(U.w, gp + 1)
      U.kids.forEach((k) => visit(k, gp))
    }
    const ou = ix.ownU.get(p)
    if (ou) {
      const U = t.unions[ou]
      visit(U.h === p ? U.w : U.h, gp)
      U.kids.forEach((k) => visit(k, gp - 1))
    }
  }
  return g
}

/* ─────────────────────────────────────────────
   호칭 — 가족 호칭 계산기 전이 표를 따라 나에서 가장 짧은 경로
   ───────────────────────────────────────────── */
export const genderOf = (s: Sex): Gender => (s === 'm' ? 'male' : 'female')

/** 경로 한 단계의 말 — 앞사람 성별에 맞춰 형/오빠·누나/언니 */
export function stepWord(step: StepId, prevSex: Sex): string {
  switch (step) {
    case 'F': return '아버지'
    case 'M': return '어머니'
    case 'OB': return prevSex === 'm' ? '형' : '오빠'
    case 'OS': return prevSex === 'm' ? '누나' : '언니'
    case 'YB': return '남동생'
    case 'YS': return '여동생'
    case 'S': return '아들'
    case 'D': return '딸'
    case 'H': return '남편'
    case 'W': return '아내'
  }
}

/** 한 사람에게서 갈 수 있는 단계 — 부·모 → 형제(손위·손아래는 자녀 순서) → 자녀 → 배우자 순 */
function edgesOf(t: FamilyTree, ix: Ix, p: string): { step: StepId; to: string }[] {
  const out: { step: StepId; to: string }[] = []
  const pu = ix.parentU.get(p)
  if (pu) {
    const U = t.unions[pu]
    if (U.h) out.push({ step: 'F', to: U.h })
    if (U.w) out.push({ step: 'M', to: U.w })
    const i = U.kids.indexOf(p)
    U.kids.forEach((k, j) => {
      if (k === p) return
      const m = t.people[k].sex === 'm'
      out.push({ step: j < i ? (m ? 'OB' : 'OS') : (m ? 'YB' : 'YS'), to: k })
    })
  }
  const ou = ix.ownU.get(p)
  if (ou) {
    const U = t.unions[ou]
    U.kids.forEach((k) => out.push({ step: t.people[k].sex === 'm' ? 'S' : 'D', to: k }))
    const sp = U.h === p ? U.w : U.h
    if (sp) out.push({ step: t.people[sp].sex === 'm' ? 'H' : 'W', to: sp })
  }
  return out
}

export interface KinInfo {
  /** 가족 호칭 계산기 노드 id — 표에 없는 경로면 null */
  node: string | null
  /** 나에서 그 사람까지 */
  steps: StepId[]
  /** 칸에 쓰는 이름 — '큰아버지', 표에 없으면 '사촌의 아들' */
  label: string
  /** '아버지의 형' — 나는 '' */
  path: string
  /** 부를 때 */
  call: string | null
  /** 남에게 말할 때 */
  ref: string | null
  /** '3촌 혈족'·'인척 2촌'·'무촌 (배우자)' */
  chon: string | null
}

export function chonText(node: KinNode): string | null {
  if (node.kind === 'spouse') return '무촌 (배우자)'
  if (node.kind === 'none') return '촌수를 따지지 않음 (사돈)'
  if (node.chon === null) return null
  return node.kind === 'blood' ? `${node.chon}촌 혈족` : `인척 ${node.chon}촌`
}

/** 혈족 경로의 촌수 — 부모·자녀 1, 형제 2(부모를 거쳐 올라갔다 내려옴). 배우자를 거치면 null */
function bloodChon(steps: StepId[]): number | null {
  let n = 0
  for (const s of steps) {
    if (s === 'H' || s === 'W') return null
    n += s === 'F' || s === 'M' || s === 'S' || s === 'D' ? 1 : 2
  }
  return n
}

export function kinInfo(t: FamilyTree, ix: Ix): Map<string, KinInfo> {
  const me = t.people[t.me]
  const g = genderOf(me.sex)
  interface St { p: string; node: string | null; steps: StepId[]; trail: string[] }
  const resolved = new Map<string, St>()
  const any = new Map<string, St>()
  const seen = new Set<string>()
  const start: St = { p: t.me, node: 'me', steps: [], trail: [t.me] }
  const q: St[] = [start]
  seen.add(`${t.me}|me`)
  while (q.length) {
    const s = q.shift()!
    if (!any.has(s.p)) any.set(s.p, s)
    if (s.node && !resolved.has(s.p)) resolved.set(s.p, s)
    if (s.steps.length >= 12) continue
    for (const e of edgesOf(t, ix, s.p)) {
      if (s.trail.includes(e.to)) continue // 되돌아가는 길은 보지 않는다
      let next: string | null = null
      if (s.node) {
        // 성별 관문: 나에서 남편은 여성 화자, 아내는 남성 화자만(kinship resolvePath와 같다)
        const gateOk = !(s.node === 'me' && ((e.step === 'H' && g !== 'female') || (e.step === 'W' && g !== 'male')))
        next = gateOk ? TRANSITIONS[s.node]?.[e.step] ?? null : null
      }
      const key = `${e.to}|${next ?? '-'}`
      if (seen.has(key)) continue
      // 이미 표의 호칭을 찾은 사람에게 표 밖 경로로 다시 갈 필요는 없다
      if (!next && any.has(e.to)) continue
      seen.add(key)
      q.push({ p: e.to, node: next, steps: [...s.steps, e.step], trail: [...s.trail, e.to] })
    }
  }

  const pathOf = (st: St) => st.steps.map((step, i) => stepWord(step, t.people[st.trail[i]].sex)).join('의 ')
  const out = new Map<string, KinInfo>()
  for (const [p, st] of resolved) {
    if (p === t.me) {
      out.set(p, { node: 'me', steps: [], label: '나', path: '', call: null, ref: null, chon: null })
      continue
    }
    const n = NODES[st.node!]
    out.set(p, { node: n.id, steps: st.steps, label: treeName(n, g), path: pathOf(st), call: pick(n.call, g), ref: n.ref ?? null, chon: chonText(n) })
  }
  // 표에 없는 사람: 바로 앞 사람이 표에 있으면 '그 호칭의 ○○', 아니면 혈족 촌수
  for (const [p, st] of any) {
    if (out.has(p)) continue
    const prev = st.trail[st.trail.length - 2]
    const lastStep = st.steps[st.steps.length - 1]
    const prevInfo = prev ? out.get(prev) : undefined
    const c = bloodChon(st.steps)
    const label = prevInfo && prevInfo.node && prev !== t.me
      ? `${prevInfo.label}의 ${stepWord(lastStep, t.people[prev].sex)}`
      : c !== null ? `${c}촌` : '친척'
    out.set(p, { node: null, steps: st.steps, label, path: pathOf(st), call: null, ref: null, chon: c !== null ? `${c}촌 혈족` : null })
  }
  return out
}

/* ─────────────────────────────────────────────
   더하기·고치기·지우기 (새 나무를 돌려준다 — 원본은 건드리지 않는다)
   ───────────────────────────────────────────── */
export type AddKind = 'father' | 'mother' | 'spouse' | 'son' | 'daughter' | 'olderBro' | 'olderSis' | 'youngerBro' | 'youngerSis'
export interface AddOpt { ok: boolean; why?: string }

const clone = (t: FamilyTree): FamilyTree => ({
  v: 1,
  title: t.title,
  me: t.me,
  people: Object.fromEntries(Object.entries(t.people).map(([k, p]) => [k, { ...p }])),
  unions: Object.fromEntries(Object.entries(t.unions).map(([k, u]) => [k, { ...u, kids: [...u.kids] }])),
})

function nextId(keys: string[], prefix: string): string {
  let n = 0
  for (const k of keys) {
    const m = new RegExp(`^${prefix}(\\d+)$`).exec(k)
    if (m) n = Math.max(n, Number(m[1]))
  }
  return `${prefix}${n + 1}`
}

/** 위로 올라가며(부·모) 모은 조상 */
function ancestors(t: FamilyTree, ix: Ix, p: string | null): Set<string> {
  const out = new Set<string>()
  const q = p ? [p] : []
  while (q.length) {
    const x = q.shift()!
    for (const a of [fatherOf(t, ix, x), motherOf(t, ix, x)]) if (a && !out.has(a)) { out.add(a); q.push(a) }
  }
  return out
}

/** 새로 부모 묶음을 만들 수 있는 사람과 그 세대 한도 — 나·배우자와 그 윗대만 */
function parentCap(t: FamilyTree, ix: Ix, p: string): number | null {
  if (p === t.me) return GEN_UP_ME
  if (ancestors(t, ix, t.me).has(p)) return GEN_UP_ME
  const sp = spouseOf(t, ix, t.me)
  if (sp && (p === sp || ancestors(t, ix, sp).has(p))) return GEN_UP_SPOUSE
  return null
}

const SIB_LABEL: Record<'olderBro' | 'olderSis', { m: string; f: string }> = { olderBro: { m: '형', f: '오빠' }, olderSis: { m: '누나', f: '언니' } }
/** 더하기 버튼 이름 — 그 사람 성별에 맞춰(형/오빠), 배우자는 아내/남편 */
export function addLabel(kind: AddKind, sex: Sex): string {
  switch (kind) {
    case 'father': return '아버지'
    case 'mother': return '어머니'
    case 'spouse': return sex === 'm' ? '아내' : '남편'
    case 'son': return '아들'
    case 'daughter': return '딸'
    case 'olderBro': return SIB_LABEL.olderBro[sex]
    case 'olderSis': return SIB_LABEL.olderSis[sex]
    case 'youngerBro': return '남동생'
    case 'youngerSis': return '여동생'
  }
}

export const ADD_KINDS: AddKind[] = ['father', 'mother', 'spouse', 'olderBro', 'olderSis', 'youngerBro', 'youngerSis', 'son', 'daughter']

export function addOptions(t: FamilyTree, ix: Ix, gens: Map<string, number>, p: string): Record<AddKind, AddOpt> {
  const res = {} as Record<AddKind, AddOpt>
  const full = Object.keys(t.people).length >= MAX_PEOPLE
  const gen = gens.get(p) ?? 0
  const pu = ix.parentU.get(p)
  const ou = ix.ownU.get(p)
  const cap = parentCap(t, ix, p)
  const person = t.people[p]
  for (const k of ADD_KINDS) {
    if (full) { res[k] = { ok: false, why: `가계도에는 ${MAX_PEOPLE}명까지 넣을 수 있어요` }; continue }
    if (k === 'father' || k === 'mother') {
      const slot = k === 'father' ? 'h' : 'w'
      if (pu && t.unions[pu][slot]) { res[k] = { ok: false, why: `이미 ${k === 'father' ? '아버지' : '어머니'}가 있어요` }; continue }
      const limit = pu ? (cap ?? GEN_UP_ME) : cap
      if (limit === null) { res[k] = { ok: false, why: '결혼으로 들어온 분의 부모는 그리지 않아요 — 나·배우자와 그 윗대만 부모를 더할 수 있어요' }; continue }
      if (gen + 1 > limit) { res[k] = { ok: false, why: limit === GEN_UP_SPOUSE ? '배우자 쪽은 조부모까지 그려요' : '고조부모 윗대는 그리지 않아요' }; continue }
      res[k] = { ok: true }
    } else if (k === 'spouse') {
      if (ou && t.unions[ou].h && t.unions[ou].w) { res[k] = { ok: false, why: `이미 ${person.sex === 'm' ? '아내' : '남편'}가 있어요` }; continue }
      res[k] = { ok: true }
    } else if (k === 'son' || k === 'daughter') {
      if (gen - 1 < GEN_DOWN) { res[k] = { ok: false, why: '증손 아래 세대는 그리지 않아요' }; continue }
      res[k] = { ok: true }
    } else {
      if (!pu && cap === null) { res[k] = { ok: false, why: '결혼으로 들어온 분의 형제자매는 그리지 않아요' }; continue }
      res[k] = { ok: true }
    }
  }
  return res
}

export function addRelative(t: FamilyTree, p: string, kind: AddKind): { tree: FamilyTree; id: string } | null {
  const ix = indexTree(t)
  const opt = addOptions(t, ix, generations(t, ix), p)[kind]
  if (!opt.ok) return null
  const n = clone(t)
  const id = nextId(Object.keys(n.people), 'p')
  const sex: Sex = kind === 'father' || kind === 'son' || kind === 'olderBro' || kind === 'youngerBro' ? 'm'
    : kind === 'spouse' ? (n.people[p].sex === 'm' ? 'f' : 'm') : 'f'
  n.people[id] = { id, sex, name: '', birth: null, deceased: false, death: null }
  const newUnion = (u: Omit<Union, 'id'>) => { const uid = nextId(Object.keys(n.unions), 'u'); n.unions[uid] = { id: uid, ...u }; return uid }
  const pu = ix.parentU.get(p)
  const ou = ix.ownU.get(p)
  if (kind === 'father' || kind === 'mother') {
    if (pu) n.unions[pu][kind === 'father' ? 'h' : 'w'] = id
    else newUnion({ h: kind === 'father' ? id : null, w: kind === 'mother' ? id : null, kids: [p] })
  } else if (kind === 'spouse') {
    if (ou) n.unions[ou][sex === 'm' ? 'h' : 'w'] = id
    else newUnion(n.people[p].sex === 'm' ? { h: p, w: id, kids: [] } : { h: id, w: p, kids: [] })
  } else if (kind === 'son' || kind === 'daughter') {
    if (ou) n.unions[ou].kids.push(id)
    else newUnion(n.people[p].sex === 'm' ? { h: p, w: null, kids: [id] } : { h: null, w: p, kids: [id] })
  } else {
    const older = kind === 'olderBro' || kind === 'olderSis'
    const uid = pu ?? newUnion({ h: null, w: null, kids: [p] })
    const kids = n.unions[uid].kids
    const i = kids.indexOf(p)
    kids.splice(older ? i : i + 1, 0, id)
  }
  return { tree: n, id }
}

export type PersonPatch = Partial<Pick<Person, 'name' | 'birth' | 'deceased' | 'death'>>

export function cleanYear(v: unknown): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d{1,4}$/.test(v.trim()) ? Number(v.trim()) : NaN
  return Number.isInteger(n) && n >= YEAR_MIN && n <= YEAR_MAX ? n : null
}

/** 이름은 입력 중 그대로(앞뒤 공백은 그릴 때 다듬는다), 제어 문자만 뺀다 */
export function cleanName(v: unknown): string {
  // eslint-disable-next-line no-control-regex
  return typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]/g, '').slice(0, NAME_MAX) : ''
}

/** 가계도 이름 — 이름과 같이 제어 문자만 빼고 TITLE_MAX까지 */
export function cleanTitle(v: unknown): string {
  // eslint-disable-next-line no-control-regex
  return typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]/g, '').slice(0, TITLE_MAX) : ''
}

export function updatePerson(t: FamilyTree, p: string, patch: PersonPatch): FamilyTree {
  if (!t.people[p]) return t
  const n = clone(t)
  const cur = n.people[p]
  if (patch.name !== undefined) cur.name = cleanName(patch.name)
  if (patch.birth !== undefined) cur.birth = patch.birth === null ? null : cleanYear(patch.birth)
  if (patch.deceased !== undefined) cur.deceased = !!patch.deceased
  if (patch.death !== undefined) cur.death = patch.death === null ? null : cleanYear(patch.death)
  if (!cur.deceased) cur.death = null
  // 출생 연도가 바뀌었고 형제자매 모두 연도가 있으면 손위부터 다시 줄 세운다(같은 해는 그대로)
  if (patch.birth !== undefined) {
    const pu = indexTree(n).parentU.get(p)
    if (pu) {
      const kids = n.unions[pu].kids
      if (kids.every((k) => n.people[k].birth !== null)) {
        n.unions[pu].kids = kids.map((k, i) => ({ k, i })).sort((a, b) => n.people[a.k].birth! - n.people[b.k].birth! || a.i - b.i).map((x) => x.k)
      }
    }
  }
  return n
}

/** 형제 순서 바꾸기 — dir −1 = 한 칸 손위로 */
export function moveSibling(t: FamilyTree, p: string, dir: -1 | 1): FamilyTree {
  const pu = indexTree(t).parentU.get(p)
  if (!pu) return t
  const kids = t.unions[pu].kids
  const i = kids.indexOf(p)
  const j = i + dir
  if (j < 0 || j >= kids.length) return t
  const n = clone(t)
  const k = n.unions[pu].kids
  ;[k[i], k[j]] = [k[j], k[i]]
  return n
}

/** 그 사람을 지우면 함께 사라지는 사람(나와 이어진 길이 끊기는 사람) — 그 사람 포함 */
export function removalSet(t: FamilyTree, p: string): string[] {
  if (p === t.me || !t.people[p]) return []
  const keep = reachable(t, indexTree(t), p)
  return Object.keys(t.people).filter((id) => !keep.has(id))
}

export function removePeople(t: FamilyTree, ids: Iterable<string>): FamilyTree {
  const drop = new Set(ids)
  drop.delete(t.me)
  const n = clone(t)
  for (const id of drop) delete n.people[id]
  for (const [uid, u] of Object.entries(n.unions)) {
    if (u.h && drop.has(u.h)) u.h = null
    if (u.w && drop.has(u.w)) u.w = null
    u.kids = u.kids.filter((k) => !drop.has(k))
    const partners = (u.h ? 1 : 0) + (u.w ? 1 : 0)
    // 부모 없는 외동 묶음, 배우자·자녀 없이 혼자 남은 묶음은 없앤다
    if ((partners === 0 && u.kids.length <= 1) || (partners === 1 && u.kids.length === 0)) delete n.unions[uid]
  }
  return n
}

export function removePerson(t: FamilyTree, p: string): FamilyTree {
  return removePeople(t, removalSet(t, p))
}

/** 내 성별 바꾸기 — 배우자가 있으면 배우자 성별과 남편·아내 자리도 함께 바꾼다 */
export function setMySex(t: FamilyTree, sex: Sex): FamilyTree {
  if (t.people[t.me].sex === sex) return t
  const n = clone(t)
  n.people[t.me].sex = sex
  const ou = indexTree(n).ownU.get(t.me)
  if (ou) {
    const u = n.unions[ou]
    const sp = u.h === t.me ? u.w : u.h
    if (sp) n.people[sp].sex = sex === 'm' ? 'f' : 'm'
    ;[u.h, u.w] = [u.w, u.h]
  }
  return n
}

/** 성별을 바꿀 수 있는지 — 나(배우자도 함께 바뀜)이거나, 배우자·자녀가 없는 사람(부부 자리가 걸리지 않음) */
export function canChangeSex(t: FamilyTree, ix: Ix, p: string): boolean {
  return p === t.me || (!!t.people[p] && !ix.ownU.has(p))
}

/** 잘못 더한 아들↔딸, 남동생↔여동생 고치기 — 그 밖의 사람은 그대로 돌려준다 */
export function setSex(t: FamilyTree, p: string, sex: Sex): FamilyTree {
  if (p === t.me) return setMySex(t, sex)
  if (!t.people[p] || t.people[p].sex === sex || !canChangeSex(t, indexTree(t), p)) return t
  const n = clone(t)
  n.people[p].sex = sex
  return n
}

/* ─────────────────────────────────────────────
   처음 화면·예시
   ───────────────────────────────────────────── */
/** 처음 화면 — 나·부모·친가·외가 조부모 7칸(이름은 비워 둔다) */
export function defaultTree(sex: Sex = 'm'): FamilyTree {
  const P = (id: string, s: Sex): Person => ({ id, sex: s, name: '', birth: null, deceased: false, death: null })
  return {
    v: 1,
    title: DEFAULT_TITLE,
    me: 'me',
    people: { me: P('me', sex), p1: P('p1', 'm'), p2: P('p2', 'f'), p3: P('p3', 'm'), p4: P('p4', 'f'), p5: P('p5', 'm'), p6: P('p6', 'f') },
    unions: {
      u1: { id: 'u1', h: 'p1', w: 'p2', kids: ['me'] },
      u2: { id: 'u2', h: 'p3', w: 'p4', kids: ['p1'] },
      u3: { id: 'u3', h: 'p5', w: 'p6', kids: ['p2'] },
    },
  }
}

/** 이름·연도를 하나도 넣지 않은 처음 그대로인지 — '예시 보기'를 보일 때 */
export function isPristine(t: FamilyTree): boolean {
  const people = Object.values(t.people)
  return people.length <= 7 && people.every((p) => !p.name.trim() && p.birth === null && !p.deceased)
}

/** 예시 가족 — 지어낸 이름(실제 인물 아님). tests가 구조를 검산한다 */
export function sampleTree(): FamilyTree {
  const P = (id: string, sex: Sex, name: string, birth: number | null, death?: number): Person =>
    ({ id, sex, name, birth, deceased: death !== undefined, death: death ?? null })
  return {
    v: 1,
    title: '김씨네 가계도',
    me: 'me',
    people: {
      p3: P('p3', 'm', '김영수', 1931, 2012), p4: P('p4', 'f', '박순자', 1935),
      p5: P('p5', 'm', '이정호', 1933, 2018), p6: P('p6', 'f', '최말순', 1938),
      p7: P('p7', 'm', '김민석', 1956), p8: P('p8', 'f', '정미경', 1958),
      p1: P('p1', 'm', '김민호', 1960), p2: P('p2', 'f', '이현숙', 1963),
      p9: P('p9', 'f', '김미영', 1965), p10: P('p10', 'm', '오세훈', 1963),
      p11: P('p11', 'f', '이현주', 1966), p12: P('p12', 'm', '이현우', 1969),
      p13: P('p13', 'm', '김지훈', 1984), p14: P('p14', 'f', '오다은', 1992),
      me: P('me', 'm', '김서준', 1990), p15: P('p15', 'f', '김서연', 1993),
      p16: P('p16', 'f', '한지민', 1991), p17: P('p17', 'f', '김하린', 2021),
    },
    unions: {
      u2: { id: 'u2', h: 'p3', w: 'p4', kids: ['p7', 'p1', 'p9'] },
      u3: { id: 'u3', h: 'p5', w: 'p6', kids: ['p2', 'p11', 'p12'] },
      u1: { id: 'u1', h: 'p1', w: 'p2', kids: ['me', 'p15'] },
      u4: { id: 'u4', h: 'p7', w: 'p8', kids: ['p13'] },
      u5: { id: 'u5', h: 'p10', w: 'p9', kids: ['p14'] },
      u6: { id: 'u6', h: 'me', w: 'p16', kids: ['p17'] },
    },
  }
}

/* ─────────────────────────────────────────────
   저장·불러오기 검사 — 무검증 as 금지. 틀린 곳이 있으면 null
   ───────────────────────────────────────────── */
export function parseTree(raw: unknown): FamilyTree | null {
  try {
    if (!raw || typeof raw !== 'object') return null
    const r = raw as Record<string, unknown>
    if (r.v !== 1 || typeof r.me !== 'string') return null
    if (!r.people || typeof r.people !== 'object' || !r.unions || typeof r.unions !== 'object') return null
    const people: Record<string, Person> = {}
    const ID = /^[a-z][a-z0-9]{0,11}$/
    for (const [k, v] of Object.entries(r.people as Record<string, unknown>)) {
      if (!ID.test(k) || !v || typeof v !== 'object') return null
      const p = v as Record<string, unknown>
      if (p.id !== k || (p.sex !== 'm' && p.sex !== 'f')) return null
      const birth = p.birth === null || p.birth === undefined ? null : cleanYear(p.birth)
      if (p.birth !== null && p.birth !== undefined && birth === null) return null
      const deceased = p.deceased === true
      const death = deceased && p.death !== null && p.death !== undefined ? cleanYear(p.death) : null
      people[k] = { id: k, sex: p.sex, name: cleanName(p.name), birth, deceased, death }
    }
    if (!people[r.me]) return null
    const n = Object.keys(people).length
    if (n > MAX_PEOPLE) return null
    const unions: Record<string, Union> = {}
    const kidOf = new Set<string>()
    const partnerOf = new Set<string>()
    for (const [k, v] of Object.entries(r.unions as Record<string, unknown>)) {
      if (!ID.test(k) || !v || typeof v !== 'object') return null
      const u = v as Record<string, unknown>
      if (u.id !== k) return null
      const h = u.h === null || u.h === undefined ? null : u.h
      const w = u.w === null || u.w === undefined ? null : u.w
      if (h !== null && (typeof h !== 'string' || people[h]?.sex !== 'm')) return null
      if (w !== null && (typeof w !== 'string' || people[w]?.sex !== 'f')) return null
      if (!Array.isArray(u.kids) || u.kids.length > MAX_PEOPLE) return null
      const kids: string[] = []
      for (const kid of u.kids) {
        if (typeof kid !== 'string' || !people[kid] || kidOf.has(kid) || kid === h || kid === w) return null
        kidOf.add(kid)
        kids.push(kid)
      }
      for (const x of [h, w]) {
        if (x === null) continue
        if (partnerOf.has(x)) return null
        partnerOf.add(x)
      }
      const partners = (h ? 1 : 0) + (w ? 1 : 0)
      if ((partners === 0 && kids.length < 2) || (partners === 1 && kids.length === 0)) return null
      unions[k] = { id: k, h, w, kids }
    }
    const title = typeof r.title === 'string' ? cleanTitle(r.title) : DEFAULT_TITLE
    let t: FamilyTree = { v: 1, title: title.trim() ? title : DEFAULT_TITLE, me: r.me, people, unions }
    // 나와 이어지지 않은 사람은 버린다
    const ix0 = indexTree(t)
    const keep = reachable(t, ix0, null)
    if (keep.size < n) t = removePeople(t, Object.keys(people).filter((id) => !keep.has(id)))
    return checkStructure(t) ? t : null
  } catch {
    return null
  }
}

/** 세대가 어긋나지 않고(자기 조상이 되는 고리 없음), 모든 사람이 어느 보기에든 한 번씩만 그려지는지 */
export function checkStructure(t: FamilyTree): boolean {
  const ix = indexTree(t)
  const gens = generations(t, ix)
  for (const u of Object.values(t.unions)) {
    const gp = u.h ? gens.get(u.h) : u.w ? gens.get(u.w) : undefined
    if (u.h && u.w && gens.get(u.h) !== gens.get(u.w)) return false
    for (const k of u.kids) {
      if (gp !== undefined && gens.get(k) !== gp - 1) return false
      if (gens.get(k) !== gens.get(u.kids[0])) return false
    }
  }
  for (const g of gens.values()) if (g > GEN_UP_ME || g < GEN_DOWN) return false
  try {
    const covered = new Set<string>()
    for (const v of listViews(t, ix)) {
      const ppl = viewPeople(t, ix, v)
      if (v.mode === 'tree' && new Set(ppl).size !== ppl.length) return false // 한 나무에 같은 사람이 두 번
      layoutView(t, ix, v) // 그리다 고리가 나오면 throw
      for (const p of ppl) covered.add(p)
    }
    return covered.size === Object.keys(t.people).length
  } catch {
    return false
  }
}

/* ─────────────────────────────────────────────
   보기 — '친가·외가'(부모에서 맞붙인 두 나무) + 집안마다 한 장
   ───────────────────────────────────────────── */
export interface ViewSpec {
  id: string
  label: string
  /** hourglass = 친가·외가를 부모 부부에서 맞붙임, tree = 한 묶음에서 아래로, single = 나만 */
  mode: 'hourglass' | 'tree' | 'single'
  root: string | null
}

/** 남편 쪽으로 올라가 맨 위 묶음 — 친가는 할아버지 → 증조할아버지 줄기 */
function climb(t: FamilyTree, ix: Ix, uid: string): string {
  let cur = uid
  for (let i = 0; i < 20; i++) {
    const h = t.unions[cur].h
    const up = h ? ix.parentU.get(h) : undefined
    if (!up) break
    cur = up
  }
  return cur
}

interface Roots { pu: string | null; L: string | null; R: string | null; S: string | null }
function rootsOf(t: FamilyTree, ix: Ix): Roots {
  const pu = ix.parentU.get(t.me) ?? null
  const fa = pu ? t.unions[pu].h : null
  const mo = pu ? t.unions[pu].w : null
  const fu = fa ? ix.parentU.get(fa) : undefined
  const mu = mo ? ix.parentU.get(mo) : undefined
  const sp = spouseOf(t, ix, t.me)
  const su = sp ? ix.parentU.get(sp) : undefined
  return { pu, L: fu ? climb(t, ix, fu) : null, R: mu ? climb(t, ix, mu) : null, S: su ? climb(t, ix, su) : null }
}

export function listViews(t: FamilyTree, ix: Ix): ViewSpec[] {
  const { pu, L, R, S } = rootsOf(t, ix)
  const me = t.people[t.me]
  const views: ViewSpec[] = []
  const used = new Set<string>()
  if (pu && L && R) {
    views.push({ id: 'main', label: '친가·외가', mode: 'hourglass', root: null })
    views.push({ id: `t:${L}`, label: '친가', mode: 'tree', root: L })
    views.push({ id: `t:${R}`, label: '외가', mode: 'tree', root: R })
    used.add(L); used.add(R)
  } else if (pu) {
    const root = L ?? R ?? pu
    views.push({ id: 'main', label: L ? '친가' : R ? '외가' : '우리 가족', mode: 'tree', root })
    used.add(root)
  } else {
    const ou = ix.ownU.get(t.me) ?? null
    views.push({ id: 'main', label: '우리 가족', mode: ou ? 'tree' : 'single', root: ou })
    if (ou) used.add(ou)
  }
  // 그 밖의 맨 위 묶음(부부 누구도 다른 묶음의 자녀가 아님) — 할머니 집안·처가 등
  const info = kinInfo(t, ix)
  const gens = generations(t, ix)
  const sp = spouseOf(t, ix, t.me)
  const mine = new Set([t.me, ...ancestors(t, ix, t.me), ...(sp ? [sp, ...ancestors(t, ix, sp)] : [])])
  // 처가·시가 — 배우자 쪽 맨 위(남편 쪽으로 올라감), 맨 끝에 둔다
  let inlaw: ViewSpec | null = null
  if (S && !used.has(S)) { used.add(S); inlaw = { id: `t:${S}`, label: me.sex === 'm' ? '처가' : '시가', mode: 'tree', root: S } }
  const extra: ViewSpec[] = []
  for (const u of Object.values(t.unions)) {
    if ((u.h && ix.parentU.has(u.h)) || (u.w && ix.parentU.has(u.w)) || used.has(u.id)) continue
    used.add(u.id)
    // 이 묶음의 자녀 쪽에서 나(또는 배우자)의 윗대 가운데 가장 윗세대 — '할머니 집안'
    let best: string | null = null
    for (const p of treePeople(t, ix, u.id).kids) if (mine.has(p) && (best === null || gens.get(p)! > gens.get(best)!)) best = p
    extra.push({ id: `t:${u.id}`, label: best ? `${info.get(best)?.label ?? '가족'} 집안` : '다른 집안', mode: 'tree', root: u.id })
  }
  return [...views, ...extra, ...(inlaw ? [inlaw] : [])]
}

/** 한 묶음 아래 나무에 그려지는 사람 — kids = 자녀로 이어진 사람(뿌리 부부와 결혼으로 들어온 사람 빼고) */
function treePeople(t: FamilyTree, ix: Ix, root: string): { all: string[]; kids: string[] } {
  const all: string[] = []
  const kids: string[] = []
  const U = t.unions[root]
  for (const x of [U.h, U.w]) if (x) all.push(x)
  const walk = (p: string) => {
    all.push(p)
    kids.push(p)
    const ou = ix.ownU.get(p)
    if (!ou) return
    const sp = spouseOf(t, ix, p)
    if (sp) all.push(sp)
    t.unions[ou].kids.forEach(walk)
  }
  U.kids.forEach(walk)
  return { all, kids }
}

export function viewPeople(t: FamilyTree, ix: Ix, v: ViewSpec): string[] {
  if (v.mode === 'single') return [t.me]
  if (v.mode === 'tree') return treePeople(t, ix, v.root!).all
  const { L, R } = rootsOf(t, ix)
  return [...new Set([...treePeople(t, ix, L!).all, ...treePeople(t, ix, R!).all])]
}

/* ─────────────────────────────────────────────
   배치 — 윤곽선(contour)으로 자녀 나무를 나란히 붙이고 부모를 자녀 가운데 위에 둔다
   ───────────────────────────────────────────── */
interface TN {
  /** 칸(왼쪽부터 남편·아내) */
  boxes: string[]
  /** boxes 가운데 이 집 핏줄인 사람 — 뿌리는 −1 */
  blood: number
  union: string | null
  kids: TN[]
}

type Force = Map<string, { kid: string; at: 'first' | 'last' }>

function orderKids(u: Union, force: Force): string[] {
  const f = force.get(u.id)
  if (!f || !u.kids.includes(f.kid)) return u.kids
  const rest = u.kids.filter((k) => k !== f.kid)
  return f.at === 'first' ? [f.kid, ...rest] : [...rest, f.kid]
}

function buildTN(t: FamilyTree, ix: Ix, p: string, force: Force, seen: Set<string>): TN {
  if (seen.has(p)) throw new Error('loop')
  seen.add(p)
  const ou = ix.ownU.get(p)
  if (!ou) return { boxes: [p], blood: 0, union: null, kids: [] }
  const U = t.unions[ou]
  const boxes = [U.h, U.w].filter((x): x is string => !!x)
  for (const b of boxes) if (b !== p) { if (seen.has(b)) throw new Error('loop'); seen.add(b) }
  return { boxes, blood: boxes.indexOf(p), union: ou, kids: orderKids(U, force).map((k) => buildTN(t, ix, k, force, seen)) }
}

function rootTN(t: FamilyTree, ix: Ix, uid: string, force: Force): TN {
  const U = t.unions[uid]
  const seen = new Set<string>()
  const boxes = [U.h, U.w].filter((x): x is string => !!x)
  boxes.forEach((b) => seen.add(b))
  return { boxes, blood: -1, union: uid, kids: orderKids(U, force).map((k) => buildTN(t, ix, k, force, seen)) }
}

interface Sub { lc: number[]; rc: number[]; anchor: number; boxes: { pid: string; x: number; depth: number }[]; unions: string[] }

function lay(n: TN): Sub {
  const subs = n.kids.map(lay)
  const offs: number[] = []
  const fl: number[] = []
  const fr: number[] = []
  subs.forEach((s, i) => {
    let off = 0
    if (i > 0) {
      off = -Infinity
      for (let d = 0; d < Math.min(fr.length, s.lc.length); d++) off = Math.max(off, fr[d] + (d === 0 ? SIB_GAP : FAM_GAP) - s.lc[d])
      if (!Number.isFinite(off)) off = 0
    }
    offs.push(off)
    s.lc.forEach((v, d) => { fl[d] = fl[d] === undefined ? v + off : Math.min(fl[d], v + off) })
    s.rc.forEach((v, d) => { fr[d] = fr[d] === undefined ? v + off : Math.max(fr[d], v + off) })
  })
  const nb = n.boxes.length
  const unitW = nb === 0 ? 0 : nb * BOX_W + (nb - 1) * COUPLE_GAP
  const dropOff = nb === 2 ? BOX_W + COUPLE_GAP / 2 : nb === 1 ? BOX_W / 2 : 0
  let left = 0
  if (subs.length) {
    const a0 = offs[0] + subs[0].anchor
    const a1 = offs[subs.length - 1] + subs[subs.length - 1].anchor
    left = (a0 + a1) / 2 - dropOff
  }
  const boxes = n.boxes.map((pid, i) => ({ pid, x: left + i * (BOX_W + COUPLE_GAP), depth: 0 }))
  const unions = n.union && n.kids.length ? [n.union] : []
  subs.forEach((s, i) => {
    s.boxes.forEach((b) => boxes.push({ pid: b.pid, x: b.x + offs[i], depth: b.depth + 1 }))
    unions.push(...s.unions)
  })
  const lc = [nb ? left : Infinity, ...fl]
  const rc = [nb ? left + unitW : -Infinity, ...fr]
  const anchor = n.blood >= 0 ? left + n.blood * (BOX_W + COUPLE_GAP) + BOX_W / 2 : left + dropOff
  return { lc, rc, anchor, boxes, unions }
}

interface Pos { x: number; gen: number }

function treePositions(t: FamilyTree, ix: Ix, gens: Map<string, number>, root: string, force: Force): { pos: Map<string, Pos>; unions: Set<string> } {
  const tn = rootTN(t, ix, root, force)
  const s = lay(tn)
  const U = t.unions[root]
  const rootGen = U.h ? gens.get(U.h)! : U.w ? gens.get(U.w)! : gens.get(U.kids[0])! + 1
  const pos = new Map<string, Pos>()
  for (const b of s.boxes) pos.set(b.pid, { x: b.x, gen: rootGen - b.depth })
  return { pos, unions: new Set(s.unions) }
}

/** 친가·외가 — 아버지 줄기를 형제 중 맨 오른쪽, 어머니 줄기를 맨 왼쪽에 두고 부모 부부에서 맞붙인다 */
function hourglassPositions(t: FamilyTree, ix: Ix, gens: Map<string, number>): { pos: Map<string, Pos>; unions: Set<string> } {
  const { pu, L, R } = rootsOf(t, ix)
  const P = t.unions[pu!]
  const fa = P.h!, mo = P.w!
  const pathForce = (start: string, at: 'first' | 'last'): Force => {
    // 그 사람에서 남편 쪽으로 올라가며 '이 묶음에서는 이 자녀를 맨 끝/앞에'
    const f: Force = new Map()
    let cur: string | null = start
    for (let i = 0; i < 20 && cur; i++) {
      const up = ix.parentU.get(cur)
      if (!up) break
      f.set(up, { kid: cur, at })
      cur = t.unions[up].h
    }
    return f
  }
  const A = treePositions(t, ix, gens, L!, pathForce(fa, 'last'))
  const B = treePositions(t, ix, gens, R!, pathForce(mo, 'first'))
  // 부모 부부 아래(부모·나·형제·그 자손과 배우자)는 두 나무에 똑같이 그려진다
  const focus = new Set<string>([fa, mo, ...treePeople(t, ix, pu!).all])
  const dx = A.pos.get(fa)!.x - B.pos.get(fa)!.x
  for (const p of B.pos.values()) p.x += dx
  // 세대마다 친가 쪽 오른쪽 끝과 외가 쪽 왼쪽 끝이 겹치면 양쪽으로 벌린다(부모 부부와 그 아래는 그대로)
  const maxL = new Map<number, number>()
  const minR = new Map<number, number>()
  for (const [pid, p] of A.pos) if (!focus.has(pid)) maxL.set(p.gen, Math.max(maxL.get(p.gen) ?? -Infinity, p.x + BOX_W))
  for (const [pid, p] of B.pos) if (!focus.has(pid)) minR.set(p.gen, Math.min(minR.get(p.gen) ?? Infinity, p.x))
  let deficit = 0
  for (const [g, r] of maxL) { const l = minR.get(g); if (l !== undefined) deficit = Math.max(deficit, r + FAM_GAP - l) }
  const pos = new Map<string, Pos>()
  const left = Math.ceil(deficit / 2)
  const right = Math.max(0, deficit) - left
  for (const [pid, p] of A.pos) pos.set(pid, focus.has(pid) ? p : { x: p.x - (deficit > 0 ? left : 0), gen: p.gen })
  for (const [pid, p] of B.pos) if (!focus.has(pid)) pos.set(pid, { x: p.x + (deficit > 0 ? right : 0), gen: p.gen })
  return { pos, unions: new Set([...A.unions, ...B.unions]) }
}

export interface LBox { pid: string; x: number; y: number; gen: number }
export interface LCouple { x1: number; x2: number; y: number }
export interface LFamily {
  /** 부모에게서 내려오는 선 — 부부면 이중선 가운데, 한 분이면 칸 아래 가운데. 부모를 모르면 null */
  drop: { x: number; y: number } | null
  busY: number
  x1: number
  x2: number
  kids: { x: number; y: number }[]
}
export interface ChartLayout {
  boxes: LBox[]
  couples: LCouple[]
  families: LFamily[]
  rows: { gen: number; y: number }[]
  width: number
  height: number
  /** 이 보기에 부모·형제가 안 보이는 사람 → 그 집안이 그려진 보기 */
  elsewhere: { pid: string; view: string }[]
}

export function layoutView(t: FamilyTree, ix: Ix, v: ViewSpec, views?: ViewSpec[]): ChartLayout {
  const gens = generations(t, ix)
  let pos: Map<string, Pos>
  let unions: Set<string>
  if (v.mode === 'hourglass') ({ pos, unions } = hourglassPositions(t, ix, gens))
  else if (v.mode === 'tree') ({ pos, unions } = treePositions(t, ix, gens, v.root!, new Map()))
  else { pos = new Map([[t.me, { x: 0, gen: 0 }]]); unions = new Set() }

  const genList = [...pos.values()].map((p) => p.gen)
  const gMax = Math.max(...genList)
  const gMin = Math.min(...genList)
  const minX = Math.min(...[...pos.values()].map((p) => p.x))
  const maxX = Math.max(...[...pos.values()].map((p) => p.x + BOX_W))
  const ox = LABEL_W + PAD_X - minX
  const yOf = (g: number) => PAD_Y + (gMax - g) * ROW

  const boxes: LBox[] = [...pos.entries()]
    .map(([pid, p]) => ({ pid, x: Math.round(p.x + ox), y: yOf(p.gen), gen: p.gen }))
    .sort((a, b) => a.y - b.y || a.x - b.x)
  const at = new Map(boxes.map((b) => [b.pid, b]))

  const couples: LCouple[] = []
  const families: LFamily[] = []
  for (const u of Object.values(t.unions)) {
    const hb = u.h ? at.get(u.h) : undefined
    const wb = u.w ? at.get(u.w) : undefined
    if (hb && wb) couples.push({ x1: hb.x + BOX_W, x2: wb.x, y: hb.y + BOX_H / 2 })
    if (!unions.has(u.id)) continue
    const kids = u.kids.map((k) => at.get(k)).filter((b): b is LBox => !!b).map((b) => ({ x: b.x + BOX_W / 2, y: b.y }))
    if (!kids.length) continue
    const busY = kids[0].y - ROW_GAP / 2
    // 부부면 이중선 아래 줄에서, 한 분이면 칸 아래에서 내려온다
    const drop = hb && wb ? { x: (hb.x + BOX_W + wb.x) / 2, y: hb.y + BOX_H / 2 + COUPLE_LINE / 2 }
      : hb ? { x: hb.x + BOX_W / 2, y: hb.y + BOX_H } : wb ? { x: wb.x + BOX_W / 2, y: wb.y + BOX_H } : null
    const xs = [...kids.map((k) => k.x), ...(drop ? [drop.x] : [])]
    families.push({ drop, busY, x1: Math.min(...xs), x2: Math.max(...xs), kids })
  }

  const rows: { gen: number; y: number }[] = []
  for (let g = gMax; g >= gMin; g--) rows.push({ gen: g, y: yOf(g) })

  // 부모·형제가 다른 보기에 그려진 사람
  const elsewhere: { pid: string; view: string }[] = []
  if (views) {
    const viewUnions = new Map<string, Set<string>>()
    const unionsOf = (vv: ViewSpec) => {
      let s = viewUnions.get(vv.id)
      if (!s) {
        s = new Set(vv.mode === 'tree' ? treeUnions(t, ix, vv.root!) : vv.mode === 'hourglass' ? [...treeUnions(t, ix, rootsOf(t, ix).L!), ...treeUnions(t, ix, rootsOf(t, ix).R!)] : [])
        viewUnions.set(vv.id, s)
      }
      return s
    }
    for (const b of boxes) {
      const pu = ix.parentU.get(b.pid)
      if (!pu || unions.has(pu)) continue
      const target = views.find((vv) => vv.id !== v.id && unionsOf(vv).has(pu))
      if (target) elsewhere.push({ pid: b.pid, view: target.id })
    }
  }

  return {
    boxes, couples, families, rows,
    width: LABEL_W + PAD_X + (maxX - minX) + PAD_X,
    height: PAD_Y * 2 + (gMax - gMin) * ROW + BOX_H,
    elsewhere,
  }
}

/** 나무에서 자녀를 펼쳐 그리는 묶음 */
function treeUnions(t: FamilyTree, ix: Ix, root: string): string[] {
  const out: string[] = []
  const walk = (uid: string) => {
    const u = t.unions[uid]
    if (!u.kids.length) return
    out.push(uid)
    for (const k of u.kids) { const ou = ix.ownU.get(k); if (ou) walk(ou) }
  }
  walk(root)
  return out
}

/* ─────────────────────────────────────────────
   칸 글자
   ───────────────────────────────────────────── */
export function displayName(p: Person): string {
  return p.name.trim()
}

/** '1931–2012' · '1960년생' · 고인인데 연도를 모르면 '' */
export function yearsText(p: Person, hideLivingBirth = false): string {
  if (p.deceased) {
    if (p.birth && p.death) return `${p.birth}–${p.death}`
    if (p.birth) return `${p.birth}–`
    if (p.death) return `–${p.death}`
    return ''
  }
  if (!p.birth || hideLivingBirth) return ''
  return `${p.birth}년생`
}

const GEN_LABEL: Record<number, string> = { 4: '고조부모', 3: '증조부모', 2: '조부모', 1: '부모', 0: '나', [-1]: '자녀', [-2]: '손주', [-3]: '증손' }
export const genLabel = (g: number): string => GEN_LABEL[g] ?? ''

/** 화면 읽기 프로그램에 읽어 줄 한 칸 — '큰아버지 김민석, 1956년생' */
export function personAria(p: Person, label: string): string {
  const name = displayName(p)
  const years = yearsText(p)
  return [label, name ? `${p.deceased ? '고 ' : ''}${name}` : '이름 없음', years, p.deceased && !name ? '고인' : ''].filter(Boolean).join(', ')
}
