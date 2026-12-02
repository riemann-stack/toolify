/* app/my/page.tsx (server) — 내 보관함 (2026-12 리디자인 3단계)
   ─ 저장한 결과·내 카운트다운·즐겨찾기·최근 본 도구는 전부 이 기기의 브라우저 저장소에서 읽는다(MyVaultClient, 마운트 뒤).
     서버 HTML은 빈 틀과 설명만 — 검색에 띄울 내용이 없으므로 noindex, 사이트맵에도 넣지 않는다(app/sitemap.ts STATIC_PATHS 밖).
   ─ 광고 없음(lib/ads AD_ALLOWED_PATHS 밖). 하단 탭 '보관함'이 이리로 온다. */
import { buildMetadata } from '@/lib/seo'
import { allTools } from '@/lib/tools'
import UiIcon from '@/components/UiIcon'
import MyVaultClient from './MyVaultClient'
import s from './my.module.css'

export const metadata = buildMetadata({
  path: '/my',
  title: '내 보관함 — 저장한 결과와 내 카운트다운',
  description: '계산 결과를 이 기기에 저장해 두고 다시 보거나 두 결과를 나란히 비교합니다. 전역일·D-day 카운트다운과 즐겨찾기·최근 본 계산기도 한곳에서.',
  noIndex: true,
})

/** 즐겨찾기·최근(도구 경로만 저장)을 이름으로 보여 주기 위한 표 — 이 페이지에서만 싣는다 */
const NAMES: Record<string, string> = Object.fromEntries(allTools.map((t) => [t.href, t.name]))

export default function MyPage() {
  return (
    <div className={s.page}>
      <header className={s.head}>
        <p className={s.eyebrow}><UiIcon name="receipt" size={16} />보관함</p>
        <h1 className={s.title}>내 보관함</h1>
        <p className={s.lead}>
          저장한 계산 결과와 고정한 카운트다운, 즐겨찾기를 모아 둔 곳이에요. 로그인 없이 <strong>이 기기의 브라우저에만</strong> 저장되고 서버로 보내지 않습니다.
        </p>
      </header>
      <MyVaultClient names={NAMES} />
    </div>
  )
}
