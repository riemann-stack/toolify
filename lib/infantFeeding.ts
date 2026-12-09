/* lib/infantFeeding.ts — 분유 수유량 기준값 단일 소스 (분유 수유량 계산기 /tools/cooking/formula-feeding, 2026-12-09)
   ─ 모든 값은 2026-12-09에 아래 원문을 직접 읽고 옮겼다. 영문 따옴표는 원문 그대로, 날짜는 원문의 'Last Updated'·'업데이트'.
     [A] AAP HealthyChildren.org — Amount and Schedule of Baby Formula Feedings (Last Updated 2022-05-16,
         「Caring for Your Baby and Young Child: Birth to Age 5」 7판(2019)에서 옮긴 글)
         https://www.healthychildren.org/English/ages-stages/baby/formula-feeding/Pages/Amount-and-Schedule-of-Formula-Feedings.aspx
     [B] AAP HealthyChildren.org — How Often and How Much Should Your Baby Eat? (Last Updated 2024-04-02)
         https://www.healthychildren.org/English/ages-stages/baby/feeding-nutrition/Pages/How-Often-and-How-Much-Should-Your-Baby-Eat.aspx
     [C] AAP HealthyChildren.org 증상 안내(Symptom Checker) — Bottle-Feeding (Formula) Questions
         (Barton Schmitt MD, FAAP · © 2000-2025 Schmitt Pediatric Guidelines LLC)
         https://www.healthychildren.org/English/tips-tools/symptom-checker/Pages/symptomviewer.aspx?symptom=Bottle-Feeding+(Formula)+Questions
     [D] AAP HealthyChildren.org — Sample One-Day Menu for an 8- to 12-Month-Old (Last Updated 2025-06-18)
         https://www.healthychildren.org/English/ages-stages/baby/feeding-nutrition/Pages/Sample-One-Day-Menu-for-an-8-to-12-Month-Old.aspx
     [E] AAP HealthyChildren.org — How to Safely Prepare Formula with Water (Last Updated 2026-02-25)
         https://www.healthychildren.org/English/ages-stages/baby/formula-feeding/Pages/how-to-safely-prepare-formula-with-water.aspx
     [F] AAP HealthyChildren.org — Starting Solid Foods (Last Updated 2026-06-23)
         https://www.healthychildren.org/English/ages-stages/baby/feeding-nutrition/Pages/Starting-Solid-Foods.aspx
     [G] 질병관리청 국가건강정보포털 — 식이영양(영유아) (등록 2020-05-14 · 업데이트 2026-07-07)
         https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5212
   ─ 쓰지 않은 원문: AAP 'Bottle-Feeding: How It's Done'(Last Updated 2012-05-21)은 하루 36온스를 적어 [A]·[C]의 32온스와 다르고,
     AAP 'How much formula does my baby need?'(2018-03-23)의 '생후 며칠 뒤 1회 2~3온스'는 [A]·[B]의 '첫 주 1~2온스'와 달라 쓰지 않는다.
     질병관리청 [G]에는 분유의 몸무게당 양·월령별 1회 양이 없다(모유 섭취량·조유 주의만) — 그래서 양은 AAP 값이다.
   ─ 단위: AAP 원문은 미국 액량 온스(fl oz)·파운드(lb). 괄호 속 mL는 1온스 ≈ 30 mL 어림(32온스 = '960 mL', [C]는 '1 liter')이라
     쓰지 않고, 정의값(ML_PER_FL_OZ·KG_PER_LB)으로 바꾼다. 미국 식품 표시용 온스(21 CFR 101.9(b)(5)(viii))는 30 mL로 정해져 있지만
     AAP 글의 온스는 일반 액량 온스로 본다. */

/* ── 단위 (정의값) ─────────────────────────────────────────────────────── */

/** 미국 액량 온스 = 1/128 미국 갤런, 미국 갤런 = 231 in³, 1 in = 2.54 cm(1959 국제 야드·파운드 협정)
 *  → 231 × 2.54³ ÷ 128 = 29.5735295625 mL (정확값). 확인: en.wikipedia.org 'Fluid ounce'(2026-12-09) — nist.gov는 이 세션에서 접속이 막혀(403) 대조하지 못함 */
export const ML_PER_FL_OZ = 29.5735295625
/** 국제 파운드(avoirdupois) = 0.45359237 kg (1959 국제 야드·파운드 협정, 정확값). 확인: en.wikipedia.org 'Pound (mass)'(2026-12-09) */
export const KG_PER_LB = 0.45359237

/** AAP 본문 괄호의 mL가 쓰는 어림 — 1온스 ≈ 30 mL([A] "32 ounces (960 mL)", "1 to 2 ounces (30 to 60 ml)"). 계산에는 쓰지 않고 해설에서 차이를 밝힐 때만 */
export const AAP_PAREN_ML_PER_OZ = 30

export const ozToMl = (oz: number): number => oz * ML_PER_FL_OZ
export const mlToOz = (ml: number): number => ml / ML_PER_FL_OZ
export const kgToLb = (kg: number): number => kg / KG_PER_LB
export const lbToKg = (lb: number): number => lb * KG_PER_LB

