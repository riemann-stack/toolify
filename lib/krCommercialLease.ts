/* ──────────────────────────────────────────────────────
   lib/krCommercialLease.ts
   상가건물 임대차보호법 — 환산보증금 적용범위 · 차임·보증금 증액 상한 · 소액임차인 최우선변제 (단일 소스)
   사용처: finance/commercial-lease (전체)
   기준일: 2026-12-09 국가법령정보센터 현행 본문 확인
     · 상가건물 임대차보호법 [시행 2026. 5. 12.] [법률 제21083호, 2025. 11. 11., 일부개정]
       https://www.law.go.kr/법령/상가건물임대차보호법
     · 상가건물 임대차보호법 시행령 [시행 2026. 7. 1.] [대통령령 제36423호, 2026. 6. 23., 타법개정]
       https://www.law.go.kr/법령/상가건물임대차보호법시행령
       — 2026. 7. 1. 개정(전남광주통합특별시 출범에 따른 타법개정)은 별표 2(분쟁조정위원회 관할)만 고쳤다. 제2조·제4조·제5조·제6조·제7조는 그대로.
     · 수도권정비계획법 시행령 [별표 1] <개정 2017. 6. 20.> (시행령 [시행 2026. 12. 3.] [대통령령 제36878호] 현행본에서 확인)
       https://www.law.go.kr/법령/수도권정비계획법시행령
     · 전남광주통합특별시 설치를 위한 특별법 [시행 2026. 12. 3.] [법률 제21750호] 제11조⑩
       https://www.law.go.kr/법령/전남광주통합특별시설치를위한특별법
     · 찾기 쉬운 생활법령정보 '상가건물 임대차 > 차임 또는 보증금의 증감청구'·'보증금의 월세 전환' (https://www.easylaw.go.kr, 2026-12-09 확인)
   ──────────────────────────────────────────────────────

   [법적 구조]
   · 법 §2① 단서 — 대통령령으로 정하는 보증금액을 '초과'하는 임대차에는 이 법을 적용하지 않는다 → 환산보증금이 기준 '이하'면 전부 적용.
   · 법 §2② · 영 §2②③ — 보증금 외에 차임이 있으면 '월 단위' 차임액 × 1분의 100(= 100)을 더한 금액(환산보증금)으로 본다.
   · 영 §2① — 지역별 기준 4단계(2019. 4. 2. 개정, 대통령령 제29671호). 부칙 §2: 이 영 시행 이후 체결되거나 갱신되는 계약부터 적용.
   · 법 §2③ — 기준을 넘는 임대차에도 §3(대항력), §10①·②·③ 본문(갱신요구·전체 10년·같은 조건), §10의2~§10의9(갱신 특례·권리금·
     3기 연체 해지·임시 특례), §11의2(폐업 해지권), §19(표준계약서)는 적용한다. 그 밖의 조항(§5 확정일자 우선변제, §6 임차권등기명령,
     §9 최소 1년, §10④ 묵시적 갱신, §11 증감청구·5% 상한, §12 전환율, §14 최우선변제, §19의2 관리비 내역 제공(2026. 5. 12. 시행) 등)은
     기준 이하 임대차에만.
   · 법 §11① · 영 §4 — 증액 청구는 '청구 당시의 차임 또는 보증금의 100분의 5의 금액'을 넘지 못한다(2018. 1. 26. 개정, 대통령령 제28611호.
     부칙 §3: 이 영 시행 당시 존속 중인 계약에도 적용). 차임과 보증금 각각의 100분의 5 — 둘을 합친 비율 산식은 법령·생활법령정보에 없다.
     법 §11② — 계약 또는 약정한 증액이 있은 뒤 1년 안에는 증액 청구 불가. 법 §10③ 단서 — 갱신되는 임대차도 §11 범위에서 증감.
     법 §11③ — 제1급감염병으로 감액된 뒤 증액 청구는 감액 전 금액까지 5% 상한을 적용하지 않는다.
     §11은 계약 존속 중 한쪽이 청구한 경우에만 적용되고, 종료 뒤 재계약·존속 중 합의 증액에는 적용되지 않는다
     (대법원 2014. 2. 13. 선고 2013다80481 판결, https://www.law.go.kr/판례/(2013다80481)).
     법 §10의2 — 기준을 넘는 임대차의 갱신 때는 조세·공과금·주변 상가 차임·보증금 등을 고려해 증감 청구(비율 상한 없음).
   · 법 §12 · 영 §5 — 보증금을 월 차임으로 전환할 때 산정률 상한 = 연 1할2푼과 한국은행 기준금리 × 4.5 중 낮은 비율.
     한국은행 기준금리는 이 파일에 두지 않는다 — 1차 출처(한국은행 누리집)를 이 작업 환경에서 열지 못해 확인하지 못했다(2026-12-09).
     그래서 계산기는 전환 월세를 계산하지 않고, 규칙만 문구로 보인다.
   · 법 §14 · 영 §6 · 영 §7 — 환산보증금(§2②로 환산한 금액의 합계)이 영 §6 금액 '이하'인 임차인은 보증금 중 영 §7① 금액까지
     다른 담보물권자보다 우선 변제. 건물에 대한 경매신청 등기 전에 §3①의 요건(건물 인도 + 사업자등록 신청)을 갖춰야 한다.
     일정액이 상가건물 가액의 2분의 1을 넘으면 2분의 1까지(영 §7②, 법 §14③: 임대건물가액은 임대인 소유 대지가액 포함).
     2013. 12. 30. 개정(대통령령 제25036호, 2014. 1. 1. 시행) 부칙 §4: 존속 중 계약에도 적용하되 시행 전에 담보물권을 취득한 자에게는 종전 규정.

   [지역 — 영 §2①(적용범위)과 영 §6·§7①(최우선변제)의 묶음이 다르다]
      지역                                  영 §2①     영 §6(소액 기준)  영 §7①(일정액)
      서울특별시                            9억        6,500만          2,200만
      과밀억제권역(서울 제외)               6억9천만   5,500만          1,900만
      부산광역시(군 지역 제외)              6억9천만   3,800만          1,300만     ← §2①은 2호, §6·§7은 3호(광역시)
      부산광역시 군 지역(기장군)            6억9천만   3,000만          1,000만     ← §6·§7 3호에서 군지역 제외 → 4호
      광역시(과밀억제권역·군·부산 제외)     5억4천만   3,800만          1,300만
      세종특별자치시·파주시·화성시          5억4천만   3,000만          1,000만     ← §6·§7 3호에 없음 → 4호
      안산시·용인시·김포시·광주시(경기)     5억4천만   3,800만          1,300만
      그 밖의 지역                          3억7천만   3,000만          1,000만
   · 전남광주통합특별시(2026. 7. 1. 출범): 특별법 §11⑩ — 개별 법령에서 광역시와 도에 적용되는 규정이 다르면 그 법령이 개정될 때까지
     자치구의 관할구역에는 광역시, 시·군의 관할구역에는 도에 적용되는 법령을 적용한다 → 옛 광주광역시 자치구 = 광역시, 시·군 = 그 밖의 지역.
     (같은 항 단서 — 관할구역 기준 적용이 곤란하면 소관 국가기관의 장이 정할 수 있다 — 에 따른 결정은 확인하지 못함)
   · 2026-12-09 국가법령정보센터에서 '대구경북통합특별시 설치를 위한 특별법'·'대전충남통합특별시 설치를 위한 특별법'은 찾을 수 없었다.

   [부가세] '부가세 별도'로 약정한 부가가치세는 §2②의 차임에 포함되지 않는다는 하급심 판결 — 수원지방법원 2009. 4. 29. 선고 2008나27056 판결(확정)
            https://www.law.go.kr/판례/(2008나27056)
   [끝수] 5% 상한액은 원 미만 버림(상한이므로 넘지 않게). 입력은 원 단위 정수.
*/

