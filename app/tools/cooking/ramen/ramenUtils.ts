/* ──────────────────────────────────────────────────────
   cooking/ramen/ramenUtils.ts
   라면 물양 — 한국 인기 18종 라면별·국물 농도·토핑·시간
   ※ 권장 물양·시간은 제조사 봉지 표기를 기준으로 한 일반 가이드입니다.
     정확한 값은 브랜드·생산 시기(리뉴얼)·냄비·화력·고도·습도·취향에 따라 달라집니다.
   ※ 영양정보(kcal·나트륨·단백질·지방·탄수)는 제조사 표기(봉지/용기 1개) 기준이며
     제품 리뉴얼 시 변동될 수 있습니다. 제품마다 근거(제조사·판매처가 옮긴 봉지 표기)와 확인한 날을 주석에 적는다.
     근거 없이 값을 바꾸지 않는다 — 출처끼리 엇갈리면 그대로 두고 주석에 남긴다.
   ※ 1일 영양성분 기준치·WHO 나트륨 권고는 lib/krNutritionDailyValues.ts 단일 소스.
   ────────────────────────────────────────────────────── */
import type { QuickAnswerSpec } from '@/lib/quickAnswer'
import { KR_DAILY_VALUE, WHO_SODIUM_LIMIT_MG } from '@/lib/krNutritionDailyValues'
import { intParam, type ShareSpec } from '@/lib/shareSpec'

export { KR_DAILY_VALUE }
/** WHO 성인 나트륨 권고(하루 2,000mg 미만) — lib/krNutritionDailyValues */
export const WHO_DAILY_SODIUM = WHO_SODIUM_LIMIT_MG
/** 한 끼 열량 기준 — 1일 기준치(2,000kcal)를 세 끼로 나눈 값, 10kcal 단위 (약 670kcal) */
export const MEAL_KCAL = Math.round(KR_DAILY_VALUE.kcal / 3 / 10) * 10

/* ─── 라면 데이터 (한국 인기 18종) ─── */
export interface RamenType {
  id: string
  name: string
  /** 칩에 쓰는 짧은 이름 (없으면 name) */
  short?: string
  brand: string
  baseWater: number       // 1개 기준 ml (제조사 봉지 표기)
  type: 'broth' | 'jjajang' | 'stir' | 'cold' | 'cup'
  category: string        // 매운국물·구수한국물·짜장 등
  cookTime: number        // 초 (분 × 60, 제조사 표기)
  waterDrainMl?: number   // 짜장·볶음·비빔 시 따라낸 후 남기는 물 (ml)
  desc?: string
  // 영양 (봉지/용기 1개, 제조사 표기 기준)
  servingG: number        // 중량 g
  kcal: number
  sodium: number          // mg
  protein: number         // g
  fat: number             // g
  carb: number            // g
}