/* ── 몸무게 기준 하루 양 · 하루 최대량 ─────────────────────────────────── */

/** [A] "On average, your baby should take in about 2½ ounces (75 mL) of infant formula a day for every pound (453 g) of body weight."
 *  [A] "If your baby consistently seems to want more or less than this, discuss it with your pediatrician." */
export const FORMULA_OZ_PER_LB_PER_DAY = 2.5
/** 몸무게 1 kg당 하루 mL = 2.5 × 29.5735295625 ÷ 0.45359237 = 162.996…(AAP 괄호 값 75 mL ÷ 453 g으로 하면 165.6 — 어림 차이) */
export const FORMULA_ML_PER_KG_PER_DAY = (FORMULA_OZ_PER_LB_PER_DAY * ML_PER_FL_OZ) / KG_PER_LB

/** [A] "Your baby should usually drink no more than an average of about 32 ounces (960 mL) of formula in 24 hours."
 *  [C] "The most amount of formula advised per day is 32 ounces (1 liter)." "If your baby needs over 32 ounces (1 liter), talk to your doctor about starting solids."
 *  → 32 × 29.5735295625 = 946.35… mL */
export const FORMULA_DAILY_MAX_OZ = 32
export const FORMULA_DAILY_MAX_ML = ozToMl(FORMULA_DAILY_MAX_OZ)
/** 몸무게 기준 양이 하루 최대에 닿는 몸무게 = 32 ÷ 2.5 = 12.8 lb ≈ 5.806 kg */
export const WEIGHT_RULE_CAP_KG = lbToKg(FORMULA_DAILY_MAX_OZ / FORMULA_OZ_PER_LB_PER_DAY)

/* ── 월령별 1회 양 (온스) ──────────────────────────────────────────────── */

/** [B] "Babies might only take in half ounce per feeding for the first day or two of life, but after that will usually drink 1 to 2 ounces at each feeding." */
export const FIRST_DAYS_OZ = 0.5
/** '첫 하루이틀' → 생후 0·1일 */
export const FIRST_DAYS_COUNT = 2
/** [A] "In the first week after birth, babies should be eating no more than about 1 to 2 ounces (30 to 60 ml) per feed." */
export const FIRST_WEEK_OZ: readonly [number, number] = [1, 2]
export const FIRST_WEEK_DAYS = 7
/** [A] "During the first month, babies gradually eat more until they take 3 to 4 ounces (90 to 120 ml) per feed, amounting to 32 ounces per day."
 *  [B] "By the end of the first month, most babies consume at least 3 or 4 ounces per feeding, about every 3 to 4 hours." */
export const END_OF_FIRST_MONTH_OZ: readonly [number, number] = [3, 4]

/** [C] 'Amounts - How Much Per Feeding: Newborn to 6 Months Old' — "The average amount of formula that babies take per feeding is:"
 *  "Newborn: 1-2 ounces (30-60 mL)" · "1 month old: 3-4 ounces (90-120 mL)" · "2 months old: 5 ounces (150 mL)"
 *  · "4 months old: 6 ounces (180 mL)" · "6 months old: 7-8 ounces (210-240 mL)"
 *  "The amount can vary depending on the baby's weight and if the baby is going through a growth spurt." */
export const AAP_PER_FEED_TABLE: readonly { months: number; label: string; oz: readonly [number, number] }[] = [
  { months: 0, label: '신생아', oz: [1, 2] },
  { months: 1, label: '1개월', oz: [3, 4] },
  { months: 2, label: '2개월', oz: [5, 5] },
  { months: 4, label: '4개월', oz: [6, 6] },
  { months: 6, label: '6개월', oz: [7, 8] },
]

/** [A] "By 6 months: Your baby will consume 6 to 8 ounces (180–240 mL) at each of 4 or 5 feedings in 24 hours."
 *  [B] "By 6 months old, they may take in 6 to 8 ounces at each of 4 or 5 feedings in 24 hours." */
export const SIX_MONTH_OZ: readonly [number, number] = [6, 8]
export const SIX_MONTH_FEEDS: readonly [number, number] = [4, 5]

/** [D] 8~12개월 — "your baby needs between 750 and 900 calories each day, of which about 400 to 500 should come from breast milk or formula
 *  (if you are not breastfeeding)—roughly 24 ounces (720 mL) a day."
 *  예시 식단: 아침·오전 간식·점심·저녁 "Breastmilk or 4 to 6 ounces formula", 자기 전 "Breastmilk or 6 to 8 ounces formula, or water" */
export const MENU_8_TO_12 = {
  dailyOz: 24,
  kcalPerDay: [750, 900] as const,
  kcalFromMilk: [400, 500] as const,
  mealOz: [4, 6] as const,
  mealFeeds: 4,
  bedtimeOz: [6, 8] as const,
}

/* ── 간격·횟수 ──────────────────────────────────────────────────────────── */

