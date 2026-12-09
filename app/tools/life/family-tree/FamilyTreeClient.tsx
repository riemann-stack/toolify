'use client'
/* 우리 집 가계도 만들기 — 화면 (2026-12-09)
   ─ 가계도: 칸은 HTML 버튼, 선은 SVG. 배치는 familyTreeData.layoutView — 이미지(familyTreeImage)와 같은 좌표.
     칸 자리는 CSS translate 속성으로 둔다(누름 반응 scale이 칸 가운데를 기준으로 줄어들게, 다시 배치될 때 미끄러지게).
   ─ 칸을 누르면 아래에서 올라오는 편집 시트(dialog): 이름·출생 연도·고인(故)·별세 연도, 가족 더하기, 형제 순서, 지우기.
     가족을 더하면 시트가 새 사람으로 바뀌고 이름 칸에 바로 포커스(같은 입력칸을 쓰므로 누른 그 순간 키보드가 뜬다).
   ─ 저장: 이 기기 localStorage(youtil:family-tree:tree-v1)만. 서버·링크로 보내지 않는다. 옮기거나 지켜 두려면 백업 파일(JSON).
   ─ 편집기라 결과 띠·영수증·보관함 저장 줄을 붙이지 않는다 — 알림은 화면 읽기용 숨은 aria-live 줄. */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ChangeEvent } from 'react'
import { flushSync } from 'react-dom'
import Link from 'next/link'
import UiIcon from '@/components/UiIcon'
import { todayStr } from '@/lib/date'
import s from './familyTree.module.css'
import {
  STORAGE_KEY, NAME_MAX, TITLE_MAX, DEFAULT_TITLE, BOX_W, BOX_H, COUPLE_LINE, LABEL_W, YEAR_MIN, YEAR_MAX, ADD_KINDS,
  indexTree, generations, kinInfo, listViews, viewPeople, layoutView, addOptions, addRelative, addLabel,
  updatePerson, moveSibling, removalSet, removePerson, setSex, canChangeSex, defaultTree, sampleTree, isPristine,
  parseTree, cleanYear, cleanTitle, displayName, yearsText, genLabel, personAria,
  type FamilyTree, type AddKind, type PersonPatch, type Sex, type ViewSpec,
} from './familyTreeData'
import { renderTreeImage } from './familyTreeImage'

const OPTS_KEY = 'youtil:family-tree:opts-v1'
/** 자동 배율 — 화면 폭에 맞추되 칸 글자가 너무 작아지지 않게 0.8배까지만 줄이고 그다음은 옆으로 밀어 본다 */
const MIN_AUTO = 0.8
const ZOOM_MIN = 0.3
const ZOOM_MAX = 1.5
const HISTORY_MAX = 50
const PAGE_URL = 'https://youtil.kr/tools/life/family-tree'

type ShareNavigator = Navigator & { canShare?: (data: ShareData) => boolean }

/* ── 칸 글자 맞춤 — 한글·한자 한 글자 = 1, 그 밖(숫자·라틴·공백) = 0.56 ── */
const WIDE = /[ᄀ-ᇿ㄰-㆏가-힯㐀-䶿一-鿿豈-﫿]/
function units(str: string): number {
  let u = 0
  for (const ch of str) u += WIDE.test(ch) ? 1 : 0.56
  return u
}
/** 칸 안쪽 폭(테두리 1.5×2 + 여백 4×2를 뺀 값) */
const INNER = BOX_W - 11
/** 이름 — 16px, 넘치면 14 → 13px, 그래도 넘치면 말줄임 */
function nameSize(shown: string): string {
  const u = units(shown)
  return u * 16 <= INNER ? '' : u * 14 <= INNER ? s.bName14 : s.bName13
}
/** 호칭 — 13px 그대로 두고 넘치는 만큼 옆으로만 좁힌다(외증조할머니·고종사촌의 아들) */
function squeeze(label: string, avail: number): CSSProperties | undefined {
  const w = units(label) * 13
  if (w <= avail) return undefined
  return { scale: `${Math.max(0.66, avail / w).toFixed(3)} 1` }
}

/** 받침이 있으면 a, 없으면 b — '큰아버지를', '큰어머니를', '사촌을' */
function josa(word: string, a: string, b: string): string {
  const c = word.charCodeAt(word.length - 1)
  if (c < 0xac00 || c > 0xd7a3) return b
  return (c - 0xac00) % 28 ? a : b
}

/** 아이폰 공유 시트(파일 받기) → 안 되면 내려받기. 누른 그 순간에 부르도록 await 전에 share를 연다 */
async function shareOrDownload(file: File, text?: string): Promise<'shared' | 'cancel' | 'downloaded'> {
  const nav = navigator as ShareNavigator
  if (typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [file] })) {
    try {
      await nav.share(text ? { files: [file], text } : { files: [file] })
      return 'shared'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancel'
    }
  }
  const href = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = href
  a.download = file.name
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(href), 30_000)
  return 'downloaded'
}