export const RAMEN_TYPES: RamenType[] = [
  // ── 매운 국물 ──
  // 신라면: 물 550ml·4분 30초, 120g 500kcal·나트륨 1,790mg — 더팩트 2025-01(news.tf.co.kr/read/economy/2173937.htm)·
  //   SSG 상품 0000008333649의 봉지 표기와 같다. 확인 2026-12-03
  { id: 'shin',          name: '신라면',          brand: '농심',   baseWater: 550,
    type: 'broth',  category: '매운국물', cookTime: 4*60+30,
    desc: '한국 대표 매운 국물라면',
    servingG: 120, kcal: 500, sodium: 1790, protein: 10, fat: 16, carb: 79 },
  // 진라면 매운맛: 2024-09-09 리뉴얼(2013년 뒤 11년 만)로 권장 물 550 → 500ml('생수병 1개') —
  //   위키트리 981774, 코리아중앙데일리(v.daum.net/v/20240909134714189). 봉지의 2개 물양 850ml(더팩트 2025-01)는
  //   국물라면 2개 배수 1.7과 같다(BAG_MULTI_PACK). 시간 4분: 비즈워치 2021-05-07 표준 조리법
  //   (news.bizwatch.co.kr/article/consumer/2021/05/07/0015), 코스트코 604876 '4분간 더 끓입니다'.
  //   영양 120g 500kcal·나트륨 1,860mg(코스트코 604876). 확인 2026-12-03
  { id: 'jin',           name: '진라면 (매운맛)', short: '진라면', brand: '오뚜기', baseWater: 500,
    type: 'broth',  category: '매운국물', cookTime: 4*60,
    servingG: 120, kcal: 500, sodium: 1860, protein: 10, fat: 14, carb: 80 },
  // 열라면: 오뚜기 제품. 봉지 조리법 '물 500ml … 4분간 더 끓입니다', 영양 120g 515kcal·나트륨 1,830mg.
  //   코스트코 688830은 510kcal·1,710mg으로 달라 출처가 엇갈림 — 봉지 재확인 전까지 그대로 둔다(2026-12-03)
  { id: 'yeol',          name: '열라면',          brand: '오뚜기', baseWater: 500,
    type: 'broth',  category: '매운국물', cookTime: 4*60,
    desc: '신라면보다 매운 매운맛 강조 라면',
    servingG: 120, kcal: 515, sodium: 1830, protein: 11, fat: 17, carb: 79 },
  // 오징어짬뽕: 물 550ml·'4분 30초 정도 더 끓인다'(SSG 상품 0000008333658) → 시간 5분 → 4분 30초로 고침.
  //   영양은 판매처마다 기준 중량이 달라(1,750mg이 봉지·컵 어느 쪽인지 불분명) 그대로. 확인 2026-12-03
  { id: 'jjamppong',     name: '오징어짬뽕',      brand: '농심',   baseWater: 550,
    type: 'broth',  category: '해물매운', cookTime: 4*60+30,
    servingG: 124, kcal: 500, sodium: 1860, protein: 11, fat: 16, carb: 78 },
  // 진짬뽕 130g: '물 550ml에 건더기스프 … 액체스프와 면을 넣은 후 5분간 더 끓입니다 … 조리 후 유성스프',
  //   영양 500kcal·나트륨 1,780mg·탄수 79g·지방 16g·단백질 10g — 코스트코 687044 상품 정보의 봉지 표기
  //   (예전 값 600ml·4분 30초·555kcal·1,730mg은 근거를 찾지 못함). 2025-12-03 10주년 리뉴얼(유성스프 불맛 강화)
  //   뒤의 봉지 표기는 확인하지 못했다 — 바뀌었으면 다시 고친다. 확인 2026-12-03
  { id: 'jinjjambbong',  name: '진짬뽕',          brand: '오뚜기', baseWater: 550,
    type: 'broth',  category: '해물매운', cookTime: 5*60,
    desc: '굵은 면·불맛 해물짬뽕',
    servingG: 130, kcal: 500, sodium: 1780, protein: 10, fat: 16, carb: 79 },
  // 신라면 블랙 134g: 물 550ml·4분 30초 일치, 575kcal·나트륨 1,780mg(코스트코 693040, FatSecret 575kcal).
  //   단백질·지방·탄수화물은 다시 확인하지 못해 그대로. 확인 2026-12-03
  { id: 'shin-black',    name: '신라면 블랙',     brand: '농심',   baseWater: 550,
    type: 'broth',  category: '진한국물', cookTime: 4*60+30,
    servingG: 134, kcal: 575, sodium: 1780, protein: 13, fat: 16, carb: 80 },
  // 너구리 120g: 물 550ml·5분 일치, 495kcal·나트륨 1,760mg·탄수 83g·지방 14g·단백질 8g(코스트코 612003). 확인 2026-12-03
  { id: 'neoguri',       name: '너구리',          brand: '농심',   baseWater: 550,
    type: 'broth',  category: '해물국물', cookTime: 5*60,
    servingG: 120, kcal: 495, sodium: 1760, protein: 8, fat: 14, carb: 83 },

  // ── 구수한 국물 ──
  // 안성탕면 125g: 물 550ml·4분 30초·525kcal·탄수 82g·단백질 11g 일치, 나트륨 1,850 → 1,790mg·지방 16 → 17g
  //   (코스트코 612001 상품 정보의 봉지 표기). 확인 2026-12-03
  { id: 'ansung',        name: '안성탕면',        brand: '농심',   baseWater: 550,
    type: 'broth',  category: '구수한국물', cookTime: 4*60+30,
    servingG: 125, kcal: 525, sodium: 1790, protein: 11, fat: 17, carb: 82 },
  // 무파마탕면: 봉지 표기를 확인하지 못함(2026-12-03) — 그대로
  { id: 'mupama',        name: '무파마탕면',      brand: '농심',   baseWater: 550,
    type: 'broth',  category: '얼큰국물', cookTime: 4*60+30,
    desc: '무·파·마늘 베이스 얼큰한 국물',
    servingG: 122, kcal: 505, sodium: 1720, protein: 10, fat: 15, carb: 83 },
  // 삼양라면: 봉지 조리법 '물 550ml … 4분간 더 끓입니다'. 120g 515kcal·나트륨 1,820mg(코스트코 635148, FatSecret 515kcal).
  //   코스트코 635148의 물 '500mL'는 다른 안내(550ml)와 엇갈려 물양은 그대로 둔다. 단백질·지방·탄수는 다시 확인하지 못함. 확인 2026-12-03
  { id: 'samyang',       name: '삼양라면',        brand: '삼양',   baseWater: 550,
    type: 'broth',  category: '구수한국물', cookTime: 4*60,
    servingG: 120, kcal: 515, sodium: 1820, protein: 10, fat: 15, carb: 80 },
  // 사리곰탕면: 봉지 표기를 확인하지 못함(2026-12-03) — 그대로
  { id: 'sari',          name: '사리곰탕',        brand: '농심',   baseWater: 550,
    type: 'broth',  category: '맑은국물', cookTime: 4*60+30,
    servingG: 110, kcal: 500, sodium: 1430, protein: 9, fat: 16, carb: 78 },

  // ── 짜장·볶음 (물 따라내기) ──
  // 짜파게티: 봉지 조리법 '물 600ml를 끓인 후에 면과 후레이크를 넣고 5분 더 끓입니다'·물 8스푼 남기기 일치(확인 2026-12-03).
  //   영양은 판매처 표기를 찾지 못해 그대로
  { id: 'jjapaghetti',   name: '짜파게티',        brand: '농심',   baseWater: 600,
    type: 'jjajang', category: '짜장', cookTime: 5*60, waterDrainMl: 120,
    desc: '끓인 후 물 8큰술(약 120ml) 남기고 따라낸 뒤 분말스프 + 올리브유',
    servingG: 140, kcal: 600, sodium: 1110, protein: 9, fat: 20, carb: 90 },
  // 짜파게티 블랙: 2024-04-29 '짜파게티 더블랙'(굵은 건면)이 나왔지만 그 제품의 봉지 표기(중량·영양·조리법)를
  //   판매처·제조사 자료로 확인하지 못해 이름·값을 그대로 둔다(2026-12-03)
  { id: 'chapagetti-black', name: '짜파게티 블랙', brand: '농심', baseWater: 600,
    type: 'jjajang', category: '짜장', cookTime: 5*60, waterDrainMl: 120,
    servingG: 143, kcal: 620, sodium: 1200, protein: 11, fat: 22, carb: 90 },

  // 불닭볶음면 140g: 530kcal·나트륨 1,280mg(다나와 14296367) 일치. 확인 2026-12-03
  { id: 'buldak',        name: '불닭볶음면',      brand: '삼양',   baseWater: 600,
    type: 'stir',   category: '볶음매운', cookTime: 5*60, waterDrainMl: 120,
    desc: '물 8큰술(120ml) 남기고 따라낸 뒤 액상소스 + 후레이크 + 김',
    servingG: 140, kcal: 530, sodium: 1280, protein: 12, fat: 16, carb: 85 },

  // ── 비빔 (찬물 헹굼) ──
  // 팔도 비빔면: 3분 일치. 나트륨은 판매처 표기끼리 엇갈려(1,090·1,350mg 등) 그대로(2026-12-03)
  { id: 'bibim',         name: '팔도 비빔면',     short: '비빔면', brand: '팔도',   baseWater: 600,
    type: 'cold',   category: '비빔', cookTime: 3*60, waterDrainMl: 0,
    desc: '면만 익힌 뒤 찬물에 헹궈 비빔장',
    servingG: 130, kcal: 530, sodium: 1430, protein: 9, fat: 13, carb: 92 },

  // ── 컵라면 — 제품이 아니라 크기별 대표값 ──
  // 예전 이름 '큰컵 (왕뚜껑·신컵)'·'작은컵 (육개장·새우탕)'은 그 제품의 표기와 맞지 않아(왕뚜껑 나트륨 1,740~1,750mg,
  //   육개장 사발면 86g·375kcal·1,590mg — 코스트코 524049·513710) 제품명을 빼고 크기로만 부른다. 값은 그대로(2026-12-03)
  { id: 'cup-large',     name: '큰컵 (110g 안팎)', short: '큰컵', brand: '범용', baseWater: 460,
    type: 'cup',    category: '컵라면', cookTime: 4*60,
    desc: '뚜껑 안쪽 선까지 끓는 물',
    servingG: 110, kcal: 475, sodium: 1500, protein: 9, fat: 15, carb: 75 },
  { id: 'cup-small',     name: '작은컵 (65g 안팎)', short: '작은컵', brand: '범용', baseWater: 320,
    type: 'cup',    category: '컵라면', cookTime: 3*60,
    servingG: 65, kcal: 300, sodium: 1000, protein: 5, fat: 12, carb: 45 },
  // 컵누들: 제조사 오뚜기(SSG 상품 정보 '생산자 오뚜기 라면주식회사', 다나와 제조회사 오뚜기) — 예전 '농심'은 잘못.
  //   맛마다 중량·영양이 달라 값은 그대로(2026-12-03)
  { id: 'cup-noodle',    name: '컵누들 (저칼로리)', short: '컵누들', brand: '오뚜기', baseWater: 350,
    type: 'cup',    category: '컵라면', cookTime: 3*60,
    servingG: 38, kcal: 165, sodium: 900, protein: 4, fat: 1, carb: 36 },
]