/** [B] "If bottle-fed, most newborns eat every 2 to 3 hours; 8 times is generally recommended as the minimum every 24 hours." */
export const NEWBORN_INTERVAL_H: readonly [number, number] = [2, 3]
export const NEWBORN_MIN_FEEDS = 8
/** [A] "Formula-fed babies typically feed on a more regular schedule, such as every 3 or 4 hours."
 *  [A] "By the end of the first month: ... a fairly predictable schedule of feedings about every 3 to 4 hours." */
export const FORMULA_INTERVAL_H: readonly [number, number] = [3, 4]
/** [C] "From birth to 3 months of age, feed every 2 to 3 hours." "From 3 to 9 months of age, feed every 3 to 4 hours." */
export const CHECKER_INTERVALS: readonly { fromMonths: number; toMonths: number; hours: readonly [number, number] }[] = [
  { fromMonths: 0, toMonths: 3, hours: [2, 3] },
  { fromMonths: 3, toMonths: 9, hours: [3, 4] },
]
/** [C] "Infants often set their own schedule by 1 to 2 months of age." */
export const OWN_SCHEDULE_MONTHS: readonly [number, number] = [1, 2]
/** [A] "If your baby sleeps longer than 4 to 5 hours during the first few weeks after birth and starts missing feedings, wake them up and offer a bottle." */
export const WAKE_AFTER_H: readonly [number, number] = [4, 5]
/** [C] "Most newborns need to be fed at least twice each night." */
export const NEWBORN_NIGHT_FEEDS_MIN = 2
/** [A] "Between 2 and 4 months of age (or when the baby weighs more than 12 lb. [5.4 kg]), most formula-fed babies no longer need a
 *  middle-of-the-night feedings. ... they may go longer between daytime feedings—occasionally up to 4 or 5 hours at a time." */
export const NIGHT_FEED_DROP_MONTHS: readonly [number, number] = [2, 4]
export const NIGHT_FEED_DROP_LB = 12
export const DAYTIME_GAP_MAX_H: readonly [number, number] = [4, 5]
/** [C] "Most formula-fed babies give up night feedings by 4 months of age." */
export const NIGHT_FEEDS_GONE_BY_MONTHS = 4
/** [C] "Feedings shouldn't take more than 20 minutes." */
export const FEED_MAX_MINUTES = 20

/* ── 잘 먹고 있는지 · 진료가 필요한 때 ─────────────────────────────────── */

/** [B] "In the first few days after birth, a baby should have 2 to 3 wet diapers each day.
 *  After the first 4 to 5 days, a baby should have at least 5 to 6 wet diapers a day." */
export const WET_DIAPERS_FIRST_DAYS: readonly [number, number] = [2, 3]
export const WET_DIAPERS_AFTER_DAYS: readonly [number, number] = [4, 5]
export const WET_DIAPERS_AFTER: readonly [number, number] = [5, 6]
/** [C] When To Call — "Dehydration suspected. No urine in more than 8 hours, dark urine, very dry mouth and no tears."
 *  "Will not drink or drinks very little for more than 8 hours" (둘 다 'Call Doctor or Seek Care Now')
 *  "Does not seem to be gaining enough weight" ('Contact Doctor Within 24 Hours') */
export const CALL_NO_URINE_H = 8
export const CALL_LITTLE_DRINK_H = 8

/* ── 조유 · 이유식 ─────────────────────────────────────────────────────── */

/** [E] "For infants younger than 2 months of age, those who were born prematurely and those who have a weakened immune system,
 *  boiled water should be used ... After boiling the water, let it cool for about 5 minutes."
 *  "Prepared formula must be discarded within 1 hour after feeding it from the bottle to your baby."
 *  "Prepared formula that has not been fed to your baby may be stored in the refrigerator for 24 hours"
 *  "Babies in the first 6 months after birth do not need water or other liquids such as juices in addition to formula or breast milk,
 *  unless a pediatrician specifically advises you otherwise." */
export const PREP = {
  boilUnderMonths: 2,
  coolMinutes: 5,
  discardAfterFeedH: 1,
  fridgeUnfedH: 24,
  noExtraWaterUnderMonths: 6,
} as const

/** 이유식 시작 — [C] "Bottle-fed infants should be started on baby foods around 6 months of age." "Delaying solids past 9 months of age is not advised."
 *  [G] "보통 생후 약 6개월에 아이의 발달 준비 상태를 보고 시작합니다."
 *  [F] "at first, your baby will still be getting most of their nutrition from breast milk, formula or both." */
export const SOLIDS_START_MONTHS = 6
export const SOLIDS_NOT_PAST_MONTHS = 9

/** [G] "영아의 영양소 섭취기준은 0~5개월에는 모유로 섭취하는 양(평균 780 mL)이면 충분하지만, 6~11개월에는 모유 섭취(평균 600 mL)와
 *  이유 보충식을 통한 섭취를 함께 고려합니다." — 분유가 아니라 모유 섭취량(영양소 섭취기준의 바탕)이다 */
export const KDCA_BREASTMILK_ML = { m0to5: 780, m6to11: 600 } as const

/** 계산기가 다루는 월령 — 돌(12개월) 전까지. [C] "Cow's milk should not be given to babies before 12 months of age." */
export const MAX_MONTHS = 12
