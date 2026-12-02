// ───────────────────────────────────────────────────────────
// lib/vault.ts — 결과 보관함 (2026-12 리디자인 3단계) · 로그인 없이 이 기기(브라우저)에만 저장
//   ─ 키: youtil:vault:v1 = { items: VaultItem[] } — 기존 키 개명 금지(데이터 유실). 서버로 보내지 않는다.
//   ─ 저장한 결과(kind 'result'): 도구 경로 + 결과 한 줄(라벨·값·입력 요약) + 다시 열 주소(공유 링크가 되는 도구는 입력값 쿼리 포함)
//   ─ 고정한 카운트다운(kind 'countdown'): 전역일처럼 매일 줄어드는 날짜 — 값을 저장하지 않고 목표일을 저장해 볼 때마다 다시 센다.
//     D-day 계산기의 '고정' D-day(youtil-ddays-v1, isPinned)는 그 도구의 저장소를 그대로 읽는다(여기에 복사하지 않음).
//   ─ JSON.parse 결과는 항목 단위로 검증해 깨진 항목만 버린다(무검증 `as T` 금지). 주소는 같은 도구 경로 + 안전한 쿼리만.
//   ─ 같은 탭의 다른 컴포넌트에는 VAULT_EVENT, 다른 탭에는 storage 이벤트로 바뀜을 알린다.
// ───────────────────────────────────────────────────────────
import { isToolPath } from './userNav'

export const VAULT_KEY = 'youtil:vault:v1'
export const VAULT_EVENT = 'youtil:vault-change'
export const MAX_RESULTS = 60
export const MAX_COUNTDOWNS = 10

export interface SavedResult {
  id: string
  kind: 'result'
  /** 도구 경로 '/tools/life/height-rank' */
  href: string
  /** 다시 열 주소 — href 또는 href?쿼리 */
  url: string
  /** 도구 이름(저장할 때의 이름 — 홈·보관함이 레지스트리를 싣지 않게) */
  tool: string
  /** 값 위의 설명 '같은 남성 25~29세 100명 중' */
  label: string
  /** 큰 값 '상위 13.4%' */
  value: string
  /** 입력 요약 '남성 · 25~29세 · 키 181cm' */
  context?: string
  ts: number
}

export interface PinnedCountdown {
  id: string
  kind: 'countdown'
  href: string
  url: string
  /** '전역' · '소집해제' · 'D-day 이름' */
  title: string
  /** 목표일 YYYY-MM-DD */
  target: string
  ts: number
}

export type VaultItem = SavedResult | PinnedCountdown

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max: number): string | undefined => (typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : undefined)
const YMD = /^\d{4}-\d{2}-\d{2}$/

/** 다시 열 주소 — 같은 도구 경로로 시작하고, 쿼리는 안전한 글자만(스크립트 스킴·다른 사이트 금지) */
export function isSafeToolUrl(url: unknown, href: string): url is string {
  if (typeof url !== 'string' || url.length > 400) return false
  if (url === href) return true
  if (!url.startsWith(`${href}?`)) return false
  const q = url.slice(href.length + 1)
  return /^[A-Za-z0-9_.~%=&+,\-]*$/.test(q)
}

function parseItem(raw: unknown): VaultItem | null {
  if (!isObj(raw)) return null
  const id = str(raw.id, 64)
  const href = typeof raw.href === 'string' && isToolPath(raw.href) ? raw.href : undefined
  const ts = typeof raw.ts === 'number' && Number.isFinite(raw.ts) && raw.ts > 0 ? raw.ts : undefined
  if (!id || !href || !ts) return null
  const url = isSafeToolUrl(raw.url, href) ? raw.url : href
  if (raw.kind === 'result') {
    const label = str(raw.label, 80) ?? ''
    const value = str(raw.value, 48)
    if (!value) return null
    const tool = str(raw.tool, 40) ?? '계산 결과'
    const context = str(raw.context, 120)
    return { id, kind: 'result', href, url, tool, label, value, ...(context ? { context } : {}), ts }
  }
  if (raw.kind === 'countdown') {
    const title = str(raw.title, 40)
    const target = typeof raw.target === 'string' && YMD.test(raw.target) ? raw.target : undefined
    if (!title || !target) return null
    return { id, kind: 'countdown', href, url, title, target, ts }
  }
  return null
}

/** 저장소 JSON → 항목 목록(최신 먼저, 종류별 개수 상한 — 넘치면 오래된 것부터 버린다) */
export function parseVault(raw: unknown): VaultItem[] {
  const list = isObj(raw) && Array.isArray(raw.items) ? raw.items : []
  const seen = new Set<string>()
  const valid: VaultItem[] = []
  for (const r of list) {
    const it = parseItem(r)
    if (!it || seen.has(it.id)) continue
    seen.add(it.id)
    valid.push(it)
  }
  valid.sort((a, b) => b.ts - a.ts)
  let results = 0, countdowns = 0
  return valid.filter((it) => (it.kind === 'result' ? ++results <= MAX_RESULTS : ++countdowns <= MAX_COUNTDOWNS))
}

