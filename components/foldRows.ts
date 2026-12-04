/* components/foldRows.ts — 긴 표 접기(components/FoldTable)의 줄 세기. CSS를 끌어오지 않는 순수 함수라
   테스트(tests/quick-answer.test.mts)가 바로 읽는다. 화면 부품은 FoldTable.tsx */
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'

/** 접은 동안 보이는 줄 수 — CSS(:nth-child(n+6))와 같은 값 */
export const FOLD_SHOW = 5
/** 이 줄 수보다 짧은 표는 접지 않는다 */
export const FOLD_MIN = 10

type El = ReactElement<{ children?: ReactNode; className?: string }>
const isEl = (n: unknown): n is El => isValidElement(n)

/** children 안 첫 <tbody>의 행(요소) — 못 찾으면 null */
export function tbodyRows(node: ReactNode, depth = 0): El[] | null {
  if (depth > 8) return null
  for (const c of Children.toArray(node)) {
    if (!isEl(c)) continue
    if (c.type === 'tbody') return Children.toArray(c.props.children).filter(isEl)
    if (typeof c.type === 'string') {
      const r = tbodyRows(c.props.children, depth + 1)
      if (r) return r
    }
  }
  return null
}

export type FoldMode = true | 'keep'

/** 접을 때 숨는 줄 수 — 접지 않으면 0 */
export function foldHidden(children: ReactNode, mode: FoldMode = true): number {
  const rows = tbodyRows(children)
  if (!rows || rows.length < FOLD_MIN) return 0
  if (mode === 'keep') {
    const kept = rows.filter(r => typeof r.props.className === 'string' && r.props.className.split(/\s+/).includes('keep')).length
    return kept > 0 ? rows.length - kept : 0
  }
  return rows.length - FOLD_SHOW
}
