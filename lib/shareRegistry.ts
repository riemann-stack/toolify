/* lib/shareRegistry.ts — 결과 미리보기 공유(2026-12)의 서버 쪽 목록: 도구 경로 → 링크 쿼리를 결과(ShareSpec)로.
   ─ 쓰는 곳: app/s/[cat]/[slug]/route.ts(미리보기 HTML) · app/og/r/[cat]/[slug]/route.ts(결과 그림). 서버 전용 —
     모든 도구의 계산 모듈을 끌어오므로 브라우저 코드에서 import하지 않는다(브라우저는 lib/sharePreview의 목록만 쓴다).
   ─ 각 도구의 <도구>ShareInput(검증)·<도구>Share(카드·쿼리·문장)를 그대로 쓴다 — 받은 사람이 여는 계산기, 화면의 결과 이미지와 같은 값.
   ─ 목록은 lib/sharePreview SHARE_PREVIEW_PATHS와 같아야 한다(tests/share-preview.test.mts).
   ─ 결과 그림 주소의 판(RESULT_OG_VERSION_KEY)은 카드 내용·색·RESULT_OG_REV의 해시 — 결과나 그림 모양이 바뀌면 주소가 바뀌어
     카카오톡 등의 이미지 캐시를 피한다. 그림 모양(lib/resultOgCard.ts)을 바꾸면 RESULT_OG_REV를 올린다. */
import { createHash } from 'node:crypto'
import { shareQuery, type ShareSpec } from './shareSpec'
import { SHARE_PREVIEW_PATHS } from './sharePreview'
import { TOOL_OG_SIZE, toolOgSpec } from './toolOgImage'
import { ramenShare, ramenShareInput } from '@/app/tools/cooking/ramen/ramenUtils'
import { vocalShare, vocalShareInput } from '@/app/tools/art/vocal-range/vocalData'
import { lunarShare, lunarShareInput } from '@/app/tools/date/lunar/lunarUtils'
import { lightingShare, lightingShareInput } from '@/app/tools/interior/lighting/lightingUtils'
import { historyEraShare, historyEraShareInput } from '@/app/tools/date/history-era/historyEraData'
import { networkShare, networkShareInput } from '@/app/tools/dev/network-test/networkTestUtils'
import { heightRankShare, heightRankShareInput } from '@/app/tools/life/height-rank/heightRankData'
import { fitnessRankShare, fitnessRankShareInput } from '@/app/tools/sports/fitness-rank/fitnessRankData'
import { marriageAgeShare, marriageAgeShareInput } from '@/app/tools/life/marriage-age/marriageAgeData'
import { commuteShare, commuteShareInput } from '@/app/tools/life/commute-time/commuteData'
import { historicalMoneyShare, historicalMoneyShareInput } from '@/app/tools/finance/historical-money/historicalMoneyData'
import { militaryShare, militaryShareInput } from '@/app/tools/date/military/militaryUtils'
import { hieroglyphShare, hieroglyphShareInput } from '@/app/tools/art/hieroglyph/hieroglyphData'

export type SharePreviewPath = (typeof SHARE_PREVIEW_PATHS)[number]
type Builder = (p: URLSearchParams) => ShareSpec | null

/** 검증 → 카드 — 검증을 못 넘으면 null */
function pipe<I>(input: (p: URLSearchParams) => I | null, build: (i: I) => ShareSpec | null): Builder {
  return (p) => {
    const i = input(p)
    return i === null ? null : build(i)
  }
}

export const SHARE_BUILDERS: Record<SharePreviewPath, Builder> = {
  '/tools/cooking/ramen': pipe(ramenShareInput, ramenShare),
  '/tools/art/vocal-range': pipe(vocalShareInput, vocalShare),
  '/tools/date/lunar': pipe(lunarShareInput, lunarShare),
  '/tools/interior/lighting': pipe(lightingShareInput, lightingShare),
  '/tools/date/history-era': pipe(historyEraShareInput, historyEraShare),
  '/tools/dev/network-test': pipe(networkShareInput, networkShare),
  '/tools/life/height-rank': pipe(heightRankShareInput, heightRankShare),
  '/tools/sports/fitness-rank': pipe(fitnessRankShareInput, fitnessRankShare),
  '/tools/life/marriage-age': pipe(marriageAgeShareInput, marriageAgeShare),
  '/tools/life/commute-time': pipe(commuteShareInput, commuteShare),
  '/tools/finance/historical-money': pipe(historicalMoneyShareInput, historicalMoneyShare),
  '/tools/date/military': pipe(militaryShareInput, militaryShare),
  '/tools/art/hieroglyph': pipe(hieroglyphShareInput, hieroglyphShare),
}

export function isSharePreviewPath(path: string): path is SharePreviewPath {
  return Object.prototype.hasOwnProperty.call(SHARE_BUILDERS, path)
}

/** 링크 쿼리의 결과 — 목록에 없는 도구·검증 실패·계산 오류는 null(부르는 쪽이 도구 주소로 보낸다) */
export function buildShare(path: string, p: URLSearchParams): ShareSpec | null {
  if (!isSharePreviewPath(path)) return null
  try {
    return SHARE_BUILDERS[path](p)
  } catch {
    return null
  }
}

/** 결과 그림 모양 판 — lib/resultOgCard.ts의 배치·글자 크기·고정 문구를 바꾸면 올린다 */
export const RESULT_OG_REV = 1
/** 결과 그림 주소에서 판(해시)을 담는 쿼리 이름 — 도구의 입력값 쿼리(v·d 등)와 겹치지 않게 */
export const RESULT_OG_VERSION_KEY = 'ogv'

/** 결과 그림(og:image) 한 장 — 주소는 /og/r/<분야>/<도구>?입력값&ogv=해시 */
export function resultOgImage(path: SharePreviewPath, spec: ShareSpec): { url: string; width: number; height: number; alt: string } {
  const tool = toolOgSpec(path)
  const v = createHash('sha256')
    .update(JSON.stringify([RESULT_OG_REV, spec.card, tool?.colors ?? null, tool?.icon ?? null]))
    .digest('hex')
    .slice(0, 10)
  const q = shareQuery(spec.params)
  return {
    url: `/og/r/${path.slice('/tools/'.length)}${q ? `${q}&` : '?'}${RESULT_OG_VERSION_KEY}=${v}`,
    ...TOOL_OG_SIZE,
    alt: `${spec.text} — Youtil ${spec.card.tool}`,
  }
}