/** 확인한 현행 법령 */
export const COMMERCIAL_LEASE_LAW = {
  act: { name: '상가건물 임대차보호법', effective: '2026-05-12', no: '법률 제21083호' },
  decree: { name: '상가건물 임대차보호법 시행령', effective: '2026-07-01', no: '대통령령 제36423호' },
  checked: '2026-12-09',
} as const

/** 영 §2③ — 월 차임 환산 비율 '1분의 100' */
export const RENT_MULTIPLIER = 100

/** 영 §2① 1~4호 — 이 금액 '이하'면 법 전부 적용, 초과하면 법 §2③의 조항만 (원) */
export const SCOPE_THRESHOLDS = [900_000_000, 690_000_000, 540_000_000, 370_000_000] as const
/** 영 §2① 개정 시행일 — 부칙(대통령령 제29671호) §2: 이 날 이후 체결·갱신되는 계약부터 */
export const SCOPE_THRESHOLDS_FROM = '2019-04-02'

/** 영 §6 1~4호(소액임차인 환산보증금 기준) · 영 §7① 1~4호(우선변제 일정액) (원) */
export const SMALL_TENANT = [
  { limit: 65_000_000, priority: 22_000_000 },
  { limit: 55_000_000, priority: 19_000_000 },
  { limit: 38_000_000, priority: 13_000_000 },
  { limit: 30_000_000, priority: 10_000_000 },
] as const
/** 영 §6·§7 개정 시행일 — 부칙(대통령령 제25036호) §4: 이 날 전에 담보물권을 취득한 자에게는 종전 규정 */
export const SMALL_TENANT_FROM = '2014-01-01'
/** 영 §7② · 법 §14③ — 우선변제 일정액의 상한: 상가건물(대지 포함) 가액의 2분의 1 */
export const PRIORITY_BUILDING_SHARE = { num: 1, den: 2 } as const