/** 봉지에 여러 개 물양이 따로 적힌 제품 — 계산값과 맞는지 테스트·FAQ가 확인한다
 *  진라면 매운맛 2개 850ml: 더팩트 2025-01(news.tf.co.kr/read/economy/2173937.htm) */
export const BAG_MULTI_PACK: Record<string, Record<number, number>> = {
  jin: { 2: 850 },
}

/* ─── 다개수 보정 (단순 ×N X) ─── */
export interface MultiAdjust {
  count: number
  multiplier: number
  desc: string
}

export const MULTI_RAMEN_ADJUSTMENT: MultiAdjust[] = [
  { count: 1, multiplier: 1.00, desc: '1개 기준' },
  { count: 2, multiplier: 1.70, desc: '2개는 2배가 아니라 1.7배' },
  { count: 3, multiplier: 2.45, desc: '3개는 3배가 아니라 2.45배' },
  { count: 4, multiplier: 3.20, desc: '4개는 4배가 아니라 3.2배' },
  { count: 5, multiplier: 3.90, desc: '5개는 5배가 아니라 3.9배 — 큰 냄비 필요' },
]

export function getMultiAdjust(count: number): MultiAdjust {
  return MULTI_RAMEN_ADJUSTMENT.find(m => m.count === count)
    ?? { count, multiplier: count * 0.78 + 0.22, desc: `${count}개` }
}

/** 물을 따라내는 라면(짜장·볶음·비빔): 2개째부터 1개 물양의 이만큼씩 더한다(면 삶을 물이라 거의 선형) */
export const DRAIN_EXTRA_PER_PACK = 0.92

/* ─── 국물 농도 ─── */
export interface BrothStrength {
  id: string
  name: string
  delta: number     // 1개당 ±ml
  desc: string
}

export const BROTH_STRENGTH: BrothStrength[] = [
  { id: 'very-strong', name: '매우 진하게', delta: -100, desc: '국물이 아주 진함' },
  { id: 'strong',      name: '짜게',        delta:  -50, desc: '국물이 진함' },
  { id: 'normal',      name: '기본',        delta:    0, desc: '봉지 권장량' },
  { id: 'mild',        name: '싱겁게',      delta:  +50, desc: '국물이 연함' },
  { id: 'extra-broth', name: '국물 넉넉',   delta: +100, desc: '밥 말아 먹기 좋게' },
]

/* ─── 면 익힘 ─── */
export interface NoodleTexture {
  id: string
  name: string
  timeDelta: number  // 초
  desc: string
}

export const NOODLE_TEXTURE: NoodleTexture[] = [
  { id: 'very-firm', name: '매우 꼬들', timeDelta: -90, desc: '면 가운데가 살짝 단단함' },
  { id: 'firm',      name: '꼬들',      timeDelta: -30, desc: '쫄깃하고 탄력 있게' },
  { id: 'normal',    name: '기본',      timeDelta:   0, desc: '봉지 표기대로' },
  { id: 'soft',      name: '부드럽게',  timeDelta: +30, desc: '부드럽게 — 씹기 편함' },
  { id: 'very-soft', name: '매우 푹',   timeDelta: +90, desc: '푹 익혀 아주 부드럽게' },
]

