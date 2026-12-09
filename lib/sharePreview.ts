/* lib/sharePreview.ts — 결과 미리보기 공유 주소(2026-12). 브라우저·서버 공용의 가벼운 목록(도구 계산은 lib/shareRegistry, 서버 전용).
   ─ 이 목록의 도구는 [결과 이미지 공유]·[링크 공유]·[링크 복사]가 도구 주소 대신 youtil.kr/s/<분야>/<도구>?입력값 을 보낸다.
     그 주소(app/s/[cat]/[slug]/route.ts)는 작은 HTML 한 장 — 카카오톡·페이스북·X 같은 미리보기 수집기에는 결과 문장과
     결과 그림(app/og/r/[cat]/[slug]/route.ts)을 주고, 사람은 곧바로 같은 입력값의 도구 페이지로 옮긴다.
     도구 페이지는 그대로 정적(SSG) — 결과가 담긴 주소의 미리보기만 서버가 그때그때 만든다.
   ─ 자산·몸무게 순위는 링크에 금액·몸무게를 담지 않아 결과를 다시 만들 수 없으므로 넣지 않는다(지금처럼 도구 주소).
   ─ 보관함(SaveResultBar)이 읽는 data-share-url은 도구 주소 그대로다(components/ShareResult).
   ─ 목록은 lib/shareRegistry의 도구와 같아야 한다(tests/share-preview.test.mts). */

export const SHARE_PREVIEW_PATHS = [
  '/tools/cooking/ramen',
  '/tools/art/vocal-range',
  '/tools/date/lunar',
  '/tools/interior/lighting',
  '/tools/date/history-era',
  '/tools/dev/network-test',
  '/tools/life/height-rank',
  '/tools/sports/fitness-rank',
  '/tools/life/marriage-age',
  '/tools/life/commute-time',
  '/tools/finance/historical-money',
  '/tools/date/military',
  '/tools/art/hieroglyph',
] as const

const SET: ReadonlySet<string> = new Set(SHARE_PREVIEW_PATHS)

/** 미리보기 공유 주소의 경로 — '/tools/cooking/ramen' → '/s/cooking/ramen'. 목록에 없는 도구는 null */
export function sharePreviewPath(toolPath: string): string | null {
  return SET.has(toolPath) ? `/s/${toolPath.slice('/tools/'.length)}` : null
}