/** 영 §4 — 증액 청구 상한 '100분의 5' (2018. 1. 26. 개정 — 존속 중 계약에도 적용) */
export const INCREASE_CAP = { num: 5, den: 100, from: '2018-01-26' } as const
/** 증액 상한(%) — 문구용 */
export const INCREASE_CAP_PCT = (INCREASE_CAP.num * 100) / INCREASE_CAP.den
/** 법 §11② — 계약·증액 뒤 다시 증액을 청구할 수 없는 기간(년) */
export const INCREASE_INTERVAL_YEARS = 1

/** 영 §5 — 보증금 → 월 차임 전환 산정률: 연 1할2푼(12%)과 한국은행 기준금리 × 4.5 중 낮은 비율 */
export const CONVERSION_RATE_CAP = { annualPct: 12, baseRateMultiple: 4.5 } as const

/** 법 §10 — 갱신요구 기간(만료 6개월 전~1개월 전)·전체 기간 10년 · ④ 묵시적 갱신 1년 · ⑤ 임차인 해지 통고 3개월 */
export const RENEWAL = { requestFromMonths: 6, requestToMonths: 1, maxTotalYears: 10, implicitYears: 1, tenantNoticeMonths: 3 } as const
/** 법 §9① — 기간을 정하지 않거나 1년 미만으로 정한 임대차는 1년(임차인은 짧은 기간을 주장할 수 있다) */
export const MIN_TERM_YEARS = 1
/** 법 §10의4 — 권리금 회수기회 보호: 만료 6개월 전부터 종료 시까지 · ④ 손해배상청구권 3년 */
export const PREMIUM_PROTECTION = { fromMonthsBeforeEnd: 6, claimYears: 3 } as const
/** 법 §10의8 — 차임 연체액이 3기의 차임액에 이르면 임대인이 해지할 수 있다 */
export const ARREARS_TERMS = 3
/** 법 §11의2 — 집합 제한·금지 조치를 총 3개월 이상 받아 폐업하면 해지, 통고 3개월 뒤 효력 */
export const CLOSURE_TERMINATION = { restrictedMonths: 3, effectiveMonths: 3 } as const
/** 법 §19의2(관리비 내역의 제공, 2025. 11. 11. 신설) — 법률 제21083호 부칙 §2: 시행일(2026. 5. 12.) 이후 체결·갱신하는 계약부터.
 *  법 §2③ 목록에 없으므로 환산보증금이 기준 이하인 임대차에만 적용된다(2026-12-09 현행 §2③ 확인) */
export const FEE_STATEMENT_FROM = '2026-05-12'

/* ── 지역 ─────────────────────────────────────────────── */

/** 전남광주통합특별시 출범일(특별법 부칙 §1) — 특별법 §11⑩: 시행령이 고쳐질 때까지 자치구는 광역시, 시·군은 도 기준 */
export const JEONNAM_GWANGJU_FROM = '2026-07-01'