/** 기본 익힘 — 봉지 표기 시간 그대로 */
export const DEFAULT_TEXTURE_ID = 'normal'

/* ─── 토핑 ───
   waterDelta(ml) 기준: 끓이는 동안 재료가 흡수·증발시키는 물을 보충/차감 — 국물라면에만 더한다
   (짜장·볶음·비빔은 물을 따라내고, 컵라면은 물선까지 붓는다).
     · 전분류(떡·면사리·만두)는 끓이며 물을 흡수 → 보충(+)
     · 두부·순두부는 자체 수분을 방출 → 차감(−)
     · 계란·치즈·김치·대파 등은 물 흡수가 거의 없음 → 0
   timeOffsetSec 기준: '면 투입 시점(0초)'을 기준으로 한 상대 투입 시각.
     · 음수(−) = 면보다 먼저 넣어 더 끓임(냉동 만두·떡·콩나물 등 익는 데 오래)
     · 0 = 면과 동시
   beforeEndSec 기준: '완성(불 끔) N초 전'에 넣는 토핑은 조리 시간에 맞춰 위치를 환산합니다.
     · 계란('마지막 1분 전')=60, 치즈·노른자·대파·김치('불 끈 직후/그릇')=0
     · beforeEndSec가 있으면 timeOffsetSec 대신 (조리시간 − beforeEndSec)로 타임라인에 배치.
   영양(kcal·protein·sodium·fat·carb)은 식품 일반 평균(USDA·식약처 참고)이며 제품·분량에 따라 차이가 큼. */
export interface Topping {
  id: string
  name: string
  waterDelta: number  // ml
  kcal: number
  protein?: number    // g
  sodium?: number     // mg
  fat?: number        // g
  carb?: number       // g
  timeAt: string      // 투입 타이밍
  timeOffsetSec: number  // 0 = 면과 동시, -60 = 1분 전 (면 투입 기준)
  /** '완성(불 끔) N초 전' 투입 토핑 — 조리 시간에 따라 위치 환산 (계란·치즈·대파 등) */
  beforeEndSec?: number
  note?: string
}

export const TOPPINGS: Topping[] = [
  { id: 'egg',         name: '계란',          waterDelta:   0, kcal:  70, protein: 6,  sodium:  65, fat: 5,   carb: 0,  timeAt: '마지막 1분 전',     timeOffsetSec: 0, beforeEndSec: 60 },
  { id: 'egg-yolk',    name: '계란 노른자만', waterDelta:   0, kcal:  55, protein: 3,  sodium:   8, fat: 4.5, carb: 0,  timeAt: '불 끈 직후 휘저음', timeOffsetSec: 0, beforeEndSec: 0 },
  { id: 'cheese',      name: '치즈 1장',      waterDelta:   0, kcal:  70, protein: 5,  sodium: 215, fat: 5.5, carb: 1,  timeAt: '불 끈 직후',        timeOffsetSec: 0, beforeEndSec: 0,
    note: '짠맛 강해짐 — 국물 농도 싱겁게 권장' },
  { id: 'rice-cake',   name: '떡 100g',       waterDelta:  80, kcal: 240, protein: 4,  sodium:   5, fat: 0.5, carb: 50, timeAt: '면 1분 전 추가',    timeOffsetSec: -60 },
  { id: 'dumpling',    name: '만두 2개',      waterDelta:  80, kcal: 200, protein: 8,  sodium: 300, fat: 8,   carb: 22, timeAt: '면 2분 전 추가',    timeOffsetSec: -120 },
  { id: 'beansprouts', name: '콩나물 한 줌',  waterDelta:  50, kcal:  15, protein: 2,  sodium:   5, fat: 0,   carb: 3,  timeAt: '면 1분 전',         timeOffsetSec: -60 },
  { id: 'green-onion', name: '대파',          waterDelta:   0, kcal:   5, protein: 0,  sodium:   2, fat: 0,   carb: 1,  timeAt: '마지막 또는 그릇',  timeOffsetSec: 0, beforeEndSec: 0 },
  { id: 'onion',       name: '양파 1/4',      waterDelta:  30, kcal:  15, protein: 0,  sodium:   2, fat: 0,   carb: 4,  timeAt: '면 2분 전',         timeOffsetSec: -120 },
  { id: 'tofu',        name: '순두부 1/2팩',  waterDelta: -50, kcal:  60, protein: 6,  sodium:  10, fat: 3.5, carb: 2,  timeAt: '면 1분 전',         timeOffsetSec: -60,
    note: '두부 자체 수분 → 물 약간 줄임' },
  { id: 'mushroom',    name: '버섯',          waterDelta:  30, kcal:  20, protein: 2,  sodium:   3, fat: 0,   carb: 3,  timeAt: '면과 동시',         timeOffsetSec: 0 },
  { id: 'ham',         name: '햄·소시지',     waterDelta:  30, kcal: 150, protein: 8,  sodium: 450, fat: 12,  carb: 2,  timeAt: '면과 동시',         timeOffsetSec: 0 },
  { id: 'spam',        name: '스팸 100g',     waterDelta:  30, kcal: 290, protein: 15, sodium: 1000,fat: 26,  carb: 2,  timeAt: '면과 동시',         timeOffsetSec: 0 },
  { id: 'fishcake',    name: '어묵',          waterDelta:  30, kcal:  80, protein: 7,  sodium: 400, fat: 4,   carb: 8,  timeAt: '면 1분 전',         timeOffsetSec: -60 },
  { id: 'noodle-extra',name: '추가 면사리',   waterDelta: 200, kcal: 350, protein: 8,  sodium:  30, fat: 15,  carb: 60, timeAt: '본 면과 동시',      timeOffsetSec: 0,
    note: '거의 1봉 추가 = 물 +200~300ml' },
  { id: 'kimchi',      name: '김치',          waterDelta:   0, kcal:  20, protein: 0,  sodium: 600, fat: 0,   carb: 4,  timeAt: '그릇 위',           timeOffsetSec: 0, beforeEndSec: 0,
    note: '국물 짜짐 — 싱겁게 권장' },
  { id: 'tuna',        name: '참치캔',        waterDelta:   0, kcal: 200, protein: 18, sodium: 300, fat: 8,   carb: 0,  timeAt: '면과 동시',         timeOffsetSec: 0,
    note: '기름 함께 — 국물 진해짐' },
]

