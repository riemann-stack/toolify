/* 강아지 위험 음식 계산기(2026-12-09) — 독성 기준값(Merck Veterinary Manual)과 섭취량·위험 단계(순수 함수)
   화면(DogToxicFoodClient)·페이지 해설(page.tsx)·검산(tests/dog-toxic-food.test.mts)이 모두 이 파일을 쓴다.
   한국 법령 수치가 아니라 수의 참고서 값이라 lib/kr*.ts가 아니라 도구 폴더에 둔다.

   출처 — Merck Veterinary Manual(merckvetmanual.com), 2026-12-09 원문 확인. 결과 문구에 '안전'이라는 말은 쓰지 않는다.
   ① Chocolate Toxicosis in Animals — 전문가판, Full Review Sept 2024, Last updated Feb 2026
      https://www.merckvetmanual.com/toxicology/food-hazards/chocolate-toxicosis-in-animals
      · 메틸잔틴(테오브로민 + 카페인) mg/g: 코코아 가루 28.5 · 무가당(베이킹) 15.5 · 코코아 콩 껍질 9(일부 제품은 제거) ·
        세미스위트·스위트 다크 5.3~5.6 · 밀크 2.3 · 화이트 0.04(무시할 만한 양)
      · 라벨의 카카오 %는 무가당 초콜릿 비율 — 65% 바는 15.5 mg × 0.65 ≈ 10.1 mg/g
      · 개 경구 LD50(카페인·테오브로민 모두) 100~200 mg/kg, 그보다 훨씬 적은 양에서도 심한 증상·죽음이 있을 수 있고 개체 차가 큼
      · 대체로 20 mg/kg 가벼운 증상(구토·설사·多飮) · 40~50 mg/kg 심장 독성 · 60 mg/kg 이상 발작 · 밀크 초콜릿 약 62 g/kg(1 oz/lb)은 치명적일 수 있음
      · 반감기(개) 테오브로민 17.5시간, 카페인 4.5시간 · 증상은 보통 6~12시간 안에 시작, 심하면 72시간까지
      · 증상이 없으면 최근(예: 2시간 안) 섭취는 구토 유도를 고려(동물병원 약물) · 일찍 위장관을 비우면 증상이 덜함
      · 초콜릿 제품의 많은 지방은 예민한 개에서 췌장염을 일으킬 수 있음
   ② Xylitol Toxicosis in Dogs — 전문가판, Full Review Sept 2024, Last updated Jun 2025
      https://www.merckvetmanual.com/toxicology/food-hazards/xylitol-toxicosis-in-dogs
      · 약 100 mg/kg 초과 → 저혈당 · 500 mg/kg 초과 → 일부에서 심한 간 기능 부전·간부전
      · 저혈당 증상은 30분 안에, 흡수가 느린 것(일부 껌)은 12~18시간까지 늦게 · 간 손상 증상은 24~48시간 이후(간 효소는 4~12시간 안에 오름)
      · 100 mg/kg 초과 → 입원·혈당 측정, 500 mg/kg 초과 → 간 효소도 측정 · 구토 유도는 수의사 감독 아래에서만
      · 간 손상 증상이 있던 개의 62.5%가 적극 치료에도 죽거나 안락사(한 연구) · 고양이는 저혈당·간 손상 위험 없음
   ③ Grape, Raisin, and Tamarind Toxicosis in Dogs — 전문가판, Full Review Sept 2024
      https://www.merckvetmanual.com/toxicology/food-hazards/grape-raisin-and-tamarind-vitis-spp-tamarindus-spp-toxicosis-in-dogs
      · 대체로 몸무게 4.5 kg(10 lb)당 포도·건포도 1알 넘게 먹으면 신장에 위험할 만큼의 주석산이 들어 있을 수 있음(함량은 열매마다 다름)
      · 6~12시간 안에 구토·설사 · 24~72시간 안에 핍뇨·무뇨 신부전, 무뇨가 되면 대부분 죽거나 안락사
      · 증상이 없으면 빠른 위장관 비우기가 권장 처치 · 많이 먹었거나 12시간 안에 설사가 생기면 최소 48시간 수액
   ④ Garlic and Onion (Allium spp) Toxicosis in Animals — 전문가판, Full Review Sept 2024
      https://www.merckvetmanual.com/toxicology/food-hazards/garlic-and-onion-allium-spp-toxicosis-in-animals
      · 파속: 마늘·양파·차이브·리크 · 마늘은 양파보다 3~5배 독함 · 개는 생양파 15~30 g/kg에서 증상
      · 생·익힌·말린·과립 모두 중독, 개·고양이는 말린 조각·가루·양파 수프 가루 같은 농축된 형태가 가장 흔함
      · 하인츠 소체·메트헤모글로빈은 24시간 안에 시작해 약 72시간에 최고 · 용혈은 보통 3~5일 뒤 · 고양이는 익힌 양파 1티스푼 미만·생양파 5 g/kg
   ⑤ Macadamia Nut Toxicosis in Dogs — 전문가판, Full Review Sept 2024
      https://www.merckvetmanual.com/toxicology/food-hazards/macadamia-nut-toxicosis-in-dogs
      · 2.4 g/kg에서 증상 · 실험 20 g/kg: 12시간 안에 증상, 48시간 안에 치료 없이 정상 · 증상은 12~48시간 안에 가라앉음
      · 최근 1~2 g/kg 넘게 먹었고 증상이 없으면 구토 유도(동물병원 약물) · 개에서만 증상이 보고됨
   ⑥ Food Hazards — 반려인판, Full Review Oct 2020, Last updated May 2026
      https://www.merckvetmanual.com/special-pet-topics/poisoning/food-hazards
      · 자일리톨: 저혈당이 빨리 올 수 있어 집에서 구토를 유도하는 것은 권하지 않음
   ⑦ Toxicoses in Animals From Human Dietary and Herbal Supplements — 전문가판, Full Review Jun 2024, Last updated Jul 2026
      https://www.merckvetmanual.com/toxicology/toxicoses-from-human-vitamins-minerals-and-dietary-supplements/toxicoses-in-animals-from-human-dietary-and-herbal-supplements
      · 과라나(카페인): 증상은 30분~8시간 안에 시작해 24~72시간 이어짐(마황과 함께면 더 위험)
   카페인만의 mg/kg 기준은 Merck에 따로 없어 ①의 메틸잔틴(테오브로민·카페인) 기준을 그대로 쓴다. */

