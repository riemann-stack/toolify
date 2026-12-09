/* lib/quickAnswerRegistry.ts (서버 전용) — 도구 주소 → '한 줄 답'(lib/quickAnswer) 함수 목록.
   ─ 쓰는 곳: 홈 '요즘 많이 찾는 계산기' 카드(app/page.tsx)가 설명 대신 예시 결과 한 줄(short)을 보인다.
     도구 페이지는 자기 함수를 직접 부른다(<QuickAnswer {...<도구>QuickAnswer()} />).
   ─ GA 순위(app/popular-tools.json)는 매주 바뀐다 — 목록에 없는 도구는 카드가 레지스트리 설명(tool.desc)을 그대로 쓴다.
     새 도구에 한 줄 답을 붙이면 여기에도 더한다(tests/quick-answer.test.mts가 페이지·목록을 맞춰 본다).
   ─ 도구 계산 모듈을 끌어오므로 브라우저 코드에서 import하지 않는다(lib/shareRegistry처럼 — 테스트가 읽을 수 있게 'server-only'는 두지 않는다). */
import type { QuickAnswerSpec } from './quickAnswer'
import { historicalMoneyQuickAnswer } from '@/app/tools/finance/historical-money/historicalMoneyData'
import { ramenQuickAnswer } from '@/app/tools/cooking/ramen/ramenUtils'
import { heightRankQuickAnswer } from '@/app/tools/life/height-rank/heightRankData'
import { vocalQuickAnswer } from '@/app/tools/art/vocal-range/vocalData'
import { wealthQuickAnswer } from '@/app/tools/finance/wealth-rank/wealthData'
import { lunarQuickAnswer } from '@/app/tools/date/lunar/lunarUtils'
import { lightingQuickAnswer } from '@/app/tools/interior/lighting/lightingUtils'
import { historyEraQuickAnswer } from '@/app/tools/date/history-era/historyEraData'
import { networkQuickAnswer } from '@/app/tools/dev/network-test/networkTestUtils'
import { militaryQuickAnswer } from '@/app/tools/date/military/militaryUtils'
import { salaryQuickAnswer } from '@/app/tools/finance/salary/salaryUtils'
import { weightRankQuickAnswer } from '@/app/tools/life/weight-rank/weightRankData'
import { kinshipQuickAnswer } from '@/app/tools/life/kinship/kinshipData'
import { commercialLeaseQuickAnswer } from '@/app/tools/finance/commercial-lease/commercialLeaseUtils'
import { healthCheckupQuickAnswer } from '@/app/tools/health/health-checkup/healthCheckupUtils'

/** 도구 경로 → 한 줄 답 (날짜가 들어가는 답은 부를 때의 오늘 — 홈은 1시간마다 다시 그린다) */
export const QUICK_ANSWERS: Readonly<Record<string, () => QuickAnswerSpec>> = {
  '/tools/finance/historical-money': historicalMoneyQuickAnswer,
  '/tools/cooking/ramen': ramenQuickAnswer,
  '/tools/life/height-rank': heightRankQuickAnswer,
  '/tools/art/vocal-range': vocalQuickAnswer,
  '/tools/finance/wealth-rank': wealthQuickAnswer,
  '/tools/date/lunar': () => lunarQuickAnswer(),
  '/tools/interior/lighting': lightingQuickAnswer,
  '/tools/date/history-era': () => historyEraQuickAnswer(),
  '/tools/dev/network-test': networkQuickAnswer,
  '/tools/date/military': () => militaryQuickAnswer(),
  '/tools/finance/salary': salaryQuickAnswer,
  '/tools/life/weight-rank': weightRankQuickAnswer,
  '/tools/life/kinship': kinshipQuickAnswer,
  '/tools/finance/commercial-lease': commercialLeaseQuickAnswer,
  '/tools/health/health-checkup': () => healthCheckupQuickAnswer(),
}

/** 홈 카드 한 줄 — 없으면 null(카드는 도구 설명을 쓴다) */
export function quickAnswerFor(href: string): QuickAnswerSpec | null {
  const f = QUICK_ANSWERS[href]
  return f ? f() : null
}