/* ─── 냄비 권장 ─── */
export interface PotSize {
  count: number
  diameter: number   // cm
  liters: number
  desc: string
}

export const POT_SIZE_RECOMMENDATIONS: PotSize[] = [
  { count: 1, diameter: 18, liters: 1.5, desc: '18cm 라면냄비 (한국 표준)' },
  { count: 2, diameter: 20, liters: 2.0, desc: '20cm 양수냄비' },
  { count: 3, diameter: 22, liters: 2.5, desc: '22cm + 깊은 형태' },
  { count: 4, diameter: 24, liters: 3.0, desc: '24cm 대형 또는 냄비 2개 분리' },
  { count: 5, diameter: 26, liters: 3.5, desc: '26cm 대형 + 전기레인지 권장' },
]

export function getPotRec(count: number): PotSize {
  return POT_SIZE_RECOMMENDATIONS.find(p => p.count === count)
    ?? { count, diameter: 26 + (count - 5) * 2, liters: 3.5 + (count - 5) * 0.5, desc: '대형 냄비 또는 분리 권장' }
}

/** 냄비가 넘치기 쉬운 물 비율 — 끓어오르는 거품·면·토핑 부피 때문에 용량의 3분의 2를 넘으면 경고 */
export const POT_FILL_WARN = 2 / 3

/* ─── 메인 계산 ─── */
export interface RamenInput {
  ramenId: string
  count: number
  brothStrengthId: string
  textureId: string
  toppings: string[]
}

export interface TimelineTopping {
  topping: string
  addAt: string
  /** 면 넣는 때(0초) 기준 상대 시각(초) — stage가 'serve'면 조리 시간(완성 뒤) */
  offsetSec: number
  /** 'pot' = 끓이는 동안 냄비·컵에, 'serve' = 물을 따라내거나 헹군 뒤 그릇에서 */
  stage: 'pot' | 'serve'
  note?: string
}

export interface RamenResult {
  recommendedWater: number
  rangeMin: number
  rangeMax: number
  cookTimeSeconds: number
  potDiameter: number
  potLiters: number
  potDesc: string
  /** 권장 물양이 권장 냄비 용량에서 차지하는 비율(%) — 컵라면은 0 */
  potFillPct: number
  ramenInfo: RamenType
  multiplier: number
  /** 개수 배수만 적용한 물양(10ml 반올림) — 농도·토핑 보정 전 */
  waterByCount: number
  /** 토핑 물 보정이 실제로 더해졌는가(국물라면만) */
  toppingWaterApplied: boolean
  totalKcal: number
  totalSodium: number
  totalProtein: number
  totalFat: number
  totalCarb: number
  /** 선택한 라면 N개 합계(토핑 제외) — '라면만' 영양 표시용 */
  baseKcal: number
  baseSodium: number
  baseProtein: number
  baseFat: number
  baseCarb: number
  toppingTimeline: TimelineTopping[]
  warnings: string[]
  isStirOrCold: boolean
  /** 짜장·볶음: 따라내고 남길 물(ml, 개수 반영) */
  keepWaterMl?: number
  drainAdvice?: string  // 짜장·볶음·비빔 안내
}

const round10 = (v: number) => Math.round(v / 10) * 10