export const MERCK_URL = {
  chocolate: 'https://www.merckvetmanual.com/toxicology/food-hazards/chocolate-toxicosis-in-animals',
  xylitol: 'https://www.merckvetmanual.com/toxicology/food-hazards/xylitol-toxicosis-in-dogs',
  grape: 'https://www.merckvetmanual.com/toxicology/food-hazards/grape-raisin-and-tamarind-vitis-spp-tamarindus-spp-toxicosis-in-dogs',
  allium: 'https://www.merckvetmanual.com/toxicology/food-hazards/garlic-and-onion-allium-spp-toxicosis-in-animals',
  macadamia: 'https://www.merckvetmanual.com/toxicology/food-hazards/macadamia-nut-toxicosis-in-dogs',
  owner: 'https://www.merckvetmanual.com/special-pet-topics/poisoning/food-hazards',
  supplements: 'https://www.merckvetmanual.com/toxicology/toxicoses-from-human-vitamins-minerals-and-dietary-supplements/toxicoses-in-animals-from-human-dietary-and-herbal-supplements',
} as const

// ── 기준값(출처 번호는 위 주석) ────────────────────────────────────────────
/** ① 메틸잔틴(테오브로민 + 카페인) 개 기준, mg/kg */
export const METHYL = { mild: 20, cardio: 40, cardioHigh: 50, seizure: 60, ld50Low: 100, ld50High: 200 } as const
/** ① 라벨 카카오 % → 무가당 초콜릿 15.5 mg/g × 비율 */
export const CACAO_BASE = 15.5
/** ① 밀크 초콜릿 약 62 g/kg(1 oz/lb)은 치명적일 수 있음 */
export const MILK_LETHAL_G_PER_KG = 62
/** ① 반감기(개), 시간 */
export const HALF_LIFE_H = { theobromine: 17.5, caffeine: 4.5 } as const
/** ① 구토 유도를 고려하는 '최근' 예시, 시간 */
export const CHOCO_EMESIS_H = 2
/** ② 자일리톨 mg/kg */
export const XYLITOL = { hypo: 100, liver: 500 } as const
/** ③ 몸무게 이만큼(kg)당 1알 넘게 */
export const GRAPE_KG_PER_FRUIT = 4.5
/** ④ 생양파 g/kg(개에서 증상) · 마늘은 양파의 3~5배 */
export const ONION = { signs: 15, signsHigh: 30 } as const
export const GARLIC_FACTOR = { low: 3, high: 5 } as const
/** ⑤ 마카다미아 g/kg — 1~2 초과면 구토 처치, 2.4에서 증상 */
export const MACADAMIA = { emesis: 1, emesisHigh: 2, signs: 2.4, experimental: 20 } as const

// ── 음식·종류 ───────────────────────────────────────────────────────────
export type FoodId = 'chocolate' | 'xylitol' | 'grape' | 'allium' | 'macadamia' | 'caffeine'
export const FOODS: { id: FoodId; label: string }[] = [
  { id: 'chocolate', label: '초콜릿' },
  { id: 'xylitol', label: '자일리톨' },
  { id: 'grape', label: '포도' },
  { id: 'allium', label: '양파·마늘' },
  { id: 'macadamia', label: '마카다미아' },
  { id: 'caffeine', label: '카페인' },
]

