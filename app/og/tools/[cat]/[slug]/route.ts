/* 도구별 공유 미리보기 이미지(og:image) — 빌드 때 레지스트리의 도구마다 한 장씩 그려 둔다(정적 파일처럼 나감).
   주소·버전(?v=)은 lib/toolOgImage.ts, 그림은 lib/toolOgCard.ts. 레지스트리에 없는 경로는 404(dynamicParams=false). */
import { toolOgParams } from '@/lib/toolOgImage'
import { renderToolOg } from '@/lib/toolOgCard'

export const dynamic = 'force-static'
export const dynamicParams = false

export function generateStaticParams() {
  return toolOgParams()
}

export async function GET(_req: Request, { params }: { params: Promise<{ cat: string; slug: string }> }) {
  const { cat, slug } = await params
  return renderToolOg(`/tools/${cat}/${slug}`)
}