/** 수도권정비계획법 시행령 [별표 1] 과밀억제권역 (서울 제외) — 법령 문구 그대로 */
export const OVERCROWDED_AREAS: readonly { name: string; short: string; rule?: string }[] = [
  { name: '인천광역시', short: '인천(강화·옹진군 등 제외)',
    rule: '강화군, 옹진군, 서구 대곡동·불로동·마전동·금곡동·오류동·왕길동·당하동·원당동, 인천경제자유구역(경제자유구역에서 해제된 지역을 포함한다) 및 남동 국가산업단지는 제외' },
  { name: '의정부시', short: '의정부' },
  { name: '구리시', short: '구리' },
  { name: '남양주시', short: '남양주(일부 동)', rule: '호평동, 평내동, 금곡동, 일패동, 이패동, 삼패동, 가운동, 수석동, 지금동 및 도농동만 해당' },
  { name: '하남시', short: '하남' },
  { name: '고양시', short: '고양' },
  { name: '수원시', short: '수원' },
  { name: '성남시', short: '성남' },
  { name: '안양시', short: '안양' },
  { name: '부천시', short: '부천' },
  { name: '광명시', short: '광명' },
  { name: '과천시', short: '과천' },
  { name: '의왕시', short: '의왕' },
  { name: '군포시', short: '군포' },
  { name: '시흥시', short: '시흥(반월특수지역 제외)', rule: '반월특수지역(반월특수지역에서 해제된 지역을 포함한다)은 제외' },
]

export type LeaseRegion = 'seoul' | 'overcrowded' | 'busan' | 'busanGun' | 'metro' | 'sejongEtc' | 'ansanEtc' | 'other'

export interface LeaseRegionDef {
  id: LeaseRegion
  /** 고르기 칸 이름 */
  label: string
  /** 이 묶음에 드는 곳(한 줄) */
  areas: string
  /** SCOPE_THRESHOLDS 인덱스 = 영 §2① (호 − 1) */
  scopeTier: 0 | 1 | 2 | 3
  /** SMALL_TENANT 인덱스 = 영 §6·§7① (호 − 1) */
  smallTier: 0 | 1 | 2 | 3
}

export const LEASE_REGIONS: readonly LeaseRegionDef[] = [
  { id: 'seoul', label: '서울특별시', areas: '서울특별시 전역', scopeTier: 0, smallTier: 0 },
  { id: 'overcrowded', label: '수도권 과밀억제권역 (서울 제외)', areas: OVERCROWDED_AREAS.map(a => a.short).join('·'), scopeTier: 1, smallTier: 1 },
  { id: 'busan', label: '부산광역시 (기장군 제외)', areas: '부산광역시의 구 지역', scopeTier: 1, smallTier: 2 },
  { id: 'busanGun', label: '부산광역시 기장군', areas: '부산광역시의 군 지역', scopeTier: 1, smallTier: 3 },
  { id: 'metro', label: '광역시 구 지역 (부산 제외)',
    areas: '대구·대전·울산광역시의 구, 전남광주통합특별시의 자치구(옛 광주광역시), 인천에서 과밀억제권역이 아닌 구 지역(서구 일부 동·인천경제자유구역·남동 국가산업단지)',
    scopeTier: 2, smallTier: 2 },
  { id: 'sejongEtc', label: '세종·파주·화성', areas: '세종특별자치시, 경기도 파주시·화성시', scopeTier: 2, smallTier: 3 },
  { id: 'ansanEtc', label: '안산·용인·김포·경기 광주', areas: '경기도 안산시·용인시·김포시·광주시', scopeTier: 2, smallTier: 2 },
  { id: 'other', label: '그 밖의 지역',
    areas: '위에 없는 모든 곳 — 도의 시·군, 광역시의 군(인천 강화군·옹진군 등), 과밀억제권역이 아닌 남양주·시흥 지역, 전남광주통합특별시의 시·군',
    scopeTier: 3, smallTier: 3 },
]

export const LEASE_REGION_IDS = LEASE_REGIONS.map(r => r.id) as readonly LeaseRegion[]
export const isLeaseRegion = (v: unknown): v is LeaseRegion => typeof v === 'string' && (LEASE_REGION_IDS as readonly string[]).includes(v)
export const regionDef = (id: LeaseRegion): LeaseRegionDef => LEASE_REGIONS.find(r => r.id === id) ?? LEASE_REGIONS[0]

/** 영 §2① 기준 보증금액 */
export const scopeThresholdOf = (id: LeaseRegion): number => SCOPE_THRESHOLDS[regionDef(id).scopeTier]
/** 영 §6 기준·영 §7① 일정액 */
export const smallTenantOf = (id: LeaseRegion) => SMALL_TENANT[regionDef(id).smallTier]

/* ── 계산 ─────────────────────────────────────────────── */

/** 입력 상한 — 보증금 1천억원, 월세 10억원(정수 연산이 Number 안전 범위 안에 들게) */
export const MAX_DEPOSIT = 100_000_000_000
export const MAX_MONTHLY_RENT = 1_000_000_000

