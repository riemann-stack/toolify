/* 결과 공유 주소(2026-12) — youtil.kr/s/<분야>/<도구>?입력값. ShareResult가 lib/sharePreview 목록의 도구에서 보내는 주소.
   ─ 응답은 작은 HTML 한 장: 미리보기 수집기(카카오톡·페이스북·X 등, 자바스크립트를 돌리지 않는다)에는 결과 문장(og:title)과
     결과 그림(og:image = /og/r/…)을 주고, 사람의 브라우저는 스크립트로 곧바로 같은 입력값의 도구 페이지로 옮긴다(location.replace —
     뒤로 가기에 이 주소가 남지 않는다). 메타 새로고침은 쓰지 않는다 — 따라가는 수집기는 도구 페이지의 그림을 보여 준다.
   ─ og:url은 이 주소 자신(입력값 포함) — 페이스북은 og:url의 태그를 다시 읽으므로 도구 주소를 쓰면 결과 미리보기가 사라진다.
   ─ 검색에는 내보내지 않는다(noindex). robots.txt로 막지 않는다 — 막으면 X(트위터) 수집기가 읽지 못한다.
   ─ 목록에 없는 도구는 404, 결과를 만들 수 없는 쿼리는 도구 페이지로 302(쿼리 그대로 — 도구가 읽을 수 있는 값만 쓴다).
   ─ 도구 페이지는 그대로 정적(SSG) — 결과가 담긴 주소의 미리보기만 서버가 그때그때 만든다. */
import { buildShare, isSharePreviewPath, resultOgImage } from '@/lib/shareRegistry'
import { shareQuery } from '@/lib/shareSpec'
import { toolOgSpec } from '@/lib/toolOgImage'

export const dynamic = 'force-dynamic'

const SITE = 'https://youtil.kr'

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

export async function GET(req: Request, { params }: { params: Promise<{ cat: string; slug: string }> }) {
  const { cat, slug } = await params
  const path = `/tools/${cat}/${slug}`
  if (!isSharePreviewPath(path)) return new Response('Not found', { status: 404 })
  const url = new URL(req.url)
  const spec = buildShare(path, url.searchParams)
  if (!spec) {
    return new Response(null, { status: 302, headers: { Location: `${path}${url.search}`, 'Cache-Control': 'public, max-age=300' } })
  }

  // 운영은 youtil.kr, 미리보기 배포·로컬은 그 주소(미리보기 배포에서도 그림을 확인할 수 있게)
  const base = process.env.VERCEL_ENV === 'production' ? SITE : url.origin
  const q = shareQuery(spec.params)
  const toolHref = `${path}${q}`
  const self = `${base}/s/${cat}/${slug}${q}`
  const img = resultOgImage(path, spec)
  const imgUrl = `${base}${img.url}`
  const c = spec.card
  const desc = `${c.basis ? `${c.basis} · ` : ''}눌러서 자세히 보고 나도 계산해 보기`
  const colors = toolOgSpec(path)?.colors

  const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(spec.text)} | Youtil</title>
<meta name="robots" content="noindex">
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Youtil">
<meta property="og:locale" content="ko_KR">
<meta property="og:url" content="${esc(self)}">
<meta property="og:title" content="${esc(spec.text)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(imgUrl)}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="${img.width}">
<meta property="og:image:height" content="${img.height}">
<meta property="og:image:alt" content="${esc(img.alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(spec.text)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(imgUrl)}">
<meta name="twitter:image:alt" content="${esc(img.alt)}">
<link rel="icon" href="/favicon.ico">
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font:16px/1.6 system-ui,-apple-system,sans-serif;${colors ? `background:${colors.soft};color:${colors.text}` : ''}}a{color:inherit;font-weight:600}p{margin:0 16px;text-align:center}</style>
</head>
<body>
<p>${esc(c.tool)} 결과를 여는 중이에요.<br><a href="${esc(toolHref)}">바로 열기</a></p>
<script>location.replace(${JSON.stringify(toolHref).replace(/</g, '\\u003c')})</script>
</body>
</html>
`
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
      'X-Robots-Tag': 'noindex',
    },
  })
}