const fileSafe = (v: string) => v.replace(/[\\/:*?"<>|·]+/g, '').trim().replace(/\s+/g, '-') || '가계도'

export default function FamilyTreeClient() {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const [tree, setTree] = useState<FamilyTree>(() => defaultTree())
  /** 예시를 보는 동안의 나무 — 저장하지 않는다 */
  const [sample, setSample] = useState<FamilyTree | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [animOk, setAnimOk] = useState(false)
  const [sel, setSel] = useState<{ id: string; label: string }>({ id: 'main', label: '' })
  const [editId, setEditId] = useState<string | null>(null)
  const [birthText, setBirthText] = useState('')
  const [deathText, setDeathText] = useState('')
  const [why, setWhy] = useState<string | null>(null)
  const [moved, setMoved] = useState<string | null>(null)
  const [confirmDel, setConfirmDel] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [zoom, setZoom] = useState<'auto' | number>('auto')
  const [paneW, setPaneW] = useState(0)
  const [hideBirth, setHideBirth] = useState(false)
  const [toast, setToast] = useState<{ id: number; msg: string; undo: boolean } | null>(null)
  const [announce, setAnnounce] = useState('')
  const [shareMsg, setShareMsg] = useState('')
  const [histLen, setHistLen] = useState(0)
  const [imgTick, setImgTick] = useState(0)

  const history = useRef<FamilyTree[]>([])
  const sessionPushed = useRef(false)
  const dlgRef = useRef<HTMLDialogElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const sheetBodyRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const fileInRef = useRef<HTMLInputElement>(null)
  const imgRef = useRef<File | null>(null)
  const centerReq = useRef(true)
  const revealReq = useRef<string | null>(null)
  const keepCenter = useRef<number | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)
  const shareTimer = useRef<number | undefined>(undefined)

  const cur = sample ?? tree
  const ix = useMemo(() => indexTree(cur), [cur])
  const gens = useMemo(() => generations(cur, ix), [cur, ix])
  const kin = useMemo(() => kinInfo(cur, ix), [cur, ix])
  const views = useMemo(() => listViews(cur, ix), [cur, ix])
  const view: ViewSpec = views.find((v) => v.id === sel.id) ?? views.find((v) => v.label === sel.label) ?? views[0]
  const L = useMemo(() => layoutView(cur, ix, view, views), [cur, ix, view, views])
  const total = Object.keys(cur.people).length
  const titleShown = cur.title.trim() || DEFAULT_TITLE

  /* ── 불러오기·저장 ── */
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const t = parseTree(JSON.parse(raw))
        if (t) setTree(t)
      }
      const o = localStorage.getItem(OPTS_KEY)
      if (o) {
        const j: unknown = JSON.parse(o)
        if (j && typeof j === 'object' && (j as { hideBirth?: unknown }).hideBirth === true) setHideBirth(true)
      }
    } catch { /* 저장소를 못 쓰면 처음 화면 그대로 */ }
    centerReq.current = true
    setLoaded(true)
  }, [])
  useEffect(() => {
    if (!loaded || typeof window === 'undefined') return
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(tree)) } catch { /* 가득 찼거나 막힘 — 화면은 그대로 */ }
  }, [tree, loaded])
  useEffect(() => {
    if (!loaded || typeof window === 'undefined') return
    try { localStorage.setItem(OPTS_KEY, JSON.stringify({ hideBirth })) } catch { /* 무시 */ }
  }, [hideBirth, loaded])
  // 불러온 나무를 한 번 그린 뒤부터 칸이 움직인다(처음부터 미끄러지면 어지럽다)
  useEffect(() => {
    if (!loaded) return
    const r = requestAnimationFrame(() => setAnimOk(true))
    return () => cancelAnimationFrame(r)
  }, [loaded])

  // 고른 보기가 사라졌으면(나무가 바뀜) 같은 이름 → 첫 보기로 맞춘다
  useEffect(() => {
    if (view.id !== sel.id || view.label !== sel.label) setSel({ id: view.id, label: view.label })
  }, [view, sel])

  /* ── 화면 폭·배율 ── */
  useEffect(() => {
    const el = scrollerRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width
      if (w) setPaneW(Math.round(w))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const fit = paneW > 0 ? paneW / L.width : 1
  const scale: number | null = zoom === 'auto' ? (paneW > 0 ? Math.min(1, Math.max(MIN_AUTO, fit)) : null) : zoom

  // 나를 가운데로(처음·보기 바꿈·배율 바꿈), 새로 더한 칸이 화면 밖이면 그쪽으로
  useLayoutEffect(() => {
    const el = scrollerRef.current
    if (!el || scale === null) return
    if (keepCenter.current !== null) {
      el.scrollLeft = keepCenter.current * scale - el.clientWidth / 2
      keepCenter.current = null
    } else if (centerReq.current) {
      centerReq.current = false
      const me = L.boxes.find((b) => b.pid === cur.me)
      const target = me ? (me.x + BOX_W / 2) * scale : (L.width * scale) / 2
      el.scrollLeft = target - el.clientWidth / 2
    }
    const rid = revealReq.current
    if (rid) {
      revealReq.current = null
      const b = L.boxes.find((x) => x.pid === rid)
      if (b) {
        const l = b.x * scale
        const r = (b.x + BOX_W) * scale
        if (l < el.scrollLeft + 8 || r > el.scrollLeft + el.clientWidth - 8) {
          const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
          el.scrollTo({ left: (l + r) / 2 - el.clientWidth / 2, behavior: reduce ? 'auto' : 'smooth' })
        }
      }
    }
  }, [L, scale, cur.me])

  /* ── 알림 ── */
  const say = (m: string) => setAnnounce(m)
  const showToast = (msg: string, undo: boolean) => {
    setToast({ id: Date.now(), msg, undo })
    say(msg)
  }
  useEffect(() => {
    if (!toast) return
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), toast.undo ? 7000 : 3500)
    return () => window.clearTimeout(toastTimer.current)
  }, [toast])
  const flashShare = (m: string) => {
    setShareMsg(m)
    window.clearTimeout(shareTimer.current)
    shareTimer.current = window.setTimeout(() => setShareMsg(''), 3000)
  }
  useEffect(() => () => window.clearTimeout(shareTimer.current), [])

  /* ── 고치기(되돌리기 기록) ── */
  const pushHistory = () => {
    history.current.push(cur)
    if (history.current.length > HISTORY_MAX) history.current.shift()
    setHistLen(history.current.length)
  }
  const commit = (next: FamilyTree, push = true) => {
    if (next === cur) return
    if (push) pushHistory()
    if (sample) setSample(next)
    else setTree(next)
  }
  const clearHistory = () => {
    history.current = []
    setHistLen(0)
  }
  const undo = () => {
    const prev = history.current.pop()
    setHistLen(history.current.length)
    if (!prev) return
    if (sample) setSample(prev)
    else setTree(prev)
    setToast(null)
    sessionPushed.current = false
    if (editId && !prev.people[editId]) closeSheet()
    else if (editId) {
      const p = prev.people[editId]
      setBirthText(p.birth ? String(p.birth) : '')
      setDeathText(p.death ? String(p.death) : '')
    }
    say('한 단계 되돌렸어요')
  }

  /* ── 편집 시트 ── */
  const ep = editId ? cur.people[editId] ?? null : null
  const info = editId ? kin.get(editId) ?? null : null
  const opts = useMemo(() => (editId && cur.people[editId] ? addOptions(cur, ix, gens, editId) : null), [cur, ix, gens, editId])

  function openEditor(pid: string) {
    const p = cur.people[pid]
    if (!p) return
    const d = dlgRef.current
    if (d && !d.open) {
      try { d.showModal() } catch { d.setAttribute('open', '') }
    }
    // 시트 내용을 이 누름 안에서 바로 그려야 이름 칸에 포커스할 수 있다(아이폰은 누른 그 순간의 포커스만 키보드를 띄운다)
    flushSync(() => {
      setEditId(pid)
      setBirthText(p.birth ? String(p.birth) : '')
      setDeathText(p.death ? String(p.death) : '')
      setWhy(null)
      setMoved(null)
      setConfirmDel(false)
    })
    sessionPushed.current = false
    sheetBodyRef.current?.scrollTo({ top: 0 })
    // 이름이 빈 칸은 이름부터 넣게 — 키보드를 바로 띄운다
    if (!displayName(p)) nameRef.current?.focus()
  }
  function closeSheet() {
    const d = dlgRef.current
    if (d?.open) d.close()
    else setEditId(null)
  }
  const onSheetClose = () => {
    setEditId(null)
    setConfirmDel(false)
    setWhy(null)
    setMoved(null)
  }

  const edit = (patch: PersonPatch) => {
    if (!editId) return
    commit(updatePerson(cur, editId, patch), !sessionPushed.current)
    sessionPushed.current = true
  }
  const onYear = (which: 'birth' | 'death') => (e: ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value.replace(/\D/g, '').slice(0, 4)
    if (which === 'birth') setBirthText(v)
    else setDeathText(v)
    if (v === '') edit({ [which]: null })
    else if (v.length === 4) {
      const y = cleanYear(v)
      if (y !== null) edit({ [which]: y })
    }
  }
  const yearBad = (v: string) => v.length > 0 && (v.length < 4 || cleanYear(v) === null)

  function add(kind: AddKind) {
    if (!editId || !opts) return
    const o = opts[kind]
    if (!o.ok) {
      setWhy(o.why ?? null)
      return
    }
    const r = addRelative(cur, editId, kind)
    if (!r) return
    commit(r.tree)
    // 새 사람이 지금 보기에 그려지지 않으면(할머니의 부모 → '할머니 집안') 그 보기로 옮긴다
    const nix = indexTree(r.tree)
    const nviews = listViews(r.tree, nix)
    const cv = nviews.find((v) => v.id === view.id) ?? nviews.find((v) => v.label === view.label) ?? nviews[0]
    let note: string | null = null
    if (!viewPeople(r.tree, nix, cv).includes(r.id)) {
      const tv = nviews.find((v) => viewPeople(r.tree, nix, v).includes(r.id))
      if (tv) {
        setSel({ id: tv.id, label: tv.label })
        centerReq.current = true
        note = `‘${tv.label}’ 보기로 옮겼어요 — 위의 보기 버튼으로 오갈 수 있어요`
      }
    }
    const label = kinInfo(r.tree, nix).get(r.id)?.label ?? addLabel(kind, cur.people[editId].sex)
    setEditId(r.id)
    setBirthText('')
    setDeathText('')
    setWhy(null)
    setMoved(note)
    setConfirmDel(false)
    sessionPushed.current = false
    revealReq.current = r.id
    say(`${label} 칸을 더했어요. 이름을 넣어 주세요`)
    // 같은 입력칸이라 누른 그 순간 포커스하면 아이폰에서도 키보드가 뜬다
    nameRef.current?.focus()
    sheetBodyRef.current?.scrollTo({ top: 0 })
  }

  function move(dir: -1 | 1) {
    if (!editId) return
    commit(moveSibling(cur, editId, dir))
    sessionPushed.current = false
    say(dir < 0 ? '한 칸 손위로 옮겼어요' : '한 칸 손아래로 옮겼어요')
  }
  function changeSex(sex: Sex) {
    if (!editId) return
    commit(setSex(cur, editId, sex))
    sessionPushed.current = false
  }
  function removeCurrent() {
    if (!editId) return
    const gone = removalSet(cur, editId)
    const label = kin.get(editId)?.label ?? '가족'
    commit(removePerson(cur, editId))
    closeSheet()
    showToast(gone.length > 1 ? `${label} 등 ${gone.length}명을 지웠어요` : `${label}${josa(label, '을', '를')} 지웠어요`, true)
  }

  /* ── 나무 통째로 ── */
  const goView = (v: ViewSpec) => {
    setSel({ id: v.id, label: v.label })
    centerReq.current = true
  }
  function setMine(sex: Sex) {
    if (cur.people[cur.me].sex === sex) return
    commit(setSex(cur, cur.me, sex))
    say(sex === 'm' ? '나를 남성으로 바꿨어요' : '나를 여성으로 바꿨어요')
  }
  function openSample() {
    clearHistory()
    setSample(sampleTree())
    setSel({ id: 'main', label: '' })
    centerReq.current = true
    say('예시 가계도를 열었어요. 고쳐도 저장되지 않아요')
  }
  function closeSample() {
    clearHistory()
    setSample(null)
    setSel({ id: 'main', label: '' })
    centerReq.current = true
    say('내 가계도로 돌아왔어요')
  }
  function resetTree() {
    commit(defaultTree(tree.people[tree.me].sex))
    setSel({ id: 'main', label: '' })
    setConfirmReset(false)
    centerReq.current = true
    showToast('처음 화면으로 돌렸어요', true)
  }
  async function saveBackup() {
    const day = todayStr()
    const data = JSON.stringify({ app: 'youtil.kr 우리 집 가계도 만들기', saved: day, ...tree })
    const file = new File([data], `${fileSafe(tree.title || DEFAULT_TITLE)}-백업-${day}.json`, { type: 'application/json' })
    const r = await shareOrDownload(file)
    if (r === 'downloaded') showToast('백업 파일을 내려받았어요', false)
  }
  async function onBackupFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.size > 2_000_000) {
      showToast('파일이 너무 커요 — 가계도 백업 파일을 골라 주세요', false)
      return
    }
    try {
      const t = parseTree(JSON.parse(await f.text()))
      if (!t) throw new Error('bad')
      history.current.push(tree)
      setHistLen(history.current.length)
      setTree(t)
      setSel({ id: 'main', label: '' })
      centerReq.current = true
      showToast(`백업을 불러왔어요 — ${Object.keys(t.people).length}명`, true)
    } catch {
      showToast('가계도 백업 파일이 아니에요', false)
    }
  }

  /* ── 이미지 — 바뀌면 0.7초 뒤 미리 그려 두고, 누르는 순간 공유 시트로(사파리 제한) ── */
  const fileBase = `${fileSafe(titleShown)}${view.id === 'main' ? '' : `-${fileSafe(view.label)}`}`
  useEffect(() => {
    imgRef.current = null
    let alive = true
    const t = window.setTimeout(() => {
      const [y, m, d] = todayStr().split('-')
      renderTreeImage({
        tree: cur, layout: L, kin, title: titleShown,
        subtitle: `${view.label} · ${L.boxes.length}명 · ${y}. ${Number(m)}. ${Number(d)}.`,
        hideLivingBirth: hideBirth,
      }).then((b) => {
        if (alive && b) imgRef.current = new File([b], `${fileBase}.png`, { type: 'image/png' })
      }).catch(() => { /* 그리기 실패 — 누르면 다시 그린다 */ })
    }, 700)
    return () => { alive = false; window.clearTimeout(t) }
  }, [cur, L, kin, view, hideBirth, titleShown, fileBase, imgTick])
  async function shareImage() {
    const file = imgRef.current
    if (!file) {
      setImgTick((n) => n + 1)
      flashShare('그림을 준비하고 있어요. 잠시 뒤 한 번 더 눌러 주세요')
      return
    }
    const r = await shareOrDownload(file, `${titleShown} — 우리 집 가계도 만들기 ${PAGE_URL}`)
    if (r === 'downloaded') flashShare('이미지를 내려받았어요')
  }

  /* ── 배율 ── */
  const zoomTo = (next: number) => {
    const el = scrollerRef.current
    const base = scale ?? 1
    if (el) keepCenter.current = (el.scrollLeft + el.clientWidth / 2) / base
    setZoom(Math.round(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, next)) * 100) / 100)
  }
  const fitAll = () => {
    setZoom(Math.max(ZOOM_MIN, Math.min(1, fit)))
    centerReq.current = true
  }

  /* ── 그릴 값 ── */
  const linesD = useMemo(() => {
    const d: string[] = []
    for (const c of L.couples) {
      d.push(`M${c.x1} ${c.y - COUPLE_LINE / 2}H${c.x2}M${c.x1} ${c.y + COUPLE_LINE / 2}H${c.x2}`)
    }
    for (const f of L.families) {
      if (f.drop) d.push(`M${f.drop.x} ${f.drop.y}V${f.busY}`)
      if (f.x2 > f.x1) d.push(`M${f.x1} ${f.busY}H${f.x2}`)
      for (const k of f.kids) d.push(`M${k.x} ${f.busY}V${k.y}`)
    }
    return d.join('')
  }, [L])
  const elsewhere = useMemo(() => new Map(L.elsewhere.map((e) => [e.pid, views.find((v) => v.id === e.view) ?? null])), [L, views])
  const sib = useMemo(() => {
    if (!editId) return null
    const pu = ix.parentU.get(editId)
    if (!pu) return null
    const kids = cur.unions[pu].kids
    return kids.length > 1 ? { i: kids.indexOf(editId), n: kids.length } : null
  }, [cur, ix, editId])
  /** 편집 중인 사람의 윗대가 그려진 다른 보기, 또는 지금 보기에 없는 사람이 그려진 보기 */
  const otherView = useMemo(() => {
    if (!editId) return null
    const e = elsewhere.get(editId)
    if (e) return { v: e, kind: 'up' as const }
    if (!L.boxes.some((b) => b.pid === editId)) {
      const v = views.find((vv) => viewPeople(cur, ix, vv).includes(editId))
      if (v) return { v, kind: 'here' as const }
    }
    return null
  }, [editId, elsewhere, L, views, cur, ix])
  const goneNames = useMemo(() => {
    if (!editId || !confirmDel) return []
    return removalSet(cur, editId).filter((p) => p !== editId).map((p) => displayName(cur.people[p]) || kin.get(p)?.label || '가족')
  }, [editId, confirmDel, cur, kin])
  const people = useMemo(() => {
    const rows = Object.values(cur.people).map((p) => ({ p, g: gens.get(p.id) ?? 0, k: kin.get(p.id) }))
    rows.sort((a, b) => b.g - a.g || (a.k?.steps.length ?? 0) - (b.k?.steps.length ?? 0) || (a.k?.label ?? '').localeCompare(b.k?.label ?? '', 'ko'))
    return rows
  }, [cur, gens, kin])

  const stageStyle = {
    '--w': L.width,
    '--h': L.height,
    ...(scale !== null ? { '--s': scale } : {}),
  } as CSSProperties
  const meSex = cur.people[cur.me].sex

  return (
    <div className={s.wrap}>
      {/* 나 · 보기 */}
      <div className={s.topRow}>
        <span className={s.topLabel} id={`${uid}-me`}>나는</span>
        <div className={s.seg} role="group" aria-labelledby={`${uid}-me`}>
          <button type="button" aria-pressed={meSex === 'm'} onClick={() => setMine('m')}>남성</button>
          <button type="button" aria-pressed={meSex === 'f'} onClick={() => setMine('f')}>여성</button>
        </div>
        <span className={s.count}>{total}명</span>
      </div>
      {views.length > 1 && (
        <div className={`ui-chips ui-scroll ${s.views}`} role="group" aria-label="가계도 보기">
          {views.map((v) => (
            <button key={v.id} type="button" className="ui-chip" aria-pressed={v.id === view.id} onClick={() => goView(v)}>{v.label}</button>
          ))}
        </div>
      )}

      {sample && (
        <div className={s.sampleBar}>
          <p>예시 가계도예요(지어낸 이름). 눌러서 고쳐 봐도 저장되지 않아요.</p>
          <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={closeSample}>내 가계도로 돌아가기</button>
        </div>
      )}

      {/* 종이 — 제목 · 가계도 · 범례 */}
      <section className={s.paper} aria-label={`${titleShown} — ${view.label}`}>
        <div className={s.paperBar}>
          <button type="button" className={s.iconBtn} onClick={undo} disabled={histLen === 0} aria-label="되돌리기">
            <UiIcon name="undo" size={18} /><span className={s.iconTxt}>되돌리기</span>
          </button>
          <div className={s.zoom} role="group" aria-label="크기">
            <button type="button" className={s.iconBtn} onClick={() => zoomTo((scale ?? 1) / 1.25)} disabled={(scale ?? 1) <= ZOOM_MIN} aria-label="작게"><UiIcon name="minus" size={18} /></button>
            <span className={s.zoomVal} aria-hidden="true">{scale !== null ? `${Math.round(scale * 100)}%` : ''}</span>
            <button type="button" className={s.iconBtn} onClick={() => zoomTo((scale ?? 1) * 1.25)} disabled={(scale ?? 1) >= ZOOM_MAX} aria-label="크게"><UiIcon name="plus" size={18} /></button>
            <button type="button" className={s.iconBtn} onClick={fitAll} aria-label="전체 — 한 화면에 모두 보기"><UiIcon name="maximize" size={18} /><span className={s.iconTxt}>전체</span></button>
          </div>
        </div>
        <div className={s.titleRow}>
          <input
            className={s.titleInput}
            value={cur.title}
            onChange={(e) => commit({ ...cur, title: cleanTitle(e.target.value) }, false)}
            onBlur={() => { if (!cur.title.trim()) commit({ ...cur, title: DEFAULT_TITLE }, false) }}
            maxLength={TITLE_MAX}
            placeholder={DEFAULT_TITLE}
            aria-label="가계도 이름"
            autoComplete="off"
            enterKeyHint="done"
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          />
        </div>
        <p className={s.paperSub}>{view.label} · {L.boxes.length}명{L.boxes.length !== total ? ` (전체 ${total}명)` : ''}</p>

        <div className={s.scroller} ref={scrollerRef}>
          <div className={s.sizer} style={stageStyle}>
            <div className={`${s.stage} ${animOk ? s.ready : ''}`} style={{ width: L.width, height: L.height }}>
              {L.rows.map((r, i) => (
                <div key={r.gen} className={`${s.band} ${i % 2 ? s.bandOn : ''}`} style={{ top: r.y - 10, height: BOX_H + 20 }}>
                  <span className={s.gen} style={{ width: LABEL_W }}>{genLabel(r.gen)}</span>
                </div>
              ))}
              <svg key={linesD} className={s.lines} width={L.width} height={L.height} viewBox={`0 0 ${L.width} ${L.height}`} aria-hidden="true" focusable="false">
                <path d={linesD} />
              </svg>
              {L.boxes.map((b) => {
                const p = cur.people[b.pid]
                const k = kin.get(b.pid)
                const me = b.pid === cur.me
                const name = displayName(p)
                const shown = p.deceased ? (name ? `故 ${name}` : '故') : name
                const label = me ? '나' : k?.label ?? ''
                const yrs = yearsText(p)
                return (
                  <button
                    key={b.pid}
                    type="button"
                    className={`${s.box} ${p.sex === 'f' ? s.boxF : ''} ${me ? s.boxMe : ''} ${p.deceased ? s.boxDead : ''}`}
                    style={{ translate: `${b.x}px ${b.y}px`, width: BOX_W, height: BOX_H }}
                    onClick={() => openEditor(b.pid)}
                    aria-haspopup="dialog"
                    aria-label={`${personAria(p, label)} — 고치기`}
                  >
                    <span className={s.bLabel} style={squeeze(label, p.deceased ? INNER - 18 : INNER)}>{label}</span>
                    {shown ? (
                      <span className={`${s.bName} ${nameSize(shown)}`}>
                        {p.deceased ? <><span className={s.bGo}>故</span>{name ? ` ${name}` : ''}</> : name}
                      </span>
                    ) : (
                      <span className={s.bEmpty}>이름 입력</span>
                    )}
                    {yrs && <span className={s.bYears}>{yrs}</span>}
                  </button>
                )
              })}
              {[...elsewhere.entries()].map(([pid, v]) => {
                const b = L.boxes.find((x) => x.pid === pid)
                if (!b || !v) return null
                return (
                  <button
                    key={`up-${pid}`}
                    type="button"
                    className={s.upTab}
                    style={{ translate: `${b.x - 10}px ${b.y - 10}px` }}
                    onClick={() => goView(v)}
                    aria-label={`${kin.get(pid)?.label ?? ''}의 윗대 — ‘${v.label}’ 보기`}
                    title={`‘${v.label}’ 보기`}
                  >
                    <UiIcon name="arrow-u" size={14} />
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <div className={s.legend} aria-hidden="true">
          <span><svg viewBox="0 0 22 12" className={s.lgSvg}><path d="M1 3.5H21M1 8.5H21" /></svg>부부</span>
          <span><svg viewBox="0 0 22 12" className={s.lgSvg}><path d="M11 0V6M3 6H19M3 6V12M19 6V12" /></svg>자녀</span>
          <span><i className={s.lgBox} />남성</span>
          <span><i className={`${s.lgBox} ${s.lgBoxF}`} />여성</span>
          <span><i className={`${s.lgBox} ${s.lgBoxDead}`} />故 돌아가신 분</span>
          {L.elsewhere.length > 0 && <span><i className={s.lgUp}><UiIcon name="arrow-u" size={12} /></i>윗대는 다른 보기에</span>}
        </div>
      </section>

      <p className={s.hint}>칸을 누르면 이름·출생 연도를 넣고 부모·형제·배우자·자녀를 더할 수 있어요. 호칭은 <b>나</b>를 기준으로 저절로 붙어요.</p>

      {/* 저장·공유 */}
      <div className={s.actions}>
        <button type="button" className="ui-btn ui-btn-primary" onClick={shareImage}>
          <UiIcon name="share" size={18} />이미지로 저장·공유
        </button>
        {!sample && isPristine(tree) && (
          <button type="button" className="ui-btn ui-btn-outline" onClick={openSample}>예시 가계도 보기</button>
        )}
      </div>
      <p className={s.shareNote} aria-live="polite">{shareMsg || `지금 보기(${view.label})를 그림 한 장으로 — 이름은 이 그림과 이 기기에만 남아요`}</p>

      {!sample && (
        <details className={`ui-opts ${s.opts}`}>
          <summary>
            <span className="ui-optsL">백업·설정</span>
            <span className="ui-optsV">이 기기에만 저장 · <b>{total}명</b>{hideBirth ? ' · 그림에서 출생 연도 숨김' : ''}</span>
            <span className="ui-optsBtn">열기<UiIcon name="chev-d" size={16} /></span>
          </summary>
          <div className="ui-optsBody">
            <label className={s.check}>
              <input type="checkbox" checked={hideBirth} onChange={(e) => setHideBirth(e.target.checked)} />
              <span>그림에서 살아 계신 분의 출생 연도 빼기<small>단톡방·SNS에 올릴 때 — 화면과 백업에는 그대로 남아요</small></span>
            </label>
            <p className={s.optText}>가계도는 이 기기의 브라우저에만 저장돼요. 다른 기기로 옮기거나 오래 지켜 두려면 백업 파일을 받아 두세요(파일 앱·드라이브에 저장).</p>
            <div className={s.optBtns}>
              <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={saveBackup}><UiIcon name="download" size={16} />백업 파일 받기</button>
              <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => fileInRef.current?.click()}><UiIcon name="upload" size={16} />백업 불러오기</button>
              <input ref={fileInRef} type="file" accept=".json,application/json,text/plain" className="srOnly" tabIndex={-1} aria-hidden="true" onChange={onBackupFile} />
            </div>
            <div className={s.optBtns}>
              {!confirmReset ? (
                <button type="button" className={`ui-btn ui-btn-sm ${s.dangerGhost}`} onClick={() => setConfirmReset(true)}><UiIcon name="refresh" size={16} />처음부터 다시 만들기</button>
              ) : (
                <div className={s.confirm} role="alert">
                  <p>{total}명을 모두 지우고 처음 7칸으로 돌릴까요? 바로 아래 알림에서 되돌릴 수 있어요.</p>
                  <div className={s.optBtns}>
                    <button type="button" className={`ui-btn ui-btn-sm ${s.dangerSolid}`} onClick={resetTree}>모두 지우기</button>
                    <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => setConfirmReset(false)}>그만두기</button>
                  </div>
                </div>
              )}
              {!isPristine(tree) && <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={openSample}>예시 가계도 보기</button>}
            </div>
          </div>
        </details>
      )}

      <details className={`ui-opts ${s.opts}`}>
        <summary>
          <span className="ui-optsL">가족 목록</span>
          <span className="ui-optsV"><b>{total}명</b> · 호칭·이름·연도를 표로</span>
          <span className="ui-optsBtn">열기<UiIcon name="chev-d" size={16} /></span>
        </summary>
        <div className="ui-optsBody">
          <div className={s.listScroll}>
            <table className={s.list}>
              <caption className="srOnly">가족 목록 — 위 세대부터</caption>
              <thead>
                <tr><th scope="col">세대</th><th scope="col">호칭</th><th scope="col">이름</th><th scope="col">연도</th></tr>
              </thead>
              <tbody>
                {people.map(({ p, g, k }) => (
                  <tr key={p.id} className={p.id === cur.me ? s.listMe : undefined}>
                    <td>{genLabel(g)}</td>
                    <td>{p.id === cur.me ? '나' : k?.label ?? ''}</td>
                    <td>
                      <button type="button" className={s.listBtn} onClick={() => openEditor(p.id)}>
                        {p.deceased ? '故 ' : ''}{displayName(p) || '이름 입력'}
                      </button>
                    </td>
                    <td className={s.listYrs}>{yearsText(p) || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </details>

      {/* 편집 시트 */}
      <dialog
        ref={dlgRef}
        className={s.sheet}
        aria-labelledby={`${uid}-st`}
        onClose={onSheetClose}
        onClick={(e) => { if (e.target === e.currentTarget) closeSheet() }}
      >
        {ep && info && opts && (
          <div className={s.sheetBody} ref={sheetBodyRef}>
            <div className={s.grab} aria-hidden="true" />
            <div className={s.sheetHead}>
              <div className={s.sheetHeadText}>
                <p className={s.sheetTitle} id={`${uid}-st`}>
                  {ep.id === cur.me ? '나' : info.label}
                  {displayName(ep) && <span className={s.sheetName}>{ep.deceased ? '故 ' : ''}{displayName(ep)}</span>}
                </p>
                <p className={s.sheetPath}>
                  {ep.id === cur.me ? '가계도의 기준 — 호칭은 모두 나에게서 셉니다' : [info.path, info.chon].filter(Boolean).join(' · ')}
                </p>
              </div>
              <button type="button" className={s.doneBtn} onClick={closeSheet}>완료</button>
            </div>

            {moved && <p className={s.moved}>{moved}</p>}

            <div className={s.field}>
              <label className={s.fLabel} htmlFor={`${uid}-name`}>이름</label>
              <div className="ui-input ui-text ui-sm">
                <input
                  id={`${uid}-name`}
                  ref={nameRef}
                  type="text"
                  value={ep.name}
                  maxLength={NAME_MAX}
                  autoComplete="off"
                  enterKeyHint="done"
                  placeholder={ep.id === cur.me ? '내 이름' : `${info.label} 이름`}
                  onChange={(e) => edit({ name: e.target.value })}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
                />
              </div>
            </div>

            <div className={s.years}>
              <div className={s.field}>
                <label className={s.fLabel} htmlFor={`${uid}-birth`}>출생 연도</label>
                <div className="ui-input ui-sm">
                  <input
                    id={`${uid}-birth`}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={4}
                    autoComplete="off"
                    value={birthText}
                    placeholder="예: 1960"
                    onChange={onYear('birth')}
                    onBlur={() => setBirthText(ep.birth ? String(ep.birth) : '')}
                    aria-invalid={yearBad(birthText) || undefined}
                    aria-describedby={yearBad(birthText) ? `${uid}-ybad` : undefined}
                  />
                  <span className="ui-unit">년</span>
                </div>
              </div>
              {ep.deceased && (
                <div className={s.field}>
                  <label className={s.fLabel} htmlFor={`${uid}-death`}>별세 연도</label>
                  <div className="ui-input ui-sm">
                    <input
                      id={`${uid}-death`}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={4}
                      autoComplete="off"
                      value={deathText}
                      placeholder="모르면 비워 두기"
                      onChange={onYear('death')}
                      onBlur={() => setDeathText(ep.death ? String(ep.death) : '')}
                      aria-invalid={yearBad(deathText) || undefined}
                      aria-describedby={yearBad(deathText) ? `${uid}-ybad` : undefined}
                    />
                    <span className="ui-unit">년</span>
                  </div>
                </div>
              )}
            </div>
            {(yearBad(birthText) || yearBad(deathText)) && (
              <p className={s.warn} id={`${uid}-ybad`}>연도는 네 자리로 {YEAR_MIN}~{YEAR_MAX} 사이에서 넣어 주세요.</p>
            )}
            {ep.deceased && ep.birth !== null && ep.death !== null && ep.death < ep.birth && (
              <p className={s.warn}>별세 연도가 출생 연도보다 빨라요. 한 번 더 확인해 주세요.</p>
            )}

            {ep.id !== cur.me && (
              <label className={s.deadCheck}>
                <input type="checkbox" checked={ep.deceased} onChange={(e) => edit({ deceased: e.target.checked })} />
                <span>돌아가신 분<small>칸에 故와 검은 띠를 그려요</small></span>
              </label>
            )}

            <div className={s.kinBox}>
              {ep.id === cur.me ? (
                <p className={s.kinText}>나의 성별은 맨 위 <b>나는 남성·여성</b>에서 바꿔요 — 형·오빠, 아내·남편 같은 호칭이 따라 바뀝니다.</p>
              ) : info.node ? (
                <dl className={s.kinDl}>
                  {info.call && <><dt>부를 때</dt><dd>{info.call}</dd></>}
                  {info.ref && <><dt>남에게</dt><dd>{info.ref}</dd></>}
                  {info.chon && <><dt>촌수</dt><dd>{info.chon}</dd></>}
                </dl>
              ) : (
                <p className={s.kinText}>표준 호칭이 따로 정해지지 않은 관계라 「{info.label}」처럼 이어서 불러요{info.chon ? ` · ${info.chon}` : ''}.</p>
              )}
              <Link href="/tools/life/kinship" className={s.kinLink}>가족 호칭 계산기에서 자세히<UiIcon name="chev-r" size={14} /></Link>
            </div>

            <fieldset className={s.addSet}>
              <legend className={s.secLabel}>가족 더하기</legend>
              <div className={s.addGrid}>
                {ADD_KINDS.map((k) => {
                  const o = opts[k]
                  return (
                    <button key={k} type="button" className={`${s.addBtn} ${o.ok ? '' : s.addOff}`} aria-disabled={!o.ok || undefined} onClick={() => add(k)}>
                      <UiIcon name="plus" size={16} />{addLabel(k, ep.sex)}
                    </button>
                  )
                })}
              </div>
              <p className={s.why} aria-live="polite">{why ?? ''}</p>
            </fieldset>

            {sib && (
              <div className={s.rowLine}>
                <span className={s.secLabel}>형제 순서 <small>{sib.n}명 중 {sib.i + 1}째</small></span>
                <div className={s.pair}>
                  <button type="button" className={s.pairBtn} disabled={sib.i === 0} onClick={() => move(-1)}>손위로</button>
                  <button type="button" className={s.pairBtn} disabled={sib.i === sib.n - 1} onClick={() => move(1)}>손아래로</button>
                </div>
              </div>
            )}
            {ep.id !== cur.me && canChangeSex(cur, ix, ep.id) && (
              <div className={s.rowLine}>
                <span className={s.secLabel} id={`${uid}-sex`}>성별</span>
                <div className={s.seg} role="group" aria-labelledby={`${uid}-sex`}>
                  <button type="button" aria-pressed={ep.sex === 'm'} onClick={() => changeSex('m')}>남성</button>
                  <button type="button" aria-pressed={ep.sex === 'f'} onClick={() => changeSex('f')}>여성</button>
                </div>
              </div>
            )}

            {otherView && (
              <button type="button" className={s.goView} onClick={() => { goView(otherView.v); closeSheet() }}>
                {otherView.kind === 'up' ? `윗대는 ‘${otherView.v.label}’ 보기에 있어요` : `‘${otherView.v.label}’ 보기에 그려져요`}
                <UiIcon name="arrow-r" size={16} />
              </button>
            )}

            {ep.id !== cur.me && (
              !confirmDel ? (
                <button type="button" className={`ui-btn ui-btn-sm ${s.dangerGhost} ${s.delBtn}`} onClick={() => setConfirmDel(true)}>이 사람 지우기</button>
              ) : (
                <div className={s.confirm} role="alert">
                  <p>{goneNames.length ? `함께 지워져요: ${goneNames.slice(0, 8).join(', ')}${goneNames.length > 8 ? ` 외 ${goneNames.length - 8}명` : ''}` : '이 사람만 지워져요.'}</p>
                  <div className={s.optBtns}>
                    <button type="button" className={`ui-btn ui-btn-sm ${s.dangerSolid}`} onClick={removeCurrent}>지우기</button>
                    <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => setConfirmDel(false)}>그만두기</button>
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </dialog>

      {toast && (
        <div key={toast.id} className={s.toast}>
          <span>{toast.msg}</span>
          {toast.undo && histLen > 0 && <button type="button" onClick={undo}>되돌리기</button>}
        </div>
      )}
      <p className="srOnly" aria-live="polite">{announce}</p>
    </div>
  )
}
