/* /robots.txt — 본문은 lib/robots.ts(규칙 + 다음 웹마스터도구 소유 확인 줄).
   예전 app/robots.ts(MetadataRoute.Robots)는 '#' 확인 줄을 넣을 수 없어 라우트 핸들러로 바꿨다(2026-12).
   빌드 때 한 번 만들어 정적 파일처럼 나간다(force-static). */
import { robotsTxt } from '@/lib/robots'

export const dynamic = 'force-static'

export function GET(): Response {
  return new Response(robotsTxt(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