export function calcRamen(input: RamenInput): RamenResult | null {
  const ramen = RAMEN_TYPES.find(r => r.id === input.ramenId)
  if (!ramen) return null

  // 1. 기본 물양 + 다개수 보정 (타입별)
  //   · 국물 라면: 농축 보정(2개 = 1.7배 등) — 단순 ×N이면 국물이 싱거워짐
  //   · 물 빼기(짜장·볶음·비빔): 면을 삶을 물이라 거의 선형, 공유 증발만 약간 할인
  //   · 컵라면: 물선까지 → 컵 개수만큼 선형
  const adjust = getMultiAdjust(input.count)
  const waterMultiplier =
    ramen.type === 'broth' ? adjust.multiplier :
    ramen.type === 'cup'   ? input.count :
    1 + (input.count - 1) * DRAIN_EXTRA_PER_PACK
  const waterAfterCount = ramen.baseWater * waterMultiplier

  // 2. 국물 농도 보정 — 국물 라면만. 짜장·볶음·비빔은 따라내고, 컵라면은 물선까지 붓는 방식이라 무의미
  const broth = BROTH_STRENGTH.find(b => b.id === input.brothStrengthId) ?? BROTH_STRENGTH[2]
  const brothApplies = ramen.type === 'broth'
  const waterAfterBroth = waterAfterCount + (brothApplies ? broth.delta * input.count : 0)

  // 3. 토핑 보정 — 국물 라면만. 짜장·볶음·비빔은 물을 따라내므로 보충해도 버려지고,
  //    컵라면은 물선까지 붓는 방식이라 보정하면 컵 용량을 넘는 물양이 나온다
  const toppingDetails = input.toppings
    .map(id => TOPPINGS.find(t => t.id === id))
    .filter((t): t is Topping => t !== undefined)
  const toppingWaterDelta = brothApplies ? toppingDetails.reduce((s, t) => s + t.waterDelta, 0) : 0

  const isCup = ramen.type === 'cup'
  const isCold = ramen.type === 'cold'
  const isDrain = ramen.type === 'jjajang' || ramen.type === 'stir'
  const finalWater = Math.max(100, waterAfterBroth + toppingWaterDelta)
  const recommendedWater = round10(finalWater)
  const rangeMin = round10(finalWater * 0.95)
  const rangeMax = round10(finalWater * 1.05)

  // 4. 조리 시간
  const texture = NOODLE_TEXTURE.find(t => t.id === input.textureId) ?? NOODLE_TEXTURE[2]
  const cookTimeSeconds = Math.max(60, ramen.cookTime + texture.timeDelta)

  // 5. 냄비
  const pot = getPotRec(input.count)
  const fill = isCup ? 0 : recommendedWater / (pot.liters * 1000)

  // 6. 영양 — 제품별 표기값(RamenType) × 개수 + 토핑
  const baseKcal = ramen.kcal * input.count
  const baseSodium = ramen.sodium * input.count
  const baseProtein = ramen.protein * input.count
  const baseFat = ramen.fat * input.count
  const baseCarb = ramen.carb * input.count
  const totalKcal = baseKcal + toppingDetails.reduce((s, t) => s + t.kcal, 0)
  const totalSodium = baseSodium + toppingDetails.reduce((s, t) => s + (t.sodium ?? 0), 0)
  const totalProtein = baseProtein + toppingDetails.reduce((s, t) => s + (t.protein ?? 0), 0)
  const totalFat = baseFat + toppingDetails.reduce((s, t) => s + (t.fat ?? 0), 0)
  const totalCarb = baseCarb + toppingDetails.reduce((s, t) => s + (t.carb ?? 0), 0)

  // 7. 토핑 타임라인 — beforeEndSec(완성 N초 전) 토핑은 조리 시간에 맞춰 위치 환산
  //    · 컵라면: 냄비에 끓이지 않으므로 '면보다 먼저 넣어 끓이는' 토핑은 미리 익혀 물 부은 뒤 얹는 것으로 안내
  //    · 비빔(찬물 헹굼): 뜨거울 때 넣는 단계가 없으므로 모두 헹군 면 위에(익혀야 하는 재료는 따로)
  //    · '불 끈 직후·그릇' 토핑(beforeEndSec 0 — 치즈·노른자·대파·김치)은 완성 뒤 '마무리' 단계
  //      (짜장·볶음은 물을 따라내고 비빈 뒤, 컵라면은 뚜껑 연 뒤)
  //    · 토핑 메모(국물 농도·물 보정 이야기)는 국물라면에만
  const toppingTimeline: TimelineTopping[] = toppingDetails
    .map((t): TimelineTopping => {
      const note = brothApplies ? t.note : undefined
      if (isCold) {
        return { topping: t.name, stage: 'serve', offsetSec: cookTimeSeconds, addAt: '헹군 면 위에 — 익혀야 하는 재료는 따로 익혀서', note }
      }
      if (t.beforeEndSec === 0) {
        const addAt = isDrain ? '물을 따라내고 비빈 뒤' : isCup ? '뚜껑 연 뒤' : t.timeAt
        return { topping: t.name, stage: 'serve', offsetSec: cookTimeSeconds, addAt, note }
      }
      const off = t.beforeEndSec !== undefined ? Math.max(0, cookTimeSeconds - t.beforeEndSec) : t.timeOffsetSec
      return {
        topping: t.name, stage: 'pot',
        offsetSec: isCup ? Math.max(0, off) : off,
        addAt: isCup && t.timeOffsetSec < 0 ? '미리 익혀 두었다가 물 부은 뒤 얹기' : t.timeAt,
        note,
      }
    })
    .sort((a, b) => (a.stage === b.stage ? a.offsetSec - b.offsetSec : a.stage === 'pot' ? -1 : 1))

  // 8. 경고
  const warnings: string[] = []
  const potFillPct = Math.round(fill * 100)
  if (fill > POT_FILL_WARN) {
    warnings.push(`물 ${recommendedWater.toLocaleString('ko-KR')}ml는 ${pot.diameter}cm(${pot.liters}L) 냄비의 ${potFillPct}%예요 — 끓어오르면 넘치기 쉬우니 한 치수 큰 냄비를 쓰거나 둘로 나눠 끓이세요.`)
  } else if (!isCup && input.count >= 4) {
    warnings.push(`${input.count}개는 ${pot.diameter}cm(${pot.liters}L) 이상 냄비가 필요해요. 냄비 두 개로 나눠 끓이면 면이 고르게 익어요.`)
  }
  if (totalSodium > 4500) {
    warnings.push(`나트륨 ${(totalSodium / 1000).toFixed(1)}g — WHO 하루 권고량(${(WHO_DAILY_SODIUM / 1000).toFixed(0)}g 미만)의 ${Math.round(totalSodium / WHO_DAILY_SODIUM * 100)}%예요.`)
  }
  if (totalKcal > 1500) {
    warnings.push(`열량 ${totalKcal.toLocaleString('ko-KR')}kcal — 1일 기준치 ${KR_DAILY_VALUE.kcal.toLocaleString('ko-KR')}kcal를 세 끼로 나눈 한 끼(약 ${MEAL_KCAL}kcal)의 ${Math.round(totalKcal / MEAL_KCAL * 100)}%예요.`)
  }
  // 농도 보정이 실제로 적용되는 국물 라면에서 '짜게'·'매우 진하게'일 때만
  if (toppingDetails.some(t => t.id === 'cheese' || t.id === 'kimchi') && brothApplies && broth.delta < 0) {
    warnings.push(`치즈·김치에 국물 농도 '${broth.name}'까지 더하면 나트륨이 많이 늘어요. 농도를 '기본'이나 '싱겁게'로 두세요.`)
  }

  // 9. 짜장·볶음·비빔 안내
  let drainAdvice: string | undefined
  let keepWaterMl: number | undefined
  if (isDrain) {
    keepWaterMl = (ramen.waterDrainMl ?? 120) * input.count   // 개수만큼 남기는 물도 늘어남
    const keepSpoons = Math.round(keepWaterMl / 15)
    drainAdvice = ramen.type === 'jjajang'
      ? `끓인 뒤 물을 약 ${keepWaterMl}ml(${keepSpoons}큰술)만 남기고 따라낸 다음 분말스프 + 올리브유를 넣고 비비세요.`
      : `끓인 뒤 물을 약 ${keepWaterMl}ml(${keepSpoons}큰술)만 남기고 따라낸 다음 액상소스 + 후레이크 + 김을 넣고 비비세요.`
  } else if (isCold) {
    drainAdvice = '면만 익힌 뒤 물을 모두 따라내고 찬물에 헹궈 비빔장과 비비세요.'
  }

  return {
    recommendedWater, rangeMin, rangeMax,
    cookTimeSeconds,
    potDiameter: pot.diameter, potLiters: pot.liters, potDesc: pot.desc, potFillPct,
    ramenInfo: ramen,
    multiplier: waterMultiplier,
    waterByCount: round10(waterAfterCount),
    toppingWaterApplied: brothApplies && toppingDetails.length > 0,
    totalKcal, totalSodium, totalProtein, totalFat, totalCarb,
    baseKcal, baseSodium, baseProtein, baseFat, baseCarb,
    toppingTimeline,
    warnings,
    isStirOrCold: ramen.type !== 'broth' && ramen.type !== 'cup',
    keepWaterMl,
    drainAdvice,
  }
}

