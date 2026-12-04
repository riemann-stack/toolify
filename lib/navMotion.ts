/* lib/navMotion.ts — 화면 전환(2026-12)의 '누른 의도' 한 칸. 브라우저 전용 상태(서버에서는 늘 null).
   ─ 링크를 누른 순간 components/NavMotion이 적고, 새 화면이 그려질 때 NavMotion이 두 번 읽는다:
       · 렌더 — 이 경로로 오는 'morph'면 빈 <ViewTransition>을 넣어 React가 그 커밋을 View Transition으로 감싸게
       · 경로가 바뀐 커밋의 레이아웃 효과 — 새 제목 아이콘에 이름을 붙이고 <main>을 옅게 → 진하게, 그리고 지운다
   ─ 누르지 않고 바뀐 화면(뒤로·앞으로 가기, 아이폰 가장자리 밀기)은 의도가 없어 움직이지 않는다.
   ─ 4초 안에 화면이 안 바뀌면 지운다(느린 망·이동하지 않은 링크) — 오래된 의도가 다음 화면에 붙지 않게.
   주주트립(lib/motion/nav-intent.ts)과 같은 생각: 전환 종류를 React에만 맡기지 않고 누른 쪽이 적어 둔다. */

/** page = 화면만 떠오름 · morph = 눌린 카드의 도구 아이콘이 도구 제목 아이콘으로 날아감(+ 화면은 옅어지기만) */
export type NavKind = 'page' | 'morph'
export interface NavIntent { kind: NavKind; to: string }

export const NAV_INTENT_TTL = 4000

let intent: NavIntent | null = null
let timer: ReturnType<typeof setTimeout> | undefined

export function setNavIntent(next: NavIntent): void {
  intent = next
  if (timer !== undefined) clearTimeout(timer)
  timer = setTimeout(clearNavIntent, NAV_INTENT_TTL)
}

export function readNavIntent(): NavIntent | null {
  return intent
}

export function clearNavIntent(): void {
  intent = null
  if (timer !== undefined) { clearTimeout(timer); timer = undefined }
}

/** 도구 경로(/tools/<분야>/<도구>) — 레지스트리 href 모양(tests/nav-motion.test.mts가 모든 도구를 확인) */
export const TOOL_PATH_RE = /^\/tools\/[a-z0-9-]+\/[a-z0-9-]+$/

/** 도구 경로 → 화면 전환 이름(CSS 식별자). '/tools/finance/4-insurance' → 'ti-finance_4-insurance'.
 *  분야와 도구 사이를 '_'로 — 분야·도구 이름에는 '_'가 없어 서로 다른 도구가 같은 이름이 되지 않는다. */
export function morphName(path: string): string {
  const [cat = '', slug = ''] = path.replace(/^\/tools\//, '').split('/')
  return `ti-${cat}_${slug}`.replace(/[^a-zA-Z0-9_-]/g, '-')
}
