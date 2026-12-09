/* lib/seasonal.ts — 홈 '이달에 필요한 계산' (2026-12 리디자인 1단계)
   ─ 달마다 실제로 생기는 일(연말정산·종합소득세·명절·휴가·김장 등)에 맞춰 도구 3~4개를 고른다. 홈은 ISR(1시간)이라 달이 바뀌면 저절로 바뀐다.
   ─ hook(한 줄 이유)에는 바뀔 수 있는 숫자·날짜를 쓰지 않는다 — 정확한 날짜·금액은 도구 안(lib 단일 소스)에서만.
   ─ href는 레지스트리(lib/tools.ts)에 있어야 한다. 도구를 지우거나 합치면 tests/seasonal.test.mts가 알려 준다. */

export interface SeasonalPick {
  href: string
  /** 왜 지금 이 계산인지 한 줄 */
  hook: string
}

export const SEASONAL: Record<number, SeasonalPick[]> = {
  1: [
    { href: '/tools/finance/year-end-tax', hook: '연말정산 시즌, 13월의 월급 미리 보기' },
    { href: '/tools/finance/salary', hook: '새해 연봉, 매달 통장에 얼마?' },
    { href: '/tools/date/lunar', hook: '설날·음력 생일 날짜 확인' },
    { href: '/tools/date/holiday-bridge', hook: '올해 연휴 미리 짜기' },
  ],
  2: [
    { href: '/tools/finance/year-end-tax', hook: '연말정산 환급액 확인' },
    { href: '/tools/cooking/holiday-table', hook: '설 상차림 양 계산' },
    { href: '/tools/life/kinship', hook: '명절에 헷갈리는 가족 호칭' },
  ],
  3: [
    { href: '/tools/finance/salary', hook: '연봉 협상 전에 실수령액 비교' },
    { href: '/tools/edu/nesin-5grade', hook: '새 학기 내신 등급 계산' },
    { href: '/tools/edu/review-interval', hook: '새 학기 복습 계획 세우기' },
  ],
  4: [
    { href: '/tools/sports/hiking-time', hook: '봄 산행 시간 계산' },
    { href: '/tools/sports/pace', hook: '봄 마라톤 페이스 맞추기' },
    { href: '/tools/health/uv-protection', hook: '자외선 지수별 차단 시간' },
  ],
  5: [
    { href: '/tools/finance/freelance-tax', hook: '5월 종합소득세 신고 준비' },
    { href: '/tools/life/gift-money', hook: '결혼식 시즌 축의금 고민' },
    { href: '/tools/date/holiday-bridge', hook: '징검다리 연휴 계획' },
  ],
  6: [
    { href: '/tools/finance/car-tax', hook: '6월 자동차세 확인' },
    { href: '/tools/finance/property-holding-tax', hook: '6월 1일 기준 주택 보유세' },
    { href: '/tools/interior/dehumidifier', hook: '장마 전 제습기 용량' },
  ],
  7: [
    { href: '/tools/life/travel-budget', hook: '여름휴가 여행 예산' },
    { href: '/tools/interior/ac-capacity', hook: '에어컨 평형 고르기' },
    { href: '/tools/finance/hourly-pay', hook: '알바 급여·주휴수당 계산' },
  ],
  8: [
    { href: '/tools/health/heat-hydration', hook: '폭염 속 물·전해질 섭취량' },
    { href: '/tools/life/customs', hook: '해외 쇼핑 관부가세 미리 계산' },
    { href: '/tools/life/travel-tip', hook: '해외여행 팁 얼마나?' },
  ],
  9: [
    { href: '/tools/cooking/holiday-table', hook: '추석 상차림 양 계산' },
    { href: '/tools/life/kinship', hook: '명절에 헷갈리는 가족 호칭' },
    { href: '/tools/date/holiday-bridge', hook: '추석 연휴 길게 쉬는 법' },
  ],
  10: [
    { href: '/tools/sports/race-predictor', hook: '가을 마라톤 기록 예측' },
    { href: '/tools/sports/carb-loading', hook: '대회 전 카보로딩 계획' },
    { href: '/tools/sports/hiking-time', hook: '단풍 산행 시간 계산' },
  ],
  11: [
    { href: '/tools/cooking/kimjang', hook: '김장 배추·양념 양 계산' },
    { href: '/tools/finance/year-end-tax', hook: '연말정산 미리 보기' },
    { href: '/tools/date/dday', hook: '수능·연말 D-Day 세기' },
    { href: '/tools/health/health-checkup', hook: '올해 건강검진, 연말 전에 받았나요?' },
  ],
  12: [
    { href: '/tools/finance/year-end-tax', hook: '13월의 월급 미리 보기' },
    { href: '/tools/life/dutch', hook: '송년회 정산' },
    { href: '/tools/date/dday', hook: '성탄절·새해까지 D-Day' },
    { href: '/tools/health/health-checkup', hook: '해 넘기기 전 건강검진 대상 확인' },
  ],
}

/** 그달의 추천(1~12). 범위 밖이면 빈 배열 */
export function seasonalPicks(month: number): SeasonalPick[] {
  return SEASONAL[month] ?? []
}
