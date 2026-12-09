/* lib/krHealthCheckup.ts — 국가건강검진(일반건강검진·의료급여생애전환기검진)·국가암검진 대상 기준(2026-12, 단일 소스)
   건강검진 대상 계산기(app/tools/health/health-checkup)의 계산·페이지·계산기 문구가 모두 이 값을 보간한다 — 문구에 나이·주기·비율을 손으로 치지 않는다.
   시점에 따라 바뀌는 기준은 '연도 키 + 조회 함수'(generalRulesFor·cancerRulesFor)로 고른다. 그해 고시가 아직 없으면 확인된 마지막 해의 기준을
   그 연도와 함께 돌려준다(fallback — 화면에 '2026년 기준'처럼 밝힌다).

   ■ 일반건강검진 — 누가, 몇 년마다 (모두 2026-12-09 국가법령정보센터에서 확인)
     · 「국민건강보험법」 제52조②1(2018.12.11 신설 뒤 같은 문구 — 시행 2027.1.1 법률 제21687호 판으로 확인):
       일반건강검진 = 직장가입자, 세대주인 지역가입자, 20세 이상인 지역가입자, 20세 이상인 피부양자
       https://www.law.go.kr/법령/국민건강보험법
     · 「국민건강보험법 시행령」 제25조①(시행 2026.12.1 대통령령 제36867호 판): 건강검진은 2년마다 1회 이상 실시하되,
       사무직에 종사하지 않는 직장가입자는 1년에 1회 https://www.law.go.kr/법령/국민건강보험법시행령
     · 「산업안전보건법 시행규칙」 제197조①(시행 2026.12.8 고용노동부령 제490호 판): 사무직 = 공장 또는 공사현장과 같은 구역에 있지
       않은 사무실에서 서무·인사·경리·판매·설계 등의 사무업무에 종사하는 근로자(판매업무 등에 직접 종사하는 근로자 제외) — 2년에 1회 이상
       https://www.law.go.kr/법령/산업안전보건법시행규칙
     · 「건강검진 실시기준」 보건복지부고시 제2026-6호(2026.1.7 시행) 제2조1·3·4(사무직·일반건강검진·의료급여생애전환기검진의 뜻),
       제5조(검사항목), 제8조(실시시기 표 — 나이별 검사, ③ 의료급여수급권자 일반건강검진 2년마다 1회 이상), 제9조③(신분증명서),
       제10조①(결과 통보 15일 이내), 제12조(비용 부담), 제14조④(정해진 횟수를 넘긴 검진 비용 환수), 별표1(공복·폐기능 검사 전 주의)
       https://www.law.go.kr/행정규칙/건강검진실시기준 — 연혁(2026-12-09): 제2023-292호(2024.1.1) → 제2025-5호(2025.1.10) → 제2026-6호. 2027년 판은 아직 없다.
   ■ 출생연도 짝·홀 — 법령 문구는 '2년마다'까지다. 어느 해에 받는지는 대한민국 정책브리핑(korea.kr) 안내를 따른다:
       2024-05-20 카드뉴스(정책브리핑) '지역가입자 20세 이상 지역 세대주 중 짝수년도 출생자 · 피부양자 20세 이상 짝수년도 ·
         의료급여수급자 20~64세 짝수년도 · 직장가입자 비사무직 전체, 격년제 실시에 따른 사무직 대상자'(2024년, 짝수 해)
         https://www.korea.kr/multi/visualNewsView.do?newsId=148929241
       2026-03-20 정책기자단 '출생 연도를 기준으로 짝수 해에는 짝수년도 출생자가, 홀수 해에는 홀수년도 출생자가 검진 대상'
         https://www.korea.kr/news/policyNewsView.do?newsId=148961043
     2년 주기 암검진도 같은 짝·홀로 본다 — 「암관리법 시행령」 부칙(대통령령 제27028호, 2016.2.29) 제2조가 자궁경부암 대상을 넓힌 첫해를
     '2016년도: 짝수연도에 출생한 여성, 2017년도: 홀수연도에 출생한 여성'으로 나눴다. 공단 대상자 명단이 최종 기준이라 화면은 공단 조회를 함께 안내한다.
   ■ 나이 — 검진 연도 − 출생연도(연 나이). 질병관리청 안내(정책브리핑 2024-08-26): C형간염 항체 검사 '2025년부터 56세(25년 기준 1969년생)'
       https://www.korea.kr/news/policyNewsView.do?newsId=148933042
   ■ 암검진 — 「암관리법 시행령」 별표1 '암검진의 종류, 검진주기와 연령 기준 등'(<개정 2019.5.14>, 시행 2026.1.2 대통령령 제35948호 판으로 확인)
       https://www.law.go.kr/법령/암관리법시행령
     · 「암검진 실시기준」 보건복지부고시 제2025-220호(2025.12.24 발령, 2026.1.1 시행) · 제2026-214호(2026.10.14 발령, 2027.1.1 시행)
       https://www.law.go.kr/행정규칙/암검진실시기준 — 두 판의 대상·주기·검사방법·본인부담 조문(제3·4·6·10·11조, 별표1)을 대조해 같음을 확인(2026-12-09)
     · 국가암정보센터 '국가암검진사업'(최종수정 2026-08-03) https://www.cancer.go.kr/lay1/S1T261C262/contents.do — 표가 시행령과 같음
   ■ 앞으로 바뀔 예정(아직 고시 전) — CHEST_XRAY_CHANGE·COLONOSCOPY_PLAN 주석 */