export function loadVault(): VaultItem[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(VAULT_KEY)
    return raw ? parseVault(JSON.parse(raw)) : []
  } catch {
    return []
  }
}

function writeVault(items: VaultItem[]): boolean {
  if (typeof window === 'undefined') return false
  try {
    localStorage.setItem(VAULT_KEY, JSON.stringify({ items: parseVault({ items }) }))
    window.dispatchEvent(new Event(VAULT_EVENT))
    return true
  } catch {
    return false // 사파리 개인정보 보호 모드·용량 초과
  }
}

/** 새 항목 id — 저장 순간(이벤트 처리 중)에만 만든다(렌더 중 금지) */
export function newVaultId(now: number): string {
  return `${now.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`
}

/** 같은 결과(같은 도구·같은 값·같은 입력 요약)가 이미 있으면 그것 */
export function findSameResult(items: VaultItem[], r: Pick<SavedResult, 'href' | 'value' | 'context' | 'label'>): SavedResult | undefined {
  return items.find((x): x is SavedResult => x.kind === 'result' && x.href === r.href && x.value === r.value && (x.context ?? '') === (r.context ?? '') && x.label === r.label)
}

export function saveResult(r: Omit<SavedResult, 'id' | 'kind' | 'ts'>, now = Date.now()): SavedResult | null {
  const items = loadVault()
  const same = findSameResult(items, r)
  const item: SavedResult = { ...r, id: same?.id ?? newVaultId(now), kind: 'result', ts: now }
  const next = [item, ...items.filter((x) => x.id !== item.id)]
  return writeVault(next) ? item : null
}

/** 카운트다운 고정 — 같은 도구·같은 목표일이면 하나로 */
export function pinCountdown(c: Omit<PinnedCountdown, 'id' | 'kind' | 'ts'>, now = Date.now()): PinnedCountdown | null {
  const items = loadVault()
  const same = items.find((x): x is PinnedCountdown => x.kind === 'countdown' && x.href === c.href && x.target === c.target)
  const item: PinnedCountdown = { ...c, id: same?.id ?? newVaultId(now), kind: 'countdown', ts: now }
  const next = [item, ...items.filter((x) => x.id !== item.id)]
  return writeVault(next) ? item : null
}

export function removeVaultItem(id: string): void {
  writeVault(loadVault().filter((x) => x.id !== id))
}

export function clearVaultResults(): void {
  writeVault(loadVault().filter((x) => x.kind !== 'result'))
}

/** 같은 탭(VAULT_EVENT)·다른 탭(storage) 변경 구독 — 해제 함수를 돌려준다 */
export function subscribeVault(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const onStorage = (e: StorageEvent) => { if (e.key === null || e.key === VAULT_KEY) cb() }
  window.addEventListener(VAULT_EVENT, cb)
  window.addEventListener('storage', onStorage)
  return () => { window.removeEventListener(VAULT_EVENT, cb); window.removeEventListener('storage', onStorage) }
}

/* ── 비교·표시 도우미 (순수 함수) ── */

/** '3,506,176원' → { n: 3506176, unit: '원' } · '상위 13.4%' → { n: 13.4, unit: '%', prefix: '상위' } — 숫자 하나일 때만 */
export function parseValue(value: string): { n: number; unit: string; prefix: string } | null {
  const m = value.trim().match(/^([^\d\-−+]*?)\s*([\-−+]?\d[\d,]*(?:\.\d+)?)\s*([^\d]*)$/)
  if (!m) return null
  const n = Number(m[2].replace(/,/g, '').replace('−', '-'))
  return Number.isFinite(n) ? { n, unit: m[3].trim(), prefix: m[1].trim() } : null
}

/** 두 결과의 차이 — 같은 도구·같은 단위·같은 앞말일 때만(그 밖엔 null) */
export function resultDiff(a: SavedResult, b: SavedResult): { delta: number; unit: string } | null {
  if (a.href !== b.href) return null
  const pa = parseValue(a.value), pb = parseValue(b.value)
  if (!pa || !pb || pa.unit !== pb.unit || pa.prefix !== pb.prefix) return null
  const delta = Math.round((pb.n - pa.n) * 1e6) / 1e6
  return { delta, unit: pa.unit }
}

/** 목표일까지 남은 날(오늘 = 0, 지났으면 음수) — 'YYYY-MM-DD'를 지역 시각 자정으로 해석 */
export function daysUntil(target: string, today: Date): number {
  const [y, m, d] = target.split('-').map(Number)
  const t = new Date(y, m - 1, d).getTime()
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  return Math.round((t - base) / 86_400_000)
}

/** D-day 표기 'D-364' · 'D-DAY' · 'D+3' */
export function ddayLabel(n: number): string {
  return n > 0 ? `D-${n}` : n === 0 ? 'D-DAY' : `D+${-n}`
}
