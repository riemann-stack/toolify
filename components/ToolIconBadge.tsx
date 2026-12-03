/* components/ToolIconBadge.tsx — 도구 상세 h1 앞 도구 아이콘 타일 (스펙 §10.14 · §12)
   ─ 2026-12: 분야마다 같은 아이콘(생활 = 폭죽)을 붙이던 것을 도구마다 다른 선 아이콘으로(components/ToolIcon, lib/tools.ts lineIcon).
     종이 바탕 위 카드색 타일 + 분야 잉크색 선(.ui-toolIc.ui-lg, app/styles/ui.css).
   ─ href(도구 경로)로 찾는다. 예전 호출(catId만)은 분야 아이콘으로 그린다. */
import { categories } from '@/lib/tools'
import CatIcon from './CatIcon'
import { ToolIconTile } from './ToolIcon'

export default function ToolIconBadge({ href, catId }: { href?: string; catId?: string }) {
  if (href) return <ToolIconTile href={href} size="lg" />
  if (!catId || !categories.some(c => c.id === catId)) return null
  return (
    <span aria-hidden="true" className="ui-toolIc ui-lg" data-cat={catId}>
      <CatIcon id={catId} size={24} />
    </span>
  )
}