export type Sex = 'M' | 'F'
export const SEX_LABEL: Record<Sex, string> = { M: '남성', F: '여성' }

/* ── 가입 유형 ─────────────────────────────────────────────── */
export type InsuranceType = 'office' | 'nonOffice' | 'regionalHead' | 'regionalMember' | 'dependent' | 'medicalAid'

export interface InsuranceTypeInfo {
  id: InsuranceType
  /** 칩 이름 — 360px에서 두 칸 격자에 한 줄 */
  label: string
  /** 정식 이름 */
  full: string
}

export const INSURANCE_TYPES: readonly InsuranceTypeInfo[] = [
  { id: 'office', label: '직장 사무직', full: '직장가입자(사무직)' },
  { id: 'nonOffice', label: '직장 비사무직', full: '직장가입자(사무직이 아닌 근로자)' },
  { id: 'regionalHead', label: '지역 세대주', full: '지역가입자 세대주' },
  { id: 'regionalMember', label: '지역 세대원', full: '지역가입자 세대원' },
  { id: 'dependent', label: '피부양자', full: '피부양자' },
  { id: 'medicalAid', label: '의료급여', full: '의료급여수급권자' },
]

export const isInsuranceType = (v: unknown): v is InsuranceType => INSURANCE_TYPES.some(t => t.id === v)

/** 사무직의 뜻 — 「산업안전보건법 시행규칙」 제197조①(건강검진 실시기준 제2조1이 이 조문을 가리킨다) */
export const OFFICE_WORKER_DEFINITION =
  '공장 또는 공사현장과 같은 구역에 있지 않은 사무실에서 서무·인사·경리·판매·설계 등의 사무업무에 종사하는 근로자(판매업무 등에 직접 종사하는 근로자는 제외)'

/* ── 나이별 검사(실시기준 제8조 표) ─────────────────────────── */
/** 나이 조건 한 줄 — ages(정해진 나이) · from~to + every(N년마다) · from~to + once(그 나이대에 1회) */
export interface AgeSegment {
  ages?: readonly number[]
  from?: number
  to?: number
  every?: number
  once?: boolean
  sex?: Sex
  /** 단서(고시 표의 괄호) */
  note?: string
}

export interface AgeItem {
  id: string
  name: string
  segments: readonly AgeSegment[]
  /** 대상에서 빠지는 사람(별표1) */
  except?: string
  /** 이 검사가 처음 들어간 고시의 검진 연도(새로 생긴 검사만 — 해설 문구가 이 값을 쓴다) */
  since?: number
}

