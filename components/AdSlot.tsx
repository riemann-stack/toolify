// components/AdSlot.tsx
// 광고 슬롯. 자동광고(AutoAds)가 페이지에 광고를 직접 게재하므로,
// 이 컴포넌트는 슬롯 ID(data-ad-slot)가 주어진 경우에만 실제 <ins> 광고를 렌더링합니다.
// - 슬롯 ID가 없으면 프로덕션에서 아무것도 렌더링하지 않습니다(빈 공백 방지 → 심사 시 "의도 없는 공백" 제거).
// - 광고 제외 경로(lib/ads)와 광고 금지 화면(<AdFreeScreen /> 마운트 중 — 오류 화면 등)에서는 렌더링하지 않습니다.
'use client'

import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'
import { adsAllowed, ADSENSE_CLIENT_ID } from '@/lib/ads'
import { useAdsSuppressed } from '@/components/AutoAds'

type AdSlotPosition = 'in-article' | 'sidebar' | 'footer' | 'between-tools' | 'result-below' | 'multiplex'

interface AdSlotProps {
  /** 애드센스 슬롯 ID (data-ad-slot 숫자) — 광고 단위 생성 후 채움. 없으면 프로덕션에서 렌더링 X */
  slotId?: string
  /** 페이지 내 의미적 위치 라벨 */
  position: AdSlotPosition
  /** 레이아웃 시프트(CLS) 방지용 최소 높이(px) */
  minHeight?: number
  /** 이 미디어 조건일 때만 그린다(예: 레일 '(min-width: 1200px)'). 숨은 자리에 ins를 두면 adsbygoogle.push()가
   *  보이지 않는 광고를 요청하거나, 다음 push가 숨은 칸을 채운다 — 서버·첫 그림에서는 그리지 않고 마운트 뒤 조건이 맞으면 그린다 */
  media?: string
}

/** media 조건(없으면 늘 true). 서버·하이드레이션은 조건이 있으면 false → 마운트 뒤 실제 값 */
function useMedia(query?: string): boolean {
  const subscribe = useCallback((cb: () => void) => {
    if (!query) return () => {}
    const m = window.matchMedia(query)
    m.addEventListener('change', cb)
    return () => m.removeEventListener('change', cb)
  }, [query])
  return useSyncExternalStore(subscribe, () => (query ? window.matchMedia(query).matches : true), () => !query)
}

export default function AdSlot({ slotId, position, minHeight = 250, media }: AdSlotProps) {
  const pathname = usePathname()
  const suppressed = useAdsSuppressed()
  const mediaOk = useMedia(media)
  const allowed = adsAllowed(pathname) && !suppressed
  const isProd = process.env.NODE_ENV === 'production'
  const showIns = isProd && allowed && mediaOk && !!slotId && !!ADSENSE_CLIENT_ID
  const pushed = useRef(false)

  useEffect(() => {
    // 자리가 사라지면(화면을 좁혀 레일이 숨는 등) 다시 나타날 때 새 ins를 한 번 더 채우도록 되돌린다
    if (!showIns) { pushed.current = false; return }
    if (pushed.current) return
    try {
      ;(window.adsbygoogle = window.adsbygoogle || []).push({})
      pushed.current = true
    } catch {
      /* adsbygoogle 미로드 시 무시 */
    }
  }, [showIns])

  // 광고 비허용 경로(민감·심사모드 제외 + 정책/내비/랜딩 페이지) 또는 광고 금지 화면, 조건 밖 화면: 렌더링 안 함
  if (!allowed || !mediaOk) return null

  // 개발 환경: 시각적 자리표시자
  if (!isProd) {
    return (
      <div
        data-ad-slot={position}
        data-ad-slot-id={slotId}
        style={{
          minHeight,
          background: 'color-mix(in srgb, var(--accent) 4%, transparent)',
          border: '1px dashed color-mix(in srgb, var(--accent) 25%, transparent)',
          borderRadius: 'var(--radius-m)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--muted)',
          fontSize: 12,
          fontFamily: 'var(--font-sans)',
          letterSpacing: '0.04em',
          margin: '24px 0',
        }}
      >
        [Ad Slot — {position}{slotId ? '' : ' · slotId 없음 → 프로덕션 미표시'}]
      </div>
    )
  }

  // 프로덕션: 슬롯 ID가 없으면 빈 공백을 만들지 않음.
  // (자동광고 스크립트가 페이지 적절한 위치에 광고를 직접 게재합니다.)
  if (!showIns) return null

  // 프로덕션 + 슬롯 ID 보유: 실제 애드센스 광고 단위 렌더링 — 형식은 자리별 표준 코드(인아티클·멀티플렉스·디스플레이)
  // 모든 수동 광고 자리에 '광고' 표시와 위아래 구분선(/ads-policy 약속 — 계산기·추천 도구로 오해하지 않게)
  // 오른쪽 레일(sidebar)은 300×250 고정 — 반응형 단위에 크기를 CSS로 정하는 Google 문서 방식(data-ad-format 빼고 inline-block+크기).
  //   반응형이면 300×600이 와서 sticky 레일(결과·목차 + 광고)이 화면보다 길어지고 광고 아래가 잘린다.
  // 광고가 채워지지 않으면(data-ad-status="unfilled") globals.css의 .adSlot 규칙이 '광고' 표시까지 통째로 숨긴다.
  // 휴대폰에서 화면 폭 그대로 두는 자리(결과 아래·인아티클) — 자리 자체가 화면 폭이라(globals.css .adSlot[data-bleed])
  // 광고가 스스로 화면 폭으로 넓어지는 계산(full-width responsive)은 끈다. 그 계산이 어긋나면 오른쪽 밖으로 넘쳐 잘린다
  // (2026-12, 아이폰 듀오 접은 화면에서 해설 중간 광고). 넓어질 몫을 자리가 이미 갖고 있어 광고 크기는 같다
  const sidebar = position === 'sidebar'
  const bleed = position === 'in-article' || position === 'result-below'
  const format =
    position === 'in-article' ? { 'data-ad-layout': 'in-article', 'data-ad-format': 'fluid', 'data-full-width-responsive': 'false' }
    : position === 'multiplex' ? { 'data-ad-format': 'autorelaxed' }
    : sidebar ? {}
    : { 'data-ad-format': 'auto', 'data-full-width-responsive': bleed ? 'false' : 'true' }
  return (
    <aside className="adSlot" aria-label="광고" data-ad-pos={position} data-bleed={bleed ? '' : undefined}>
      <p className="adLabel">광고</p>
      <ins
        className="adsbygoogle"
        data-ad-client={ADSENSE_CLIENT_ID}
        data-ad-slot={slotId}
        data-ad-position={position}
        {...format}
        style={sidebar
          ? { display: 'inline-block', width: 300, height: 250 }
          : { display: 'block', minHeight, textAlign: position === 'in-article' ? 'center' : undefined }}
      />
    </aside>
  )
}