/* ─── 조리 단계 타임라인 (화면·테스트가 같이 쓴다) ─── */
export interface TimelineStep {
  /** '준비' · '-2:00' · '0:00' · '+4:30' · '마무리' */
  at: string
  label: string
  note: string
  kind: 'prep' | 'topping' | 'start' | 'done' | 'serve'
}

const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

/** 0:00(면 넣기·물 붓기) 단계 — 물을 따라내는 라면은 스프·소스를 여기서 넣지 않는다 */
const START_STEP: Record<RamenType['type'], { label: string; note: string }> = {
  broth:   { label: '면·스프 넣기',      note: '물이 끓으면 함께 — 나중에 넣는 스프가 있으면 봉지 순서대로' },
  jjajang: { label: '면 넣기',           note: '분말스프·올리브유는 물을 따라낸 뒤에' },
  stir:    { label: '면 넣기',           note: '액상소스·후레이크는 물을 따라낸 뒤에' },
  cold:    { label: '면 넣기',           note: '비빔장은 찬물에 헹군 뒤에' },
  cup:     { label: '물 붓고 뚜껑 덮기', note: '물선까지 부은 뒤 바로' },
}

export function buildTimeline(r: RamenResult): TimelineStep[] {
  const type = r.ramenInfo.type
  const water = `${r.recommendedWater.toLocaleString('ko-KR')}ml`
  const toppingNote = (t: TimelineTopping) => (t.note ? `${t.addAt} · ${t.note}` : t.addAt)
  const steps: TimelineStep[] = [{
    at: '준비', kind: 'prep', label: '물 끓이기',
    note: type === 'cup' ? `끓는 물 약 ${water} (컵 물선까지)` : `${r.potDiameter}cm 냄비에 물 ${water}`,
  }]
  const inPot = r.toppingTimeline.filter(t => t.stage === 'pot')
  for (const t of inPot.filter(t => t.offsetSec < 0)) {
    steps.push({ at: `-${mmss(-t.offsetSec)}`, kind: 'topping', label: `${t.topping} 넣기`, note: toppingNote(t) })
  }
  steps.push({ at: '0:00', kind: 'start', ...START_STEP[type] })
  for (const t of inPot.filter(t => t.offsetSec >= 0 && t.offsetSec <= r.cookTimeSeconds)) {
    steps.push({ at: t.offsetSec === 0 ? '0:00' : `+${mmss(t.offsetSec)}`, kind: 'topping', label: `${t.topping} 넣기`, note: toppingNote(t) })
  }
  const keep = r.keepWaterMl ?? 0
  const serve = r.toppingTimeline.filter(t => t.stage === 'serve')
  const doneNote =
    type === 'cup' ? (serve.length ? '뚜껑 열고 잘 젓기' : '뚜껑 열고 잘 저어 먹기') :
    type === 'cold' ? '물을 모두 따라내고 찬물에 헹군 뒤 비빔장과 비비기' :
    type === 'broth' ? (serve.length ? '불을 끄고 아래 토핑으로 마무리' : '불을 끄고 그릇에 담기') :
    `물을 약 ${keep}ml(${Math.round(keep / 15)}큰술)만 남기고 따라낸 뒤 비비기`
  steps.push({ at: `+${mmss(r.cookTimeSeconds)}`, kind: 'done', label: '완성', note: doneNote })
  for (const t of serve) {
    steps.push({ at: '마무리', kind: 'serve', label: `${t.topping} 얹기`, note: toppingNote(t) })
  }
  return steps
}

/* ─── 포맷 ─── */
export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  if (s === 0) return `${m}분`
  return `${m}분 ${s}초`
}