const clampWon = (v: number, max: number) => (Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0)

/** 법 §2② · 영 §2②③ — 환산보증금 = 보증금 + 월 차임 × 100 */
export function convertedDeposit(deposit: number, monthlyRent: number): number {
  return clampWon(deposit, MAX_DEPOSIT) + clampWon(monthlyRent, MAX_MONTHLY_RENT) * RENT_MULTIPLIER
}

/** 영 §4 — 청구 당시 금액의 100분의 5 (원 미만 버림) */
export function increaseCapOf(amount: number): number {
  const a = clampWon(amount, MAX_DEPOSIT)
  return Math.floor((a * INCREASE_CAP.num) / INCREASE_CAP.den)
}

/** 이 보증금에서 환산보증금이 기준 이하로 남는 최대 월세(원 미만 버림). 보증금만으로 기준을 넘으면 null */
export function maxRentWithinScope(id: LeaseRegion, deposit: number): number | null {
  const room = scopeThresholdOf(id) - clampWon(deposit, MAX_DEPOSIT)
  return room < 0 ? null : Math.floor(room / RENT_MULTIPLIER)
}

export interface CommercialLeaseInput {
  region: LeaseRegion
  /** 보증금(원) */
  deposit: number
  /** 월세(원) — '부가세 별도'면 부가세를 뺀 금액 */
  monthlyRent: number
}

export interface CommercialLeaseResult {
  region: LeaseRegionDef
  deposit: number
  monthlyRent: number
  /** 월세 × 100 */
  rentPart: number
  /** 환산보증금 */
  converted: number
  /** 영 §2① 기준 */
  threshold: number
  /** 환산보증금 ≤ 기준 → 법 전부 적용(5% 상한 포함) */
  fullyProtected: boolean
  /** 기준 − 환산보증금 (음수면 초과액) */
  margin: number
  /** 5% 상한 — 기준 이하일 때만. 최대 인상액과 올린 뒤 최대 금액 */
  cap: { deposit: number; rent: number; depositAfter: number; rentAfter: number } | null
  /** 소액임차인 최우선변제 — 환산보증금 ≤ 영 §6 기준이면 eligible, amount = min(보증금, 영 §7① 일정액) */
  small: { limit: number; priority: number; eligible: boolean; amount: number }
}

export function calcCommercialLease(input: CommercialLeaseInput): CommercialLeaseResult {
  const region = regionDef(input.region)
  const deposit = clampWon(input.deposit, MAX_DEPOSIT)
  const monthlyRent = clampWon(input.monthlyRent, MAX_MONTHLY_RENT)
  const rentPart = monthlyRent * RENT_MULTIPLIER
  const converted = deposit + rentPart
  const threshold = SCOPE_THRESHOLDS[region.scopeTier]
  const fullyProtected = converted <= threshold
  const cd = increaseCapOf(deposit)
  const cr = increaseCapOf(monthlyRent)
  const st = SMALL_TENANT[region.smallTier]
  const eligible = fullyProtected && converted <= st.limit
  return {
    region, deposit, monthlyRent, rentPart, converted, threshold, fullyProtected,
    margin: threshold - converted,
    cap: fullyProtected ? { deposit: cd, rent: cr, depositAfter: deposit + cd, rentAfter: monthlyRent + cr } : null,
    small: { limit: st.limit, priority: st.priority, eligible, amount: eligible ? Math.min(deposit, st.priority) : 0 },
  }
}

export interface IncreaseCheck {
  /** 지금(청구 당시) 금액 */
  from: number
  /** 요청 금액 */
  to: number
  /** to − from (음수면 감액) */
  diff: number
  /** 인상률(%) — 지금 금액이 0이면 null */
  ratePct: number | null
  /** 영 §4 최대 인상액 */
  max: number
  /** diff ≤ max (감액·동결 포함) */
  within: boolean
}

/** 한 항목(보증금 또는 월세)의 증액 요청을 영 §4 상한과 비교 — 차임과 보증금은 각각 따진다 */
export function checkIncrease(from: number, to: number): IncreaseCheck {
  const f = clampWon(from, MAX_DEPOSIT)
  const t = clampWon(to, MAX_DEPOSIT)
  const diff = t - f
  const max = increaseCapOf(f)
  return { from: f, to: t, diff, ratePct: f > 0 ? (diff / f) * 100 : null, max, within: diff <= max }
}