export type ChocoId = 'milk' | 'dark' | 'baking' | 'cocoa' | 'white' | 'hulls'
export interface ChocoType {
  id: ChocoId
  /** 칩 이름 */
  short: string
  /** 표·결과 이름 */
  name: string
  /** Merck 표의 영문 이름 */
  en: string
  /** 메틸잔틴 mg/g — 범위면 큰 값 */
  mgPerG: number
  /** 범위의 작은 값(다크 5.3) */
  mgPerGLow?: number
  /** 계산기에서 고를 수 있는지(코코아 껍질은 표에만) */
  pick: boolean
  note?: string
}
export const CHOCOLATE: ChocoType[] = [
  { id: 'milk', short: '밀크', name: '밀크 초콜릿', en: 'Milk chocolate', mgPerG: 2.3, pick: true },
  { id: 'dark', short: '다크', name: '다크 초콜릿', en: 'Semisweet and sweet dark chocolate', mgPerG: 5.6, mgPerGLow: 5.3, pick: true },
  { id: 'baking', short: '무가당·베이킹', name: '무가당(베이킹용) 초콜릿', en: "Unsweetened (baker's) chocolate", mgPerG: 15.5, pick: true },
  { id: 'cocoa', short: '코코아 가루', name: '코코아 가루', en: 'Cocoa powder', mgPerG: 28.5, pick: true, note: '설탕·분유를 섞은 코코아 믹스는 이 값이 아님' },
  { id: 'white', short: '화이트', name: '화이트 초콜릿', en: 'White chocolate', mgPerG: 0.04, pick: true, note: '메틸잔틴은 무시할 만큼 적음' },
  { id: 'hulls', short: '코코아 껍질', name: '코코아 콩 껍질(원예용 멀치)', en: 'Cocoa bean hulls', mgPerG: 9, pick: false, note: '일부 제품은 메틸잔틴을 뺀 것' },
]
export const chocoOf = (id: ChocoId): ChocoType => CHOCOLATE.find(c => c.id === id) ?? CHOCOLATE[0]
/** 카카오 %를 넣을 수 있는 종류(포장에 %가 적혀 있는 판 초콜릿) */
export const CHOCO_PCT_TYPES: ChocoId[] = ['milk', 'dark']

export type XyliMode = 'g' | 'pct'
export type GrapeId = 'grape' | 'raisin'
export type AlliumId = 'onion' | 'garlic' | 'concentrated' | 'other'
export const ALLIUM_LABEL: Record<AlliumId, string> = { onion: '양파', garlic: '마늘', concentrated: '가루·말린 것', other: '파·부추' }
export const GRAPE_LABEL: Record<GrapeId, string> = { grape: '포도', raisin: '건포도' }

// ── 위험 단계 ───────────────────────────────────────────────────────────
/** er = 바로 동물병원(24시 동물병원에 전화) · watch = 증상 관찰 + 수의사 상담 */
export type Action = 'er' | 'watch'
export interface Step {
  /** 이 값 이상(strict면 초과)이면 이 단계 */
  at: number
  strict?: boolean
  key: string
  /** 기준표 줄 이름 */
  short: string
  /** 결과 문장 */
  label: string
  action: Action
  /** 기준표에 보이는 기준 글자('20 mg/kg') — 첫 줄(0)은 표에 없음 */
  basis?: string
}

const METHYL_STEPS: Step[] = [
  { at: 0, key: 'below', short: '기준 아래', label: `가벼운 증상이 보고된 양(${METHYL.mild} mg/kg)보다 적어요`, action: 'watch' },
  { at: METHYL.mild, key: 'mild', short: '가벼운 증상', label: '구토·설사·갈증 같은 가벼운 증상이 생길 수 있는 양', action: 'er', basis: `${METHYL.mild} mg/kg` },
  { at: METHYL.cardio, key: 'cardio', short: '심장 독성', label: '심장에 독성(빠르거나 불규칙한 박동)이 생길 수 있는 양', action: 'er', basis: `${METHYL.cardio}~${METHYL.cardioHigh} mg/kg` },
  { at: METHYL.seizure, key: 'seizure', short: '발작', label: '발작이 생길 수 있는 양', action: 'er', basis: `${METHYL.seizure} mg/kg 이상` },
  { at: METHYL.ld50Low, key: 'ld50', short: '반수 치사량', label: `반수 치사량으로 보고된 범위(${METHYL.ld50Low}~${METHYL.ld50High} mg/kg)에 든 양`, action: 'er', basis: `${METHYL.ld50Low}~${METHYL.ld50High} mg/kg` },
]
const XYLITOL_STEPS: Step[] = [
  { at: 0, key: 'below', short: '기준 아래', label: `저혈당이 보고된 양(약 ${XYLITOL.hypo} mg/kg)보다 적어요`, action: 'watch' },
  { at: XYLITOL.hypo, key: 'hypo', short: '저혈당', label: '저혈당이 올 수 있는 양 — 입원해 혈당을 재는 기준', action: 'er', basis: `약 ${XYLITOL.hypo} mg/kg 초과` },
  { at: XYLITOL.liver, key: 'liver', short: '간 손상', label: '간 손상·간부전까지 올 수 있는 양', action: 'er', basis: `${XYLITOL.liver} mg/kg 초과` },
]
const GRAPE_STEPS: Step[] = [
  { at: 0, key: 'below', short: '기준 이하', label: '기준(4.5 kg당 1알) 이하지만 포도 독성은 개마다 달라 위험할 수 있어요', action: 'er' },
  { at: 1, strict: true, key: 'over', short: '신장 위험', label: `신장 손상 위험 기준(몸무게 ${GRAPE_KG_PER_FRUIT} kg당 1알)을 넘었어요`, action: 'er', basis: `${GRAPE_KG_PER_FRUIT} kg당 1알 초과` },
]
const ONION_STEPS: Step[] = [
  { at: 0, key: 'below', short: '기준 아래', label: `증상이 보고된 양(생양파 ${ONION.signs} g/kg)보다 적어요`, action: 'watch' },
  { at: ONION.signs, key: 'signs', short: '증상 보고', label: `개에서 증상이 보고된 양(생양파 ${ONION.signs}~${ONION.signsHigh} g/kg)이에요`, action: 'er', basis: `${ONION.signs} g/kg` },
  { at: ONION.signsHigh, key: 'over', short: '보고 범위 넘음', label: `증상이 보고된 범위(${ONION.signs}~${ONION.signsHigh} g/kg)를 넘는 양이에요`, action: 'er', basis: `${ONION.signsHigh} g/kg` },
]
const MACADAMIA_STEPS: Step[] = [
  { at: 0, key: 'below', short: '기준 아래', label: `병원에서 구토 처치를 하는 양(${MACADAMIA.emesis}~${MACADAMIA.emesisHigh} g/kg)보다 적어요`, action: 'watch' },
  { at: MACADAMIA.emesis, key: 'emesis', short: '구토 처치', label: '먹은 지 얼마 안 됐으면 병원에서 구토 처치를 하는 양', action: 'er', basis: `${MACADAMIA.emesis}~${MACADAMIA.emesisHigh} g/kg 초과` },
  { at: MACADAMIA.signs, key: 'signs', short: '증상 보고', label: '힘 빠짐·구토·떨림·열 같은 증상이 보고된 양', action: 'er', basis: `${MACADAMIA.signs} g/kg` },
]

