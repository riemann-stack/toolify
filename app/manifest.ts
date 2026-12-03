import type { MetadataRoute } from 'next'

// PWA 매니페스트 — '웹 앱으로 설치' 시 이름·테마·아이콘.
// 아이콘은 scripts/build-app-icons.mts 가 사이트 토큰으로 그린다(2026-12 — 코발트 잉크 바탕 + 종이 영수증, 손으로 고치지 않기):
//   public/icon-192.png · public/icon-512.png   'any' — 초타원 모서리, 바깥 투명 (icon-512는 SiteJsonLd·해설 글 Organization 로고로도 쓴다)
//   public/icon-512-maskable.png                 'maskable' — 꽉 찬 네모, 그림은 안전 영역(지름 80% 원) 안
// iOS 홈 화면 아이콘은 매니페스트가 아니라 app/apple-icon.png(180×180, 불투명)를 사용합니다. 탭 아이콘은 app/favicon.ico·app/icon.svg(헤더 로고).
// tests/app-icons.test.mts 가 크기·불투명을 확인한다.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Youtil | 자주 쓰는 계산기와 무료 온라인 도구 모음',
    short_name: 'Youtil',
    description: '금융·건강·생활·날짜·변환·개발자 도구까지 한곳에. 로그인 없이 즉시 사용하는 무료 계산기 모음.',
    lang: 'ko',
    start_url: '/',
    id: '/',
    display: 'standalone',
    // 2026-12 종이·잉크: 스플래시 배경 = --bg(#F5F1E9 종이), 상단 막대 = --bg2(#FFFDF8, app/layout.tsx viewport.themeColor와 같은 값)
    background_color: '#F5F1E9',
    theme_color: '#FFFDF8',
    // 안드로이드 아이콘 길게 누르기 바로가기(2026-12 보관함·홈 화면 추가) — 자주 다시 여는 화면
    shortcuts: [
      { name: '내 보관함', short_name: '보관함', url: '/my' },
      { name: '군대 전역일 계산기', short_name: '전역일', url: '/tools/date/military' },
      { name: 'D-day 계산기', short_name: 'D-day', url: '/tools/date/dday' },
    ],
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
