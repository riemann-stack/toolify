/* components/NextTools.tsx (server) — '이어서 해 볼 계산' (2026-12 리디자인 1단계)
   ─ 결과 바로 아래(도구 영역 직후)에 2~3개. 페이지 끝의 '함께 쓰면 좋은 계산기'(RelatedTools)는 모바일에서 20화면 넘게 아래라
     결과를 본 사람이 다음 계산으로 넘어갈 길이 없었다.
   ─ 후보는 RelatedTools와 같은 원천: 페이지가 고른 목록(<RelatedTools items> 또는 레거시 '함께 쓰면 좋은 도구' 링크) → 레지스트리 기본값.
     <ToolPage>가 골라서 넘긴다. 이름·분야·아이콘은 lib/tools·toolMeta에서 조회.
   ─ 제목은 '많이 하는'이 아니라 '이어서 해 볼' — 조회 데이터로 고른 목록이 아니므로 사실과 다른 표현을 쓰지 않는다. */
import Link from 'next/link'
import styles from './NextTools.module.css'
import UiIcon, { hasUiIcon } from './UiIcon'
import CatIcon from './CatIcon'
import { relatedRows, type RelatedItem } from './RelatedTools'
import { getToolMeta } from '@/lib/toolMeta'

export default function NextTools({ items, title = '이어서 해 볼 계산' }: { items: RelatedItem[]; title?: string }) {
  const rows = relatedRows(items).slice(0, 3)
  if (rows.length === 0) return null
  return (
    <nav className={styles.nt} aria-labelledby="next-tools-h">
      <p className={styles.ntH} id="next-tools-h">{title}</p>
      <div className={styles.ntList}>
        {rows.map(t => {
          const icon = getToolMeta(t.href)?.iconName
          return (
            <Link key={t.href} className={styles.ntItem} href={t.href} data-cat={t.cat}>
              <span className="ui-chipIc" aria-hidden="true">{icon && hasUiIcon(icon) ? <UiIcon name={icon} size={20} /> : <CatIcon id={t.cat} size={20} />}</span>
              <span className={styles.ntBody}>
                <span className={styles.ntName}>{t.name}</span>
                <span className={styles.ntDesc}>{t.desc}</span>
              </span>
              <span className={styles.ntChev} aria-hidden="true"><UiIcon name="chev-r" size={18} /></span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
