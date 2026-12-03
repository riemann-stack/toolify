/* lib/krNutritionDailyValues.ts — 영양성분 1일 기준치·나트륨 권고 (단일 소스)
   근거
   - 식품의약품안전처 고시 「식품등의 표시기준」의 1일 영양성분 기준치 — 포장 영양표시의 '%'가 이 값을 분모로 쓴다.
     열량 2,000kcal · 나트륨 2,000mg · 탄수화물 324g · 지방 54g · 단백질 55g.
     국가법령정보센터 https://www.law.go.kr/행정규칙/식품등의표시기준
     (2026-12-03 라면 물양 계산기 ramenUtils.ts에서 값을 그대로 옮김. 이번에 고시 원문을 다시 대조하지는 못했다 —
      고시가 개정되면 여기 한 곳만 고친다.)
   - WHO 성인 나트륨 섭취 권고: 하루 2,000mg 미만(소금 5g 미만). WHO Sodium reduction 팩트시트
     https://www.who.int/news-room/fact-sheets/detail/sodium-reduction */

/** 1일 영양성분 기준치 (식약처 「식품등의 표시기준」) */
export const KR_DAILY_VALUE = {
  kcal: 2000,     // kcal
  sodium: 2000,   // mg
  protein: 55,    // g
  fat: 54,        // g
  carb: 324,      // g
} as const

/** WHO 성인 나트륨 섭취 권고 상한 (mg/일, '미만') */
export const WHO_SODIUM_LIMIT_MG = 2000
