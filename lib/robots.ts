/* lib/robots.ts — robots.txt 단일 소스. app/robots.txt/route.ts가 robotsTxt()를 그대로 내보낸다.
   ─ 예전 app/robots.ts(MetadataRoute.Robots)는 규칙 줄만 만들 수 있어 다음 웹마스터도구 소유 확인 줄('#' 주석)을
     넣을 수 없었다(2026-12) → 같은 규칙을 여기 두고, Next의 robots 직렬화와 같은 모양으로 글자를 만든 뒤 맨 끝에 확인 줄을 붙인다.
   ─ 규칙 줄의 글자는 바꾸기 전 app/robots.ts가 내보내던 것과 한 글자도 다르지 않다(tests/api-ssrf.test.mts가 본문 전체를 고정). */
import type { MetadataRoute } from 'next'

export const ROBOTS: MetadataRoute.Robots = {
  rules: {
    userAgent: '*',
    // 페이지 렌더링에 필요한 API는 허용 — Googlebot(WRS)은 렌더링 중 JS fetch에도 robots.txt를 적용한다.
    // 막으면 렌더된 본문에 오류 상태가 색인된다:
    //   /api/time          → server-time·network-test 시각 동기화 ('서버 동기화 실패' 표시)
    //   /api/produce-price → kimjang·holiday-table 시세 ('시세 조회 실패' 표시)
    // Google은 가장 긴 규칙이 이기므로 아래 Allow가 Disallow: /api/ 보다 우선한다(쿼리스트링 포함 접두 매칭).
    allow: ['/', '/api/time', '/api/produce-price'],
    // 그 밖의 API(사용자 입력으로만 호출 — og-preview·proxy-time·speedtest)는 크롤 대상이 아님(크롤 예산 절약).
    // 응답 자체에도 X-Robots-Tag: noindex를 붙인다(app/api/_lib/http.ts) — 허용한 두 API도 색인되지는 않는다.
    // 참고: Mediapartners-Google(애드센스)·AdsBot은 '*' 규칙을 따르지 않으므로 영향 없음.
    disallow: '/api/',
  },
  sitemap: 'https://youtil.kr/sitemap.xml',
  host: 'https://youtil.kr',
}

/** 다음(Daum) 웹마스터도구 사이트 소유 확인 줄(2026-12-09 발급) — robots.txt에 이 줄이 있어야 인증이 유지된다. 지우거나 고치지 말 것.
 *  '#'로 시작하는 주석 줄이라 다른 검색 로봇의 규칙 해석에는 영향이 없다. */
export const DAUM_WEBMASTER_VERIFICATION =
  '#DaumWebMasterTool:eacaed9d9ac3e250c11b47f66d3b334261bf340f08da4ef2bd2e48f3f3a2f41a:4uCzzLUqxujtcV2gmf/uxw=='

const list = (v: string | string[] | undefined): string[] => (v === undefined ? [] : Array.isArray(v) ? v : [v])

/** robots.txt 본문 — 규칙 줄은 Next의 robots 직렬화(next/dist/build/webpack/loaders/metadata/resolve-route-data.js
 *  resolveRobots)와 같은 순서·모양, 맨 끝에 빈 줄 하나와 다음 웹마스터도구 확인 줄 */
export function robotsTxt(): string {
  let out = ''
  for (const rule of Array.isArray(ROBOTS.rules) ? ROBOTS.rules : [ROBOTS.rules]) {
    for (const agent of list(rule.userAgent ?? '*')) out += `User-Agent: ${agent}\n`
    for (const path of list(rule.allow)) out += `Allow: ${path}\n`
    for (const path of list(rule.disallow)) out += `Disallow: ${path}\n`
    if (rule.crawlDelay) out += `Crawl-delay: ${rule.crawlDelay}\n`
    out += '\n'
  }
  if (ROBOTS.host) out += `Host: ${ROBOTS.host}\n`
  for (const url of list(ROBOTS.sitemap)) out += `Sitemap: ${url}\n`
  return `${out}\n${DAUM_WEBMASTER_VERIFICATION}\n`
}