export interface GeneralRules {
  /** 이 기준이 처음 적용되는 검진 연도 */
  year: number
  notice: string
  /** 시행일 */
  effective: string
  /** 지역가입자 세대원·피부양자의 일반건강검진 시작 나이(법 제52조②1 '20세 이상') */
  adultMinAge: number
  /** 의료급여수급권자 일반건강검진 나이(실시기준 제2조3 '20세부터 64세까지') */
  medicalAidGeneralAges: readonly [number, number]
  /** 의료급여생애전환기검진 시작 나이(실시기준 제2조4 '66세 이상') */
  medicalAidTransitionMinAge: number
  /** 일반건강검진 주기(시행령 제25조① '2년마다 1회 이상') */
  cycleYears: number
  /** 사무직이 아닌 직장가입자 주기(시행령 제25조① '1년에 1회') */
  nonOfficeCycleYears: number
  /** 모두 받는 기본 검사(제5조①·별표1) */
  baseItems: readonly string[]
  /** 나이·성별에 따라 더해지는 검사(제8조 표 — 일반건강검진·구강검진) */
  ageItems: readonly AgeItem[]
  /** 의료급여생애전환기검진 기본 검사(제5조②) */
  aidTransitionBaseItems: readonly string[]
  /** 의료급여생애전환기검진 나이별 검사(제8조 표) */
  aidTransitionItems: readonly AgeItem[]
}

/** 「건강검진 실시기준」 보건복지부고시 제2026-6호(2026.1.7 시행) — 제8조 표는 고시 본문 그림(표)에서 옮겼다(2026-12-09).
 *  2025년(제2025-5호)과 달라진 점: 폐기능 검사(56·66세)가 새로 들어갔고, 의료급여생애전환기 우울증 66~69세는 '60~65세에 미수검한 경우에 한함'. */
const GENERAL_2026: GeneralRules = {
  year: 2026,
  notice: '보건복지부고시 제2026-6호',
  effective: '2026-01-07',
  adultMinAge: 20,
  medicalAidGeneralAges: [20, 64],
  medicalAidTransitionMinAge: 66,
  cycleYears: 2,
  nonOfficeCycleYears: 1,
  // 제5조① 1~4호 + 별표1(신체계측 = 키·몸무게·비만도·허리둘레, 요검사 = 요단백, 혈액검사 = 혈색소·공복혈당·AST·ALT·감마지티피·혈청 크레아티닌·e-GFR)
  baseItems: [
    '문진·진찰',
    '키·몸무게·허리둘레·비만도',
    '혈압',
    '시력·청력',
    '흉부 방사선 촬영',
    '소변(요단백)',
    '혈액(혈색소·공복혈당·간기능·신장기능)',
    '구강검진',
  ],
  ageItems: [
    { id: 'lipid', name: '이상지질혈증(콜레스테롤·중성지방)', segments: [{ from: 24, every: 4, sex: 'M' }, { from: 40, every: 4, sex: 'F' }] },
    {
      id: 'hepB', name: 'B형간염 검사', segments: [{ ages: [40] }],
      except: 'B형간염 표면항원 양성이거나 이미 항체가 생긴(자동·피동 면역) 사람은 제외',
    },
    { id: 'hepC', name: 'C형간염 항체 검사', segments: [{ ages: [56] }] },
    { id: 'bone', name: '골밀도 검사', segments: [{ ages: [54, 60, 66], sex: 'F' }] },
    { id: 'lung', name: '폐기능 검사', segments: [{ ages: [56, 66] }], since: 2026 },
    { id: 'cognitive', name: '인지기능장애 검사', segments: [{ from: 66, every: 2 }] },
    {
      id: 'depression', name: '정신건강검사(우울증)',
      segments: [
        { from: 20, to: 34, every: 2 },
        { from: 35, to: 39, once: true },
        { from: 40, to: 49, once: true },
        { from: 50, to: 59, once: true },
        { from: 60, to: 69, once: true },
        { from: 70, to: 79, once: true },
      ],
    },
    { id: 'earlyPsychosis', name: '정신건강검사(조기정신증)', segments: [{ from: 20, to: 34, every: 2 }] },
    { id: 'lifestyle', name: '생활습관평가', segments: [{ ages: [40, 50, 60, 70] }] },
    { id: 'elderly', name: '노인신체기능검사', segments: [{ ages: [66, 70, 80] }] },
    { id: 'plaque', name: '구강 치면세균막검사', segments: [{ ages: [40] }] },
  ],
  // 제5조② 1·2호
  aidTransitionBaseItems: ['문진·진찰', '신체계측', '시력·청력'],
  aidTransitionItems: [
    { id: 'bone', name: '골밀도 검사', segments: [{ ages: [66], sex: 'F' }] },
    { id: 'lung', name: '폐기능 검사', segments: [{ ages: [66] }] },
    { id: 'cognitive', name: '인지기능장애 검사', segments: [{ from: 66, every: 2 }] },
    {
      id: 'depression', name: '정신건강검사(우울증)',
      segments: [
        { from: 66, to: 69, once: true, note: '60~65세에 받지 않은 경우만' },
        { from: 70, to: 79, once: true },
      ],
    },
    { id: 'lifestyle', name: '생활습관평가', segments: [{ ages: [70] }] },
    { id: 'elderly', name: '노인신체기능검사', segments: [{ ages: [66, 70, 80] }] },
  ],
}

