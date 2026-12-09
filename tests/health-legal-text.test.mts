/* 건강 계산기 — 문구 속 법정 수치의 단일 소스(lib) 연결 회귀 테스트 (node:test)
   실행: npx tsx --test tests/health-legal-text.test.mts
   - 국가건강검진·암검진 대상 계산기의 페이지·계산기·Utils에 lib/krHealthCheckup 값(대상 나이·주기·본인부담·갑년·고시 번호·
     공단 전화·공복·결과 통보 기한)을 손으로 다시 치지 않는다. 금지 문구도 lib 값으로 만든다 — 고시가 바뀌어 lib 값을 고치면 바뀐 값이 금지된다.
   - 막지 않는 것: 예시 입력(하루 1.5갑 × 20년·반 갑 × 40년, 36·49세 예시, 한 줄 답의 46·36·26세), 지난 사실의 연도
     (2016·2017년도 자궁경부암 부칙, 2025년 C형간염 안내, 보도자료 날짜), 입력 칸 한계(1900년생·하루 10갑·90년), 연도 표시. (2026-12-09) */
import { noHandTyped } from './legalText.mjs'
import {
  CANCER_COPAY_RATE, CANCER_RULES, CANCER_SUPPORT_PREMIUM_PERCENTILE, COLONOSCOPY_DEFER_YEARS, FASTING_HOURS, GENERAL_RULES,
  LUNG_PACK_YEARS_MIN, LUNG_QUIT_YEARS_MAX, NHIS_PHONE, RESULT_NOTICE_DAYS,
} from '../lib/krHealthCheckup'
import { cycleText, pctOf, scheduleText, yearsText } from '../app/tools/health/health-checkup/healthCheckupUtils'

const D = 'app/tools/health/health-checkup/'
const FILES = [`${D}page.tsx`, `${D}HealthCheckupClient.tsx`, `${D}healthCheckupUtils.ts`]

const bad: string[] = []
for (const g of Object.values(GENERAL_RULES)) {
  const [lo, hi] = g.medicalAidGeneralAges
  bad.push(
    `${g.adultMinAge}세 이상`, `${g.adultMinAge}세부터`, `${lo}~${hi}세`, `${g.medicalAidTransitionMinAge}세 이상`,
    yearsText(g.cycleYears), `${g.cycleYears}년 주기`, g.notice.replace('보건복지부고시 ', ''),
  )
  for (const it of [...g.ageItems, ...g.aidTransitionItems]) if (it.segments.some(s => s.ages)) bad.push(scheduleText(it))
}
for (const set of Object.values(CANCER_RULES)) {
  bad.push(set.notice.replace('보건복지부고시 ', ''))
  for (const r of set.rules) {
    bad.push(r.maxAge !== undefined ? `${r.minAge}~${r.maxAge}세` : `${r.minAge}세 이상`, `${r.minAge}세부터`)
    if (r.maxAge !== undefined) bad.push(`${r.maxAge}세까지`)
    if (r.cycleMonths !== 12) bad.push(cycleText(r.cycleMonths))
  }
}
bad.push(
  `${LUNG_PACK_YEARS_MIN}갑년`, `금연 ${LUNG_QUIT_YEARS_MAX}년`,
  pctOf(CANCER_COPAY_RATE), pctOf(1 - CANCER_COPAY_RATE), `하위 ${CANCER_SUPPORT_PREMIUM_PERCENTILE}%`,
  NHIS_PHONE, `${FASTING_HOURS}시간`, `${RESULT_NOTICE_DAYS}일`, `${COLONOSCOPY_DEFER_YEARS}년`,
)

noHandTyped(FILES, bad)