export const STEPS: Record<FoodId, Step[]> = {
  chocolate: METHYL_STEPS, caffeine: METHYL_STEPS, xylitol: XYLITOL_STEPS, grape: GRAPE_STEPS, allium: ONION_STEPS, macadamia: MACADAMIA_STEPS,
}

/** 값이 든 단계(마지막으로 넘은 단계) */
export function stepFor(food: FoodId, v: number): Step {
  const steps = STEPS[food]
  let s = steps[0]
  for (const st of steps) if (st.strict ? v > st.at : v >= st.at) s = st
  return s
}

export const ACTION_TEXT: Record<Action, { head: string; body: string }> = {
  er: {
    head: '바로 동물병원 — 24시 동물병원에 지금 전화',
    body: '다니는 동물병원이나 24시 동물병원에 전화해 먹은 것·양·먹은 시각·몸무게를 알려 주세요. 남은 포장(원재료명·무게)도 챙기세요.',
  },
  watch: {
    head: '증상 관찰 + 수의사 상담',
    body: '계산은 기준보다 적지만 괜찮다는 뜻은 아니에요. 개마다 반응이 다르니 수의사와 상담하고, 아래 증상이 보이면 바로 동물병원으로 가세요.',
  },
}
/** 결과 맨 위 — 계산보다 먼저 */
export const EMERGENCY_TEXT = '이미 떨림·발작·쓰러짐·숨 가쁨이 있으면 계산하지 말고 바로 24시 동물병원으로 가세요.'