/** 검진 연도 → 일반건강검진 기준(연도 키). 2027년 고시는 2026-12-09 현재 없다 → 2026년 기준을 '2026년 기준'으로 보인다 */
export const GENERAL_RULES: Readonly<Record<number, GeneralRules>> = { 2026: GENERAL_2026 }
export const GENERAL_RULES_CONFIRMED_THROUGH = 2026

export interface RulesLookup<T> {
  rules: T
  /** 실제로 쓴 기준의 연도 */
  basisYear: number
  /** 그해 기준이 아직 없어 앞 해 기준을 쓴 것인지 */
  fallback: boolean
}

function pickByYear<T>(table: Readonly<Record<number, T>>, year: number): RulesLookup<T> {
  const keys = Object.keys(table).map(Number).sort((a, b) => a - b)
  const y = Number.isFinite(year) ? Math.trunc(year) : keys[keys.length - 1]
  const at = [...keys].reverse().find(k => k <= y) ?? keys[0]
  return { rules: table[at], basisYear: at, fallback: y > keys[keys.length - 1] }
}

export function generalRulesFor(year: number): RulesLookup<GeneralRules> {
  return pickByYear(GENERAL_RULES, year)
}

/* ── 암검진 ─────────────────────────────────────────────── */
export type CancerId = 'stomach' | 'liver' | 'colorectal' | 'breast' | 'cervical' | 'lung'

export interface CancerRule {
  id: CancerId
  name: string
  minAge: number
  maxAge?: number
  sex?: Sex
  /** 검진 주기(개월) */
  cycleMonths: 6 | 12 | 24
  /** 고위험군만 대상(간암·폐암) */
  highRiskOnly?: boolean
  /** 기본 검사 */
  method: string
  /** 추가 검사·결과 상담 */
  followUp?: string
  /** 공단이 전액 부담 — 본인부담 없음(실시기준 제11조②③ 단서: 자궁경부암·대장암) */
  noCopay: boolean
}

/** 「암관리법 시행령」 별표1 + 「암검진 실시기준」 별표1(검사방법). 2026년·2027년 판이 같다 */
const CANCER_RULES_2026: readonly CancerRule[] = [
  { id: 'stomach', name: '위암', minAge: 40, cycleMonths: 24, method: '위내시경(어려우면 위장조영검사)', followUp: '필요하면 조직검사', noCopay: false },
  { id: 'liver', name: '간암', minAge: 40, cycleMonths: 6, highRiskOnly: true, method: '간초음파 + 혈청알파태아단백검사', noCopay: false },
  { id: 'colorectal', name: '대장암', minAge: 50, cycleMonths: 12, method: '분변잠혈검사', followUp: '잠혈 반응이 있으면 대장내시경(필요하면 조직검사)', noCopay: true },
  { id: 'breast', name: '유방암', minAge: 40, sex: 'F', cycleMonths: 24, method: '유방촬영', noCopay: false },
  { id: 'cervical', name: '자궁경부암', minAge: 20, sex: 'F', cycleMonths: 24, method: '자궁경부세포검사', noCopay: true },
  { id: 'lung', name: '폐암', minAge: 54, maxAge: 74, cycleMonths: 24, highRiskOnly: true, method: '저선량 흉부 CT', followUp: '결과 상담', noCopay: false },
]

