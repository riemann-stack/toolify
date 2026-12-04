/* 결과 미리보기 그림(og:image, 2026-12) — /og/r/<분야>/<도구>?입력값&ogv=판. 결과 공유 주소(/s/…)의 미리보기가 가리킨다.
   쿼리로 결과를 다시 계산해(lib/shareRegistry) 그린다(lib/resultOgCard). 주소마다 내용이 정해져 있어 오래 캐시한다.
   목록에 없는 도구는 404, 결과를 만들 수 없거나 그리다 실패하면 그 도구의 그림(빌드 때 그린 /og/tools/…)으로 보낸다. */
import { buildShare, isSharePreviewPath } from '@/lib/shareRegistry'
import { renderResultOg } from '@/lib/resultOgCard'
import { toolOgImage, toolOgSpec } from '@/lib/toolOgImage'

export const dynamic = 'force-dynamic'

export async function GET(req: Request, { params }: { params: Promise<{ cat: string; slug: string }> }) {
  const { cat, slug } = await params
  const path = `/tools/${cat}/${slug}`
  const tool = isSharePreviewPath(path) ? toolOgSpec(path) : null
  if (!tool) return new Response('Not found', { status: 404 })
  const fallback = () =>
    new Response(null, { status: 302, headers: { Location: toolOgImage(path)!.url, 'Cache-Control': 'public, max-age=300' } })
  const spec = buildShare(path, new URL(req.url).searchParams)
  if (!spec) return fallback()
  try {
    const png = await renderResultOg(spec, tool)
    return new Response(png, {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable',
        'X-Robots-Tag': 'noindex',
      },
    })
  } catch {
    return fallback()
  }
}