// ── 음식별 증상·시간·주의(출처 ①~⑦) ──────────────────────────────────────
export interface FoodInfo {
  symptoms: string
  onset: string
  /** 해설 표 — 첫 증상 · 늦게 오는 위험 */
  first: string
  late: string
  notes: string[]
  /** 집에서 구토 — 출처가 말할 때만 */
  homeVomit?: string
}
export const FOOD_INFO: Record<FoodId, FoodInfo> = {
  chocolate: {
    symptoms: '물을 많이 마심·구토·설사·배가 부풀어 오름·안절부절 → 과흥분·오줌이 잦음·비틀거림·몸이 뻣뻣함·떨림·발작, 빠르거나 불규칙한 심장 박동·빠른 호흡·체온 상승',
    onset: '보통 먹고 6~12시간 안에 시작하고, 심하면 72시간까지 이어져요.',
    first: '6~12시간',
    late: '심하면 72시간까지',
    notes: [
      `일찍 위장관을 비우면 증상이 덜해요 — 증상이 없을 때 먹은 지 ${CHOCO_EMESIS_H}시간 안이면 동물병원에서 구토 처치를 고려합니다.`,
      `테오브로민은 개 몸에서 반으로 줄어드는 데 ${HALF_LIFE_H.theobromine}시간(카페인은 ${HALF_LIFE_H.caffeine}시간)이 걸려 오래 남아요.`,
      '초콜릿 제품의 많은 지방은 예민한 개에서 췌장염을 일으킬 수 있어요.',
    ],
  },
  xylitol: {
    symptoms: '저혈당: 구토·힘 빠짐·비틀거림·축 처짐·발작·혼수 / 간 손상: 축 처짐·구토·황달(눈·잇몸·피부가 노래짐)·피가 잘 멎지 않음',
    onset: '저혈당은 빠르면 30분 안에(껌처럼 천천히 흡수되면 12~18시간 뒤까지) 오고, 간 손상 증상은 24~48시간 뒤에 나타날 수 있어요.',
    first: '30분(껌은 12~18시간까지)',
    late: '간 손상 24~48시간 뒤',
    homeVomit: '집에서 토하게 하지 마세요 — 저혈당이 빨리 올 수 있어 Merck(반려인용)는 집에서 구토를 유도하는 것을 권하지 않아요.',
    notes: [
      '무설탕 껌·사탕·민트·땅콩버터·빵·과자, 치약·츄어블 비타민·영양제, 시럽으로 된 약에도 들어 있을 수 있어요 — "무설탕"이면 원재료명을 확인하세요.',
      `${XYLITOL.hypo} mg/kg 넘게 먹었으면 입원해 혈당을, ${XYLITOL.liver} mg/kg 넘으면 간 수치도 재는 것이 Merck의 처치 기준이에요.`,
      '고양이는 자일리톨로 저혈당·간 손상이 생기지 않는다고 봐요(이 계산기는 개 기준).',
    ],
  },
  grape: {
    symptoms: '구토·설사, 축 처짐·식욕 없음·배 아픔·힘 빠짐·탈수·물을 많이 마심·떨림 → 오줌이 줄거나 나오지 않음(신부전)',
    onset: '구토·설사는 6~12시간 안에, 신부전은 24~72시간 안에 와요. 오줌이 아예 나오지 않게 되면 대부분 살리기 어려워요.',
    first: '6~12시간',
    late: '신부전 24~72시간',
    notes: [
      '포도·건포도·커런트(잔테 커런트)·타마린드가 모두 해당해요. 독성 성분으로 주석산이 거론되고 함량이 열매마다 달라, 같은 양에도 개마다 결과가 달라요.',
      '증상이 없을 때 빨리 위장관을 비우는 것이 권장 처치예요. 많이 먹었거나 12시간 안에 설사가 시작되면 최소 48시간 수액 치료를 권해요.',
    ],
  },
  allium: {
    symptoms: '며칠 뒤 빈혈 증상: 축 처짐·식욕 없음·숨이 빠름·심장이 빠름·힘 빠짐·조금만 움직여도 지침·황달·붉은 소변·쓰러짐',
    onset: '적혈구 손상은 24시간 안에 시작해 72시간쯤 가장 심하고, 적혈구가 깨지는 용혈은 보통 3~5일 뒤라 증상이 며칠 늦게 나타나요.',
    first: '며칠 뒤(용혈 3~5일)',
    late: '빈혈·쓰러짐',
    notes: [
      '기준값은 생양파 무게예요. 익힌 것·말린 것·과립도 중독을 일으키고, 개·고양이 중독은 말린 조각·가루·양파 수프 가루 같은 농축된 형태에서 가장 흔해요.',
      '파속 식물(마늘·양파·차이브·리크) 가운데 마늘과 양파가 중독과 가장 자주 얽혀요.',
      '고양이는 더 예민해요 — 익힌 양파 1티스푼 미만이나 생양파 5 g/kg에서도 중독이 보고됐어요.',
    ],
  },
  macadamia: {
    symptoms: '힘 빠짐·축 처짐·구토·비틀거림·떨림·열',
    onset: '12시간 안에 나타나 보통 12~48시간 안에 가라앉아요.',
    first: '12시간 안',
    late: '대개 12~48시간 안에 회복',
    notes: [
      '대부분 특별한 치료 없이 회복하지만, 심하면 수액·진통·해열 처치를 해요. 개에서만 증상이 보고된 견과예요.',
      '초콜릿을 입힌 마카다미아는 초콜릿도 따로 계산해 보세요.',
    ],
  },
  caffeine: {
    symptoms: '구토·설사·물을 많이 마심·안절부절·흥분 → 비틀거림·떨림·발작, 빠르거나 불규칙한 심장 박동',
    onset: 'Merck에 카페인만의 시작 시간은 없어요 — 카페인이 든 과라나 보충제는 30분~8시간 안에 증상이 시작돼 24~72시간 이어진다고 적혀 있어요.',
    first: '30분~8시간(과라나)',
    late: '24~72시간 지속(과라나)',
    notes: [
      `위험 단계는 Merck 초콜릿 항목의 메틸잔틴(테오브로민·카페인) 기준 — ${METHYL.mild} · ${METHYL.cardio}~${METHYL.cardioHigh} · ${METHYL.seizure} mg/kg, 반수 치사량 ${METHYL.ld50Low}~${METHYL.ld50High} mg/kg이에요.`,
      '커피·에너지 음료·카페인 알약·보충제는 제품마다 카페인 양이 달라요. 포장이나 매장 안내의 카페인 mg을 넣으세요.',
      `카페인은 개 몸에서 반으로 줄어드는 데 ${HALF_LIFE_H.caffeine}시간이 걸려요.`,
    ],
  },
}

// ── 숫자 글자 ───────────────────────────────────────────────────────────
const withComma = (s: string): string => {
  const [i, f] = s.split('.')
  return i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (f !== undefined ? `.${f}` : '')
}
const trimZeros = (s: string): string => (s.includes('.') ? s.replace(/\.?0+$/, '') : s)
/** 반올림(0.5 올림) — 부동소수 오차를 조금 보정 */
export function roundTo(n: number, d: number): number {
  const f = 10 ** d
  return Math.round(n * f + 1e-7) / f
}
/** 섭취량 글자 — 고정 소수(단계 판정도 이 값으로 한다) */
export const fmtFixed = (n: number, d: number): string => withComma(roundTo(n, d).toFixed(d))
/** 기준량 글자 — 내림(보여 주는 양이 실제 기준보다 크지 않게). 1 미만은 소수 2자리, 100 미만은 1자리, 그 위는 정수 */
export function fmtAmount(n: number): string {
  if (!Number.isFinite(n)) return '—'
  const d = n < 1 ? 2 : n < 100 ? 1 : 0
  const f = 10 ** d
  return withComma(trimZeros((Math.floor(n * f + 1e-7) / f).toFixed(d)))
}
/** 입력값 글자(그대로 보이되 콤마) */
export const fmtInput = (n: number): string => withComma(trimZeros(roundTo(n, 2).toFixed(2)))