export interface CancerRuleSet {
  year: number
  notice: string
  effective: string
  rules: readonly CancerRule[]
}

export const CANCER_RULES: Readonly<Record<number, CancerRuleSet>> = {
  2026: { year: 2026, notice: '보건복지부고시 제2025-220호', effective: '2026-01-01', rules: CANCER_RULES_2026 },
  2027: { year: 2027, notice: '보건복지부고시 제2026-214호', effective: '2027-01-01', rules: CANCER_RULES_2026 },
}
export const CANCER_RULES_CONFIRMED_THROUGH = 2027

export function cancerRulesFor(year: number): RulesLookup<CancerRuleSet> {
  return pickByYear(CANCER_RULES, year)
}

/** 수검자 본인부담(실시기준 제11조③ — 공단 90%, 수검자 10%) */
export const CANCER_COPAY_RATE = 0.1
/** 본인부담을 지원받는 보험료 하위 비율(실시기준 제10조2 — 직전년도 11월 기준 당해연도 수검예정 가입자 하위 50% 수준의 선정기준액 이하) */
export const CANCER_SUPPORT_PREMIUM_PERCENTILE = 50
/** 폐암 고위험군 흡연력(시행령 별표1 비고2 '30갑년 이상의 흡연력을 가진 현재 흡연자', 실시기준 별표1 주7 — 갑년 = 하루 평균 갑 × 흡연 연수) */
export const LUNG_PACK_YEARS_MIN = 30
/** 국가폐암검진을 받은 고위험군은 금연해도 금연 15년 이내·74세까지 대상(실시기준 별표1 주7) */
export const LUNG_QUIT_YEARS_MAX = 15
/** 간암·폐암 고위험군을 확인하는 기간 — 해당연도 전 2년(실시기준 별표1 대상자 란: 간암 '해당연도 전 2년간 간암발생고위험군 중 40세 이상자'
 *  또는 과거 일반건강검진의 B형간염 표면항원·C형간염 항체 양성자, 폐암 '해당연도 전 2년내 일반건강검진(생애전환기 포함)의 문진표로
 *  흡연력과 현재 흡연 여부가 확인되는 자' 또는 건강보험 금연치료 문진표로 흡연력이 확인되는 자) */
export const HIGH_RISK_LOOKBACK_YEARS = 2
/** 간암 발생 고위험군(시행령 별표1 비고1·실시기준 별표1 주5) */
export const LIVER_HIGH_RISK: readonly string[] = [
  '간경변증', 'B형 간염항원 양성', 'C형 간염항체 양성', 'B형 또는 C형 간염 바이러스에 의한 만성 간질환',
]
/** 대장내시경을 받은 사람은 검사일로부터 5년이 되는 날이 속한 해의 전년도까지 대장암 검진을 받은 것으로 본다(실시기준 제4조③2) */
export const COLONOSCOPY_DEFER_YEARS = 5

/** 갑년 = 하루 평균 갑 × 흡연 연수(소수 첫째 자리) */
export function packYears(packsPerDay: number, years: number): number {
  if (!Number.isFinite(packsPerDay) || !Number.isFinite(years) || packsPerDay <= 0 || years <= 0) return 0
  return Math.round(packsPerDay * years * 10) / 10
}

/* ── 절차·준비물 ─────────────────────────────────────────── */
/** 국민건강보험공단 고객센터 — 찾기쉬운 생활법령정보 '암검진 받기'(2026-12-09 확인): '암검진 대상 여부 확인은 거주지 보건소 또는
 *  국민건강보험공단(☎ 1577-1000)에서 확인할 수 있습니다' https://www.easylaw.go.kr/CSP/CnpClsMainBtr.laf?popMenu=ov&csmSeq=733&ccfNo=2&cciNo=2&cnpClsNo=1 */