export function formatWater(ml: number): string {
  return `${ml.toLocaleString('ko-KR')} ml`
}

/* ─── 결과 공유(2026-12, lib/shareSpec) ───
   링크 ?r=shin&n=2&b=mild&t=firm&p=egg.green-onion — 라면·개수만 필수, 국물·익힘·토핑은 기본값이면 뺀다.
   국물 농도는 국물라면에서만 결과를 바꾸므로 다른 라면이면 담지 않는다. 토핑은 '.'로 잇는다(id에 '.'이 없다). */
export interface RamenShareInput {
  ramenId: string
  count: number
  brothId: string
  textureId: string
  toppings: string[]
}

/** 화면의 개수 칩(1~5개) */
export const RAMEN_SHARE_COUNT_MAX = 5

/** 링크 쿼리 → 입력값. 라면이 목록에 없으면 null, 나머지 값이 틀리면 기본값으로 */
export function ramenShareInput(p: URLSearchParams): RamenShareInput | null {
  const r = p.get('r')
  if (!r || !RAMEN_TYPES.some(x => x.id === r)) return null
  const n = intParam(p, 'n', 1, RAMEN_SHARE_COUNT_MAX) ?? 1
  const b = p.get('b')
  const t = p.get('t')
  const toppings = (p.get('p') ?? '').split('.').filter(id => TOPPINGS.some(x => x.id === id))
  return {
    ramenId: r,
    count: n,
    brothId: b && BROTH_STRENGTH.some(x => x.id === b) ? b : 'normal',
    textureId: t && NOODLE_TEXTURE.some(x => x.id === t) ? t : DEFAULT_TEXTURE_ID,
    toppings: [...new Set(toppings)],
  }
}

/** 공유 카드·링크·문장 — 화면의 결과(calcRamen)와 같은 값 */
export function ramenShare(i: RamenShareInput): ShareSpec | null {
  const r = calcRamen({ ramenId: i.ramenId, count: i.count, brothStrengthId: i.brothId, textureId: i.textureId, toppings: i.toppings })
  if (!r) return null
  const ramen = r.ramenInfo
  const isCup = ramen.type === 'cup'
  const broth = ramen.type === 'broth' && i.brothId !== 'normal' ? BROTH_STRENGTH.find(b => b.id === i.brothId) : undefined
  const texture = i.textureId !== DEFAULT_TEXTURE_ID ? NOODLE_TEXTURE.find(t => t.id === i.textureId) : undefined
  const water = `${r.recommendedWater.toLocaleString('ko-KR')}ml`
  const when = isCup ? '물 붓고' : '면 넣고'
  const context = [
    `${ramen.name} ${i.count}개`,
    broth && `국물 ${broth.name}`,
    texture && `면 ${texture.name}`,
    i.toppings.length > 0 && `토핑 ${i.toppings.length}가지`,
  ].filter(Boolean).join(' · ')
  return {
    card: {
      tool: '라면 물양 계산기',
      context,
      label: isCup ? `컵 안쪽 물선까지${i.count > 1 ? ` · ${i.count}개 합계` : ''}` : '권장 물양',
      value: water,
      lines: [
        { label: `${when} 조리`, value: formatTime(r.cookTimeSeconds) },
        isCup
          ? { label: '물양 범위', value: `${r.rangeMin.toLocaleString('ko-KR')}~${r.rangeMax.toLocaleString('ko-KR')}ml` }
          : { label: '냄비', value: `${r.potDiameter}cm (${r.potLiters}L)` },
        { label: i.toppings.length > 0 ? '열량 (토핑 포함)' : '열량', value: `${r.totalKcal.toLocaleString('ko-KR')}kcal` },
      ],
      basis: '제조사 봉지 표기 기준 · 개수·농도·토핑 보정은 추정',
    },
    params: {
      r: i.ramenId,
      n: i.count,
      b: broth ? i.brothId : undefined,
      t: texture ? i.textureId : undefined,
      p: i.toppings.length > 0 ? i.toppings.join('.') : undefined,
    },
    text: `${ramen.name} ${i.count}개는 물 ${water}, ${when} ${formatTime(r.cookTimeSeconds)}`,
  }
}

/* ─── 한 줄 답(2026-12, lib/quickAnswer) — 해설 맨 위 상자와 홈 '요즘 많이 찾는 계산기' 한 줄이 같이 쓴다. 숫자는 계산기와 같은 함수로 ─── */
export function ramenQuickAnswer(): QuickAnswerSpec {
  const base = { ramenId: 'shin', brothStrengthId: 'normal', textureId: DEFAULT_TEXTURE_ID, toppings: [] as string[] }
  const one = calcRamen({ ...base, count: 1 })
  const two = calcRamen({ ...base, count: 2 })
  if (!one || !two) throw new Error('ramenQuickAnswer: 신라면이 목록에 없음')
  const ml = (v: number) => `${v.toLocaleString('ko-KR')}ml`
  const name = one.ramenInfo.short ?? one.ramenInfo.name
  const w2 = `2개는 ${ml(two.recommendedWater)}`
  return {
    q: '라면 물은 몇 ml 넣어야 할까?',
    a: `${name} 1개는 물 ${ml(one.recommendedWater)}, ${w2}예요 — 2배(${ml(one.recommendedWater * 2)})를 넣으면 국물이 싱거워져요. 면을 넣고 ${formatTime(one.cookTimeSeconds)} 끓입니다.`,
    em: w2,
    short: `${name} 1개 ${ml(one.recommendedWater)} · ${w2} (2배\u00a0아님)`, // 좁은 카드에서 '(2배 아님)'이 갈라지지 않게
    note: '1개 물양·시간은 제조사 봉지 표기 · 여러 개 배수는 이 계산기의 추정',
  }
}