// ── 계산 ───────────────────────────────────────────────────────────────
export interface ToxInput {
  food: FoodId
  /** 몸무게 kg(빈칸이면 NaN) */
  kg: number
  /** 먹은 양 — 초콜릿·양파·마늘·마카다미아·자일리톨 g, 포도 알, 카페인 mg. 아직 안 넣었으면 null */
  amount: number | null
  choco: ChocoId
  /** 카카오 %(밀크·다크에서 선택) — 없으면 null */
  cacaoPct: number | null
  xyli: XyliMode
  /** 자일리톨 %(xyli = 'pct') */
  xyliPct: number | null
  grape: GrapeId
  allium: AlliumId
}

export type ToxError = 'weight' | 'weight-range' | 'amount-range' | 'cacao-pct' | 'xylitol-pct'
export const ERROR_TEXT: Record<ToxError, string> = {
  'weight': '몸무게를 넣어 주세요.',
  'weight-range': '몸무게는 0.1~100 kg 사이로 넣어 주세요.',
  'amount-range': '먹은 양이 너무 커요. 단위를 확인해 주세요.',
  'cacao-pct': '카카오 함량은 1~100% 사이로 넣어 주세요.',
  'xylitol-pct': '자일리톨 함량(%)을 1~100 사이로 넣어 주세요.',
}
export const WEIGHT_MIN = 0.1
export const WEIGHT_MAX = 100
export const AMOUNT_MAX: Record<'g' | 'mg' | '알', number> = { g: 10000, mg: 100000, '알': 1000 }

export interface Threshold {
  key: string
  short: string
  basis: string
  /** 이 몸무게에서 그 기준에 닿는 양(내림 글자) — 범위면 '작은~큰' */
  amountText: string
  /** 숫자(범위면 작은 쪽 = 보수적) */
  amount: number
  reached: boolean
}

export interface ToxOk {
  ok: true
  food: FoodId
  kg: number
  /** '밀크 초콜릿' · '자일리톨' · '건포도' · '마늘' … */
  title: string
  amountUnit: 'g' | 'mg' | '알'
  amount: number | null
  /** 무게로 비교할 기준이 없는 형태(양파·마늘 가루·말린 것, 파·부추) */
  computable: boolean
  /** 섭취량(반올림) — 범위면 작은 값, doseHigh가 큰 값 */
  dose: number | null
  doseHigh: number | null
  doseText: string | null
  doseUnit: 'mg/kg' | 'g/kg' | '알'
  /** '메틸잔틴' · '자일리톨' · '생양파 환산' · '4.5 kg당' · '마카다미아' · '카페인' */
  doseName: string
  /** '메틸잔틴 115 mg' */
  intakeText: string | null
  step: Step | null
  action: Action | null
  thresholds: Threshold[]
  /** 아직 양을 안 넣었을 때 보여 줄 첫 '바로 병원' 기준 */
  first: Threshold | null
  /** 계산 방법 한 줄(카카오 %·범위·마늘 배수) */
  method: string | null
  /** 이 입력에만 붙는 안내(코코아 믹스·화이트·밀크 62 g/kg·4.5 kg 미만 포도) */
  extra: string[]
}
export type ToxResult = ToxOk | { ok: false; error: ToxError }