export const NHIS_PHONE = '1577-1000'
/** 공단 누리집 — 국가암정보센터 '대상자 선정 및 통보'(2024-02-07): 국민건강보험공단(www.nhis.or.kr) 검진대상 조회.
 *  정책브리핑 2026-03-20 기사: 누리집의 '건강검진 대상조회' 메뉴(공동인증서·간편인증 로그인), '누리집이나 앱을 통해 대상 여부를 확인'.
 *  앱 이름은 확인하지 못해(공단 누리집·앱스토어 접속 불가) '공단 앱'으로만 쓴다 */
export const NHIS_SITE = 'www.nhis.or.kr'
/** 신분증명서(실시기준 제9조③ — 주민등록증, 운전면허증, 여권, 그 밖에 법 시행규칙 제7조의 신분증명서) */
export const ID_DOCUMENTS: readonly string[] = ['주민등록증', '운전면허증', '여권']
/** 식전 혈액검사 공복 시간(실시기준 별표1 '식전검사는 8시간 이상 공복을 원칙') */
export const FASTING_HOURS = 8
/** 폐기능 검사 전 피할 것(실시기준 별표1 — 30분 이내 격렬한 운동, 1시간 이내 흡연, 2시간 이내 과식, 4시간 이내 음주) */
export const LUNG_TEST_AVOID: readonly { within: string; what: string }[] = [
  { within: '30분', what: '격렬한 운동' },
  { within: '1시간', what: '흡연' },
  { within: '2시간', what: '과식' },
  { within: '4시간', what: '음주' },
]
/** 결과 통보 — 검진을 마친 뒤 15일 이내(일반: 실시기준 제10조①, 암: 국가암정보센터 '결과통보 및 비용') */
export const RESULT_NOTICE_DAYS = 15
/** 위암·대장암 2단계 이상 검진과 폐암 사후 결과상담은 다음 연도 1월 말까지(암검진 실시기준 제6조, 별표1 주8) */
export const NEXT_STAGE_DEADLINE = '다음 해 1월 말'

/* ── 앞으로 바뀔 예정(고시 전 — 계산에는 넣지 않고 알림만) ───────────── */
/** 흉부 방사선 검사 대상 조정 — 보건복지부 보도자료 '국가건강검진 흉부 방사선 검사 대상 50세 이상으로 조정'(2025.12.31 배포):
 *  20세 이상 → 50세 이상, 20~49세는 고위험 직업군(한국고용직업분류 소분류 70개 직종) 포함. '건강검진 실시기준(고시) 개정 등 1년의 준비기간을
 *  거쳐 2027년부터 시행할 예정'. https://www.korea.kr/briefing/pressReleaseView.do?newsId=156737700 (2026-12-09 확인 — 고시 연혁에 아직 반영 전) */
export const CHEST_XRAY_CHANGE = {
  fromYear: 2027,
  minAge: 50,
  prevMinAge: 20,
  highRiskJobs: 70,
  announced: '2025-12-31',
  href: 'https://www.korea.kr/briefing/pressReleaseView.do?newsId=156737700',
} as const

/** 대장암 검진 개편 계획 — 정책브리핑 '대장암 45세부터 내시경 검진 추진…'(2026-02-25, 제5차 암관리종합계획 2026~2030):
 *  분변잠혈검사 대신 대장내시경을 기본검사로, 45~74세 10년 주기 권고 방침, 시행 목표 2028년. 아직 시행령·고시 개정 전이라 계산에 넣지 않는다.
 *  https://www.korea.kr/news/policyNewsView.do?newsId=148959950 */
export const COLONOSCOPY_PLAN = {
  targetYear: 2028,
  minAge: 45,
  maxAge: 74,
  cycleYears: 10,
  announced: '2026-02-25',
  href: 'https://www.korea.kr/news/policyNewsView.do?newsId=148959950',
} as const
