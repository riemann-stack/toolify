/* components/FoldTable.tsx (server) — 긴 표 접기(2026-12): 처음 5줄만 보이고 [나머지 N줄 보기]로 펼친다.
   ─ JS 없이 <details> + :has() — 행은 HTML에 그대로 있다(검색 색인·인쇄). :has()를 모르는 브라우저는 숨김 규칙을
     통째로 버려 모든 줄이 보이고, 그때는 버튼도 숨긴다(@supports).
   ─ 10줄 이상인 표만 접는다(FOLD_MIN). 줄 수는 children 안 첫 <tbody>의 자식 수로 센다 — 행을 다른 컴포넌트로 감싸
     세지 못하면 접지 않는다.
   ─ keep: 행에 className="keep"을 단 줄만 보이게(연봉표의 3천·4천·5천만처럼 '핵심 줄'이 앞 5줄이 아닐 때).
   ─ 쓰는 법: <FoldTable><div className="tableScroll"><table>…</table></div></FoldTable>
     DataFigure는 fold 속성(<DataFigure fold>·<DataFigure fold="keep">)으로 같은 부품을 쓴다(버튼이 표와 자료 줄 사이). */
import type { ReactNode } from 'react'
import UiIcon from './UiIcon'
import { foldHidden, type FoldMode } from './foldRows'
import styles from './FoldTable.module.css'

export { FOLD_SHOW, FOLD_MIN, tbodyRows, foldHidden, type FoldMode } from './foldRows'

/** 감싸는 칸에 붙일 클래스 — 이 칸 바로 아래 자식 <details>가 닫혀 있으면 줄을 숨긴다 */
export const foldClass = (mode: FoldMode = true) => (mode === 'keep' ? styles.foldKeep : styles.fold)

/** [나머지 N줄 보기 / 접기] — 감싸는 칸의 바로 아래 자식으로 둔다 */
export function FoldMore({ hidden }: { hidden: number }) {
  return (
    <details className={styles.more}>
      <summary>
        <span className={styles.moreOpen}>나머지 {hidden.toLocaleString('ko-KR')}줄 보기</span>
        <span className={styles.moreClose}>접기</span>
        <UiIcon name="chev-d" size={16} />
      </summary>
    </details>
  )
}

export default function FoldTable({ keep, children }: { keep?: boolean; children: ReactNode }) {
  const mode: FoldMode = keep ? 'keep' : true
  const hidden = foldHidden(children, mode)
  if (hidden <= 0) return <>{children}</>
  return (
    <div className={foldClass(mode)}>
      {children}
      <FoldMore hidden={hidden} />
    </div>
  )
}