export function calcToxic(inp: ToxInput): ToxResult {
  const kg = inp.kg
  if (!Number.isFinite(kg) || kg <= 0) return { ok: false, error: 'weight' }
  if (kg < WEIGHT_MIN || kg > WEIGHT_MAX) return { ok: false, error: 'weight-range' }
  const food = inp.food
  const amountUnit: ToxOk['amountUnit'] = food === 'grape' ? '알' : food === 'caffeine' ? 'mg' : 'g'
  const amount = inp.amount !== null && Number.isFinite(inp.amount) && inp.amount > 0 ? inp.amount : null
  if (amount !== null && amount > AMOUNT_MAX[amountUnit]) return { ok: false, error: 'amount-range' }

  const steps = STEPS[food]
  // 단위 기준값 → 이 몸무게의 양(작은~큰). perDose(T) = [작은 양, 큰 양]
  let title = ''
  let doseUnit: ToxOk['doseUnit'] = 'mg/kg'
  let doseName = ''
  let digits = 1
  let low: number | null = null // 섭취량(단위/kg) 작은 값
  let high: number | null = null
  let intakeText: string | null = null
  let method: string | null = null
  let amountAt: (t: number) => [number, number] = () => [NaN, NaN]
  let computable = true
  const extra: string[] = []

  switch (food) {
    case 'chocolate': {
      const c = chocoOf(inp.choco)
      const usePct = CHOCO_PCT_TYPES.includes(c.id) && inp.cacaoPct !== null
      if (usePct && (!Number.isFinite(inp.cacaoPct!) || inp.cacaoPct! < 1 || inp.cacaoPct! > 100)) return { ok: false, error: 'cacao-pct' }
      // 다크는 카카오 %를 모르면 Merck 다크 5.3 mg/g ~ 무가당(카카오 100%) 15.5 mg/g 범위로 — 단계는 큰 값
      const hi = usePct ? CACAO_BASE * inp.cacaoPct! / 100 : c.id === 'dark' ? CACAO_BASE : c.mgPerG
      const lo = usePct ? hi : c.id === 'dark' ? (c.mgPerGLow ?? c.mgPerG) : c.mgPerG
      title = usePct ? `${c.name}(카카오 ${fmtInput(inp.cacaoPct!)}%)` : c.name
      doseName = '메틸잔틴'
      method = usePct
        ? `카카오 ${fmtInput(inp.cacaoPct!)}% × 무가당 초콜릿 ${CACAO_BASE} mg/g = 메틸잔틴 ${fmtFixed(hi, 2)} mg/g`
        : c.id === 'dark'
          ? `카카오 %를 몰라 Merck 다크(세미스위트·스위트) ${lo} mg/g부터 카카오 100%(무가당) ${CACAO_BASE} mg/g까지 범위로 계산 — 단계는 큰 값 기준. 포장의 카카오 %를 넣으면 한 값으로 나와요.`
          : `Merck 표 ${c.name} 메틸잔틴 ${c.mgPerG} mg/g`
      if (amount !== null) {
        low = amount * lo / kg
        high = amount * hi / kg
        intakeText = lo === hi ? `메틸잔틴 ${fmtAmountRound(amount * hi)} mg` : `메틸잔틴 ${fmtAmountRound(amount * lo)}~${fmtAmountRound(amount * hi)} mg`
      }
      amountAt = t => [t * kg / hi, t * kg / lo]
      if (!usePct && c.id === 'cocoa') extra.push('코코아 가루 그 자체의 값이에요 — 설탕·분유를 섞은 코코아 믹스를 넣으면 실제보다 크게 계산돼요.')
      if (c.id === 'white') extra.push('화이트 초콜릿은 메틸잔틴이 무시할 만큼 적어요(Merck). 지방이 많은 음식이라 많이 먹었으면 수의사와 상담하세요.')
      if (!usePct && c.id === 'milk' && amount !== null && amount / kg >= MILK_LETHAL_G_PER_KG) extra.push(`Merck는 밀크 초콜릿 약 ${MILK_LETHAL_G_PER_KG} g/kg을 치명적일 수 있는 양으로 적어요.`)
      break
    }
    case 'caffeine': {
      title = '카페인'
      doseName = '카페인'
      method = 'Merck 초콜릿 항목의 메틸잔틴(테오브로민·카페인) 기준으로 판정'
      if (amount !== null) { low = high = amount / kg; intakeText = `카페인 ${fmtInput(amount)} mg` }
      amountAt = t => [t * kg, t * kg]
      break
    }
    case 'xylitol': {
      const pct = inp.xyli === 'pct'
      if (pct && (inp.xyliPct === null || !Number.isFinite(inp.xyliPct) || inp.xyliPct < 1 || inp.xyliPct > 100)) return { ok: false, error: 'xylitol-pct' }
      const ratio = pct ? inp.xyliPct! / 100 : 1
      title = pct ? `자일리톨 ${fmtInput(inp.xyliPct!)}% 제품` : '자일리톨'
      doseName = '자일리톨'
      method = pct ? `제품 무게 × 자일리톨 ${fmtInput(inp.xyliPct!)}% = 자일리톨 g` : null
      if (amount !== null) {
        const xg = amount * ratio
        low = high = xg * 1000 / kg
        intakeText = `자일리톨 ${fmtInput(xg)} g`
      }
      // 기준 mg/kg × kg ÷ 1000 = 자일리톨 g → 제품 g(÷ 비율)
      amountAt = t => [t * kg / 1000 / ratio, t * kg / 1000 / ratio]
      break
    }
    case 'grape': {
      title = GRAPE_LABEL[inp.grape]
      doseUnit = '알'
      doseName = `${GRAPE_KG_PER_FRUIT} kg당`
      digits = 2
      method = `먹은 알 수 ÷ (몸무게 ÷ ${GRAPE_KG_PER_FRUIT} kg)`
      if (amount !== null) { low = high = amount / (kg / GRAPE_KG_PER_FRUIT); intakeText = `${title} ${fmtInput(amount)}알` }
      amountAt = t => [t * kg / GRAPE_KG_PER_FRUIT, t * kg / GRAPE_KG_PER_FRUIT]
      if (kg < GRAPE_KG_PER_FRUIT) extra.push(`몸무게가 ${GRAPE_KG_PER_FRUIT} kg보다 가벼우면 1알만 먹어도 기준을 넘어요.`)
      break
    }
    case 'allium': {
      title = inp.allium === 'onion' ? '생양파' : inp.allium === 'garlic' ? '마늘' : inp.allium === 'concentrated' ? '양파·마늘 가루·말린 것' : '파·부추'
      doseUnit = 'g/kg'
      doseName = '생양파 환산'
      digits = 2
      if (inp.allium === 'concentrated' || inp.allium === 'other') {
        computable = false
        method = inp.allium === 'concentrated'
          ? 'Merck는 개·고양이 중독이 말린 조각·가루·양파 수프 가루 같은 농축된 형태에서 가장 흔하다고 해요. 무게로 견줄 기준값은 없어 계산하지 않아요.'
          : 'Merck가 파속(Allium)으로 묶는 차이브·리크와 같은 무리지만 기준량이 없어 계산하지 않아요.'
        break
      }
      const garlic = inp.allium === 'garlic'
      const fLo = garlic ? GARLIC_FACTOR.low : 1
      const fHi = garlic ? GARLIC_FACTOR.high : 1
      method = garlic
        ? `마늘은 양파보다 ${GARLIC_FACTOR.low}~${GARLIC_FACTOR.high}배 독해 마늘 무게 × ${GARLIC_FACTOR.low}~${GARLIC_FACTOR.high}로 생양파에 견줌 — 단계는 × ${GARLIC_FACTOR.high} 기준`
        : '익힌 양파도 독성이 있어요 — 기준값은 생양파 무게예요'
      if (amount !== null) {
        low = amount * fLo / kg
        high = amount * fHi / kg
        intakeText = garlic ? `생양파 환산 ${fmtInput(amount * fLo)}~${fmtInput(amount * fHi)} g` : `생양파 ${fmtInput(amount)} g`
      }
      amountAt = t => [t * kg / fHi, t * kg / fLo]
      break
    }
    case 'macadamia': {
      title = '마카다미아'
      doseUnit = 'g/kg'
      doseName = '마카다미아'
      digits = 2
      if (amount !== null) { low = high = amount / kg; intakeText = `마카다미아 ${fmtInput(amount)} g` }
      amountAt = t => [t * kg, t * kg]
      break
    }
  }

  if (!computable) {
    return {
      ok: true, food, kg, title, amountUnit, amount, computable: false,
      dose: null, doseHigh: null, doseText: null, doseUnit, doseName, intakeText: null,
      step: null, action: 'er', thresholds: [], first: null, method, extra,
    }
  }

  const dose = low === null ? null : roundTo(low, digits)
  const doseHigh = high === null ? null : roundTo(high, digits)
  const step = doseHigh === null ? null : stepFor(food, doseHigh)
  const thresholds: Threshold[] = steps.filter(s => s.basis).map(s => {
    const [a, b] = amountAt(s.at)
    const same = fmtAmount(a) === fmtAmount(b)
    return {
      key: s.key, short: s.short, basis: s.basis!,
      amountText: same ? fmtAmount(a) : `${fmtAmount(a)}~${fmtAmount(b)}`,
      amount: a,
      reached: doseHigh !== null && (s.strict ? doseHigh > s.at : doseHigh >= s.at),
    }
  })
  return {
    ok: true, food, kg, title, amountUnit, amount, computable: true,
    dose, doseHigh,
    doseText: dose === null || doseHigh === null ? null : dose === doseHigh ? fmtFixed(dose, digits) : `${fmtFixed(dose, digits)}~${fmtFixed(doseHigh, digits)}`,
    doseUnit, doseName, intakeText,
    step, action: step ? step.action : null,
    thresholds,
    first: thresholds.find(t => STEPS[food].find(s => s.key === t.key)?.action === 'er') ?? null,
    method, extra,
  }
}

/** 메틸잔틴 mg처럼 큰 수 — 정수, 10 미만은 소수 1자리 */
function fmtAmountRound(n: number): string {
  return n < 10 ? withComma(trimZeros(roundTo(n, 1).toFixed(1))) : withComma(String(Math.round(n)))
}

// ── 해설 표(page.tsx) — 계산기와 같은 값으로 ────────────────────────────────
/** 표 1: 초콜릿 종류별 메틸잔틴과 예시 몸무게의 기준량 */
export const TABLE_KG = 5
export const CACAO_EXAMPLE_PCT = 65 // Merck 본문 예시(65% → 약 10.1 mg/g)
export interface ChocoRow { name: string; mgText: string; mild: string; cardio: string; seizure: string; note?: string }
export function chocolateTable(kg: number = TABLE_KG): ChocoRow[] {
  const at = (mg: number, t: number) => fmtAmount(t * kg / mg)
  const rows: ChocoRow[] = [...CHOCOLATE].sort((a, b) => b.mgPerG - a.mgPerG).map(c => ({
    name: c.name,
    mgText: c.mgPerGLow ? `${c.mgPerGLow}~${c.mgPerG}` : String(c.mgPerG),
    mild: at(c.mgPerG, METHYL.mild),
    cardio: at(c.mgPerG, METHYL.cardio),
    seizure: at(c.mgPerG, METHYL.seizure),
    note: c.note,
  }))
  const pctMg = CACAO_BASE * CACAO_EXAMPLE_PCT / 100
  const ex: ChocoRow = {
    name: `카카오 ${CACAO_EXAMPLE_PCT}% 판 초콜릿(Merck 예시)`,
    mgText: fmtFixed(pctMg, 1),
    mild: at(pctMg, METHYL.mild), cardio: at(pctMg, METHYL.cardio), seizure: at(pctMg, METHYL.seizure),
    note: `${CACAO_BASE} mg/g × ${CACAO_EXAMPLE_PCT}%`,
  }
  // 무가당(15.5) 다음 자리에 끼운다 — 진한 순서
  const i = rows.findIndex(r => r.mgText === '9') // 코코아 껍질 앞
  rows.splice(i < 0 ? rows.length : i, 0, ex)
  return rows
}

/** 표 2: 몸무게별로 기준에 닿는 양(첫 '바로 병원' 기준) */
export const WEIGHT_ROWS = [2, 5, 10, 20, 30] as const
export function weightTable(): { kg: number; milk: string; xylitol: string; grape: string; onion: string; macadamia: string }[] {
  const milk = chocoOf('milk').mgPerG
  return WEIGHT_ROWS.map(kg => ({
    kg,
    milk: fmtAmount(METHYL.mild * kg / milk),
    xylitol: fmtAmount(XYLITOL.hypo * kg / 1000),
    grape: fmtAmount(kg / GRAPE_KG_PER_FRUIT),
    onion: fmtAmount(ONION.signs * kg),
    macadamia: fmtAmount(MACADAMIA.emesis * kg),
  }))
}
