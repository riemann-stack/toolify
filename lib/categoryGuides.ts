// ──────────────────────────────────────────────────────
// lib/categoryGuides.ts — 카테고리 랜딩 페이지 본문(가이드·FAQ)
// CategoryView가 catId로 조회해 그리드 아래에 렌더한다.
// 각 카테고리마다 고유한 소개·활용·신뢰 섹션 + 카테고리별 FAQ.
// 목적: 링크 그리드(doorway) → 실질 콘텐츠 페이지로 전환.
// ──────────────────────────────────────────────────────

import { HOLIDAY_YEAR_MIN, HOLIDAY_YEAR_MAX, HOLIDAY_YEARS, holidaysInYear, isHolidayStr } from './krHolidays'

/* 날짜 허브 FAQ용 — 공휴일 데이터(lib/krHolidays)에 실제로 들어 있는 선거일을 데이터에서 뽑아 문구에 넣는다.
   임기만료 선거일은 「관공서의 공휴일에 관한 규정」 제2조의 공휴일이다.
   2028-04-12(수) 제23대 국회의원선거일: 공직선거법 제34조제1항 — 국회의원선거는 임기만료일(2028-05-29) 전
   50일(04-09 일) 이후 첫 수요일. 이 날이 데이터에 없는 동안은 FAQ가 공백을 밝히고, 데이터에 넣으면 문장에서 빠진다. */
const ELECTION_DAYS_IN_DATA = HOLIDAY_YEARS.flatMap(holidaysInYear).filter(h => h.name.includes('선거'))
const ELECTION_DAYS_TEXT = ELECTION_DAYS_IN_DATA.map(h => {
  const [y, m, d] = h.date.split('-').map(Number)
  return `${y}년 ${m}월 ${d}일(${h.name})`
}).join(', ')
const GE23_MISSING = isHolidayStr('2028-04-12') === null

export interface CategoryFaq {
  q: string
  a: string
}

export interface CategoryGuideSection {
  h: string
  body: string
}

export interface CategoryGuide {
  /** 카테고리 한 단락 소개 (그리드 위 설명보다 길고 구체적) */
  intro: string
  /** 활용 시나리오 + 신뢰/방법론 섹션 */
  sections: CategoryGuideSection[]
  /** 카테고리 단위 FAQ (도메인 맞춤) */
  faqs: CategoryFaq[]
}

/* 허브 FAQ는 그 분야 도구에 대한 질문만 둔다 — 로그인·모바일·무료 같은 사이트 공통 문답을 11개 허브에 복제하지 않는다
   (CLAUDE.md '형식적 FAQ·도구 간 복제 문단 금지'). 개인정보·이용 조건은 홈 FAQ와 개인정보처리방침이 맡는다. */

export const CATEGORY_GUIDES: Record<string, CategoryGuide> = {
  finance: {
    intro:
      '월급·대출·세금·투자·부동산까지, 돈과 관련된 결정을 막연한 어림짐작이 아니라 숫자로 점검하는 도구 모음입니다. 한국 세제와 그해 세율·4대보험 요율을 반영해, 고지서나 통장에 찍힐 값을 로그인 없이 미리 가늠할 수 있습니다.',
    sections: [
      {
        h: '어떤 상황에 무엇을 쓰나요',
        body:
          '받을 돈을 확인할 때는 연봉 실수령액 계산기로 세금·4대보험을 뗀 세후 월급을, 퇴직금 계산기로 퇴직소득세까지 반영한 실수령액을 봅니다. 빌리는 돈은 대출이자 계산기로 매달 상환액과 갈아타기 손익을, DSR·LTV 계산기로 내 한도를 가늠합니다. 세금 신고철에는 종합소득세·부가세·상속증여세 계산기가, 자산을 불릴 때는 복리·월배당·저축액 계산기가, 내 집 마련에는 청약 가점·경매 비용·부동산 수익률 계산기가 길잡이가 됩니다.',
      },
      {
        h: '숫자의 근거',
        body:
          '세율·공제 한도·요율은 국세청·고용노동부·국민연금공단·금융위원회 등이 공개한 고시와 법령을 근거로 하고, 법정 수치를 쓰는 도구에는 적용 기준과 출처를 적습니다. 연봉 실수령액·4대보험처럼 법정 수치로 계산하는 핵심 도구는 기준값 테스트로 검산하며, 계산식과 한계(추정 범위, 예외)도 숨기지 않고 안내합니다. 다만 본 도구는 참고용이며 개인 맞춤 세무·투자 자문이 아니므로, 실제 신고·거래 전에는 홈택스나 금융기관에서 최종 확인하시길 권합니다.',
      },
    ],
    faqs: [
      {
        q: '계산 결과가 실제 고지서·통장과 다를 수 있나요?',
        a: '네, 다소 차이가 날 수 있습니다. 간이세액표·평균 요율·표준 공제를 기준으로 한 추정이기 때문입니다. 부양가족·비과세 항목·회사 규정에 따라 실제 금액은 달라지므로, 정확한 값은 국세청 홈택스나 급여 담당·금융기관에서 확인하세요.',
      },
      {
        q: '어떤 연도 기준으로 계산하나요?',
        a: '그해 세율·요율을 반영하는 것을 원칙으로 하며(4대보험 요율·최저시급처럼 1월 1일에 바뀌는 값은 그날 새해 값으로 넘어갑니다), 법정 수치를 쓰는 도구에는 적용 기준을 함께 표기합니다. 세법·금리는 자주 바뀌므로 표기된 기준 연도를 함께 확인해 주세요.',
      },
    ],
  },

  health: {
    intro:
      'BMI·기초대사량부터 임신 주수, 카페인 잔존량, 수면 부채까지 — 몸과 컨디션을 수치로 가늠하는 도구 모음입니다. 미국 해군 체지방 공식, Mifflin-St Jeor 기초대사량식처럼 널리 검증된 공식을 사용해 일관된 추정값을 제공합니다.',
    sections: [
      {
        h: '어떤 상황에 무엇을 쓰나요',
        body:
          '체형을 점검할 때는 BMI·체지방률 계산기, 다이어트 계획에는 기초대사량과 체중 감량 기간 계산기를 씁니다. 여성 건강에는 임신 주수·생리주기 계산기가, 일상 컨디션 관리에는 카페인 잔존량 트래커와 수면 부채 트래커가 도움이 됩니다. 음주 후에는 혈중알코올 계산기로 운전 가능 시각을 가늠할 수 있습니다.',
      },
      {
        h: '건강 정보를 다루는 원칙',
        body:
          '모든 계산은 일반적인 공식에 따른 추정이며 의학적 진단이 아닙니다. 같은 키·몸무게라도 근육량·체질에 따라 실제 값은 다를 수 있습니다. 증상이 있거나 치료가 필요한 상황이라면 반드시 의료 전문가와 상담하세요. 사용한 공식의 출처는 각 도구에 표기합니다.',
      },
    ],
    faqs: [
      {
        q: '계산 결과를 의학적 판단 근거로 써도 되나요?',
        a: '아니요. 일반인을 위한 참고용 추정값이며 진단·처방을 대체하지 않습니다. 건강 이상이 의심되면 병원·약국 등 전문가와 상담하세요.',
      },
      {
        q: '어떤 공식을 사용하나요?',
        a: 'BMI는 표준 체질량지수, 기초대사량은 Mifflin-St Jeor, 체지방률은 미국 해군 방식 등 학계·기관에서 널리 쓰는 공식을 사용하며 각 도구 본문에 출처를 밝힙니다.',
      },
    ],
  },

  cooking: {
    intro:
      '레시피 비율, 해동 시간, 발효 일정, 보관 기한처럼 주방에서 자주 막히는 계산을 자동화한 도구 모음입니다. 인분만 바꿔도 모든 재료가 비례로 환산되고, 식품 안전과 직결되는 해동·보관 기준까지 함께 안내합니다.',
    sections: [
      {
        h: '어떤 상황에 무엇을 쓰나요',
        body:
          '양을 맞출 때는 레시피 비율·1인분 분량 계산기, 조리 타이밍에는 해동 시간·전자레인지 출력 환산기, 계란 삶는 시간 계산기를 씁니다. 베이킹에는 사워도우·베이커 퍼센트·제빵 타임라인 계산기가, 살림에는 식재료 보관·대체 계산기가 유용합니다. 김장·명절 상차림 계산기는 가족 수만 넣으면 품목 수량과 비용까지 한 번에 정리해 줍니다.',
      },
      {
        h: '식품 안전을 우선합니다',
        body:
          '해동·보관 기한은 식품의약품안전처 등의 일반 안전 가이드를 참고했지만, 실제 보관 환경(냉장고 온도, 포장 상태)에 따라 차이가 큽니다. 표시된 기한은 보수적으로 보고, 색·냄새가 이상하면 기한과 무관하게 폐기하는 것이 안전합니다. 위험한 화학물질 혼합이나 잘못된 조리로 이어질 수 있는 안내는 하지 않습니다.',
      },
    ],
    faqs: [
      {
        q: '표시된 보관 기한이 지나면 바로 버려야 하나요?',
        a: '기한은 일반 기준에 따른 권장값입니다. 보관 상태가 좋았다면 더 갈 수도, 나빴다면 더 빨리 상할 수도 있습니다. 색·냄새·질감이 평소와 다르면 기한과 상관없이 폐기하세요.',
      },
      {
        q: '한국 식재료·계량 단위도 반영하나요?',
        a: '네. 큰술·작은술 같은 한국 계량 단위와 두부 모, 라면 봉지처럼 한국에서 자주 쓰는 단위를 함께 다루며, 명절·김장 등 한국 상황에 맞춘 도구를 제공합니다.',
      },
    ],
  },

  life: {
    intro:
      '로또·사다리·더치페이부터 띠·별자리, 해외여행 예산까지 — 일상의 소소한 결정과 재미를 돕는 도구 모음입니다. 모임 자리에서, 여행을 준비하며, 정산할 때 바로 꺼내 쓸 수 있도록 만들었습니다.',
    sections: [
      {
        h: '어떤 상황에 무엇을 쓰나요',
        body:
          '뽑기·내기에는 로또 번호 생성기·랜덤 추첨기·사다리타기, 정산에는 더치페이·관부가세 계산기가 제격입니다. 가벼운 재미로는 띠·별자리 계산기와 드레이크 방정식이, 여행 준비에는 여행 팁·예산·짐·관세 계산기가, 집중에는 뽀모도로 타이머가 함께합니다.',
      },
      {
        h: '재미는 재미답게, 안전은 분명하게',
        body:
          '로또·랜덤 도구는 오락용이며 당첨이나 특정 결과를 보장하지 않습니다. 여행 예산·팁은 도시별 평균에 기반한 추정으로 실제 물가와 다를 수 있습니다. 상황별 청소 도구처럼 안전이 걸린 주제에서는 락스와 산성 세제 혼합 금지 같은 위험 경고를 분명히 표시합니다.',
      },
    ],
    faqs: [
      {
        q: '로또·랜덤 도구가 당첨 확률을 높여 주나요?',
        a: '아니요. 순수하게 오락·편의용입니다. 어떤 생성 방식도 당첨을 보장하지 않으며, 복권은 확률 게임임을 기억하고 즐기는 선에서 이용하세요.',
      },
      {
        q: '여행 예산·팁 금액은 어디에 근거하나요?',
        a: '도시·국가별 평균 물가와 일반적인 팁 관행을 기준으로 한 추정입니다. 환율·시즌·개인 소비 성향에 따라 실제 지출은 달라질 수 있으니 참고 출발점으로 활용하세요.',
      },
    ],
  },

  sports: {
    intro:
      '골프 스코어·핸디캡, 러닝 페이스, 근력 운동 1RM처럼 운동 기록과 강도를 수치로 관리하는 도구 모음입니다. LSD·인터벌·1RM 같은 트레이닝 현장에서 검증된 공식을 바탕으로 합니다.',
    sections: [
      {
        h: '어떤 상황에 무엇을 쓰나요',
        body:
          '골프에서는 스코어·핸디캡 계산기로 라운드 결과를 정리하고, 러닝에서는 페이스·LSD·인터벌 트레이닝 계산기로 목표 시간과 훈련 강도를 잡습니다. 웨이트 트레이닝에서는 1RM(최대 중량) 계산기로 안전한 세트 무게를 설정할 수 있습니다.',
      },
      {
        h: '운동 강도는 안전 범위에서',
        body:
          '제공하는 값은 일반적인 트레이닝 공식에 따른 추정으로, 개인의 체력·부상 이력·컨디션을 대신 판단하지 못합니다. 특히 1RM 측정이나 고강도 인터벌은 부상 위험이 있으므로 충분한 준비운동과 함께, 초보자는 전문가 지도 아래 진행하세요.',
      },
    ],
    faqs: [
      {
        q: '1RM 계산값으로 바로 최대 중량에 도전해도 되나요?',
        a: '권장하지 않습니다. 공식으로 추정한 값은 출발점일 뿐이며, 실제 최대 중량 시도는 부상 위험이 큽니다. 보조자와 함께 점진적으로 늘리고, 통증이 있으면 즉시 멈추세요.',
      },
      {
        q: '어떤 트레이닝 공식을 쓰나요?',
        a: '러닝 페이스·LSD, 인터벌 구간, 1RM 환산 등 코칭 현장과 문헌에서 널리 쓰이는 공식을 사용하며 각 도구에 설명을 덧붙입니다.',
      },
    ],
  },

  interior: {
    intro:
      '평수 환산, 도배·페인트 양, 가구 배치처럼 집을 꾸미고 관리할 때 필요한 양과 비용을 미리 계산하는 도구 모음입니다. 자재 낭비와 예상 밖 추가 비용을 줄이는 데 초점을 맞췄습니다.',
    sections: [
      {
        h: '어떤 상황에 무엇을 쓰나요',
        body:
          '집 크기를 가늠할 때는 평↔제곱미터 환산을, 인테리어 시공 전에는 도배·페인트 필요량 계산으로 자재를 준비합니다. 공간 배치를 구상할 때도 면적·치수 도구가 기준점이 되어 줍니다.',
      },
      {
        h: '실측과 견적을 함께',
        body:
          '자재량은 일반적인 기준에 여유분을 더한 추정입니다. 벽 상태, 무늬 맞춤, 시공 손실에 따라 실제 필요량은 달라지므로, 구매 전 실측과 시공사 견적을 함께 확인하고 약간의 여유분을 두는 것을 권합니다.',
      },
    ],
    faqs: [
      {
        q: '계산한 자재량만큼만 사면 되나요?',
        a: '여유분을 더해 두세요. 무늬 맞춤·재단 손실·부분 보수 때문에 실제로는 추정량보다 더 필요한 경우가 많습니다. 도구는 여유분을 포함한 권장값을 안내하지만, 시공 방식에 따라 조정이 필요합니다.',
      },
      {
        q: '평과 제곱미터는 어떻게 환산하나요?',
        a: '1평은 약 3.3058㎡입니다. 본 도구는 이 표준 계수로 환산하며, 분양 면적·전용 면적 등 표기 기준이 다를 수 있으니 계약서상 면적도 함께 확인하세요.',
      },
    ],
  },

  unit: {
    intro:
      '길이·넓이·무게·온도·데이터·속도 등 단위 사이 변환을 표준 환산 계수로 처리하는 도구 모음입니다. 국제 표준 단위는 물론, 한국에서 자주 쓰는 평·돈·근 같은 전통 단위까지 함께 다룹니다.',
    sections: [
      {
        h: '어떤 상황에 무엇을 쓰나요',
        body:
          '부동산·인테리어에서는 평↔제곱미터 면적 변환, 요리·쇼핑에서는 무게·부피 변환, 해외 자료를 볼 때는 길이·온도·속도 변환이 자주 필요합니다. 데이터 용량이나 각도처럼 일상에서 헷갈리기 쉬운 단위도 한 번에 환산합니다.',
      },
      {
        h: '변환 정확도에 대하여',
        body:
          '모든 환산은 국제적으로 합의된 표준 계수를 사용합니다. 다만 평·돈·근 같은 전통 단위는 관용적으로 통용되는 기준을 따르며, 귀금속 거래처럼 정밀도가 중요한 경우에는 거래처의 공식 기준도 함께 확인하시는 것이 좋습니다.',
      },
    ],
    faqs: [
      {
        q: '전통 단위(평·돈·근)는 어떤 기준으로 환산하나요?',
        a: '1평 ≈ 3.3058㎡, 1돈 = 3.75g, 1근은 용도에 따라 600g(고기) 또는 375g(채소 등)으로 통용됩니다. 본 도구는 일반적으로 통용되는 기준을 사용하되, 거래 시에는 상대방 기준을 함께 확인하세요.',
      },
      {
        q: '소수점까지 정확하게 나오나요?',
        a: '표준 계수로 계산하며 필요한 자릿수까지 표시합니다. 다만 화면 표시 과정에서 반올림이 적용될 수 있으니, 매우 정밀한 값이 필요하면 표시 자릿수를 함께 고려하세요.',
      },
    ],
  },

  date: {
    intro:
      'D-day, 만 나이, 영업일, 쉥겐 체류 한도처럼 날짜와 기간을 세는 도구 모음입니다. 윤년·공휴일·시차까지 반영해 손으로 세다 틀리기 쉬운 계산을 대신합니다.',
    sections: [
      {
        h: '어떤 상황에 무엇을 쓰나요',
        body:
          '기념일·시험까지 남은 날은 D-day 계산기로, 정확한 나이는 만 나이 계산기로 확인합니다. 계약 기한처럼 공휴일을 빼고 세야 할 때는 D-day 계산기의 영업일 계산이, 유럽 여행을 준비할 때는 쉥겐 90/180일 체류 한도 계산기가 특히 유용합니다.',
      },
      {
        h: '법적 기간은 기관 기준과 함께',
        body:
          '공휴일과 윤년을 반영해 일수를 계산하지만, 비자·계약·세무처럼 법적 효력이 있는 기간은 관할 기관의 산정 방식이 우선합니다. 중요한 기한은 본 도구로 가늠한 뒤 해당 기관의 공식 안내로 한 번 더 확인하세요.',
      },
    ],
    faqs: [
      {
        q: '만 나이는 어떤 기준인가요?',
        a: '2023년 6월부터 한국도 법적·행정상 만 나이로 통일되었습니다. 본 도구는 생일 경과 여부를 반영한 만 나이를 계산합니다.',
      },
      {
        q: '쉥겐 체류 한도는 어떻게 계산하나요?',
        a: '임의의 180일 안에서 체류일이 90일을 넘지 않아야 한다는 규정을 반영해, 과거 출입국 기록을 바탕으로 남은 체류 가능일을 계산합니다. 실제 입국 심사는 국경 당국 판단이 우선이니 여유를 두세요.',
      },
      {
        q: '영업일·연휴 계산에는 몇 년 치 공휴일이 들어 있나요?',
        a: `D-day 계산기의 영업일 계산과 징검다리 연휴 플래너는 같은 공휴일 데이터(${HOLIDAY_YEAR_MIN}~${HOLIDAY_YEAR_MAX}년)를 씁니다. 설·추석 연휴와 대체공휴일까지 날짜별로 들어 있지만, 정부가 그때그때 지정하는 임시공휴일은 없고, 선거일은 ${ELECTION_DAYS_TEXT}만 들어 있습니다${GE23_MISSING ? '(2028년 4월 12일 국회의원선거일 등 그 뒤 선거일은 아직 없음)' : ''}. 이런 날은 따로 빼고 보세요. 연휴 플래너는 이 범위 안의 연도만 고를 수 있고, D-day 계산기에서 범위 밖의 해를 넣으면 공휴일을 빼지 못해 영업일이 평일 수와 같게 나오며 화면에 그 사실을 알려 줍니다.`,
      },
    ],
  },

  art: {
    intro:
      '색상 변환·팔레트, 모스부호, 비율처럼 창작과 디자인에 쓰는 변환·생성 도구 모음입니다. 디자이너와 메이커, 취미로 창작을 즐기는 분들이 작업 중 빠르게 꺼내 쓸 수 있도록 만들었습니다.',
    sections: [
      {
        h: '어떤 상황에 무엇을 쓰나요',
        body:
          '디자인 작업에서는 색상 코드 변환과 팔레트 도구로 HEX·RGB·HSL을 오가고, 통신·교육에서는 모스부호 변환기로 메시지를 부호로 바꿉니다. 화면·인쇄 비율을 맞출 때도 변환 도구가 기준을 잡아 줍니다.',
      },
      {
        h: '표시 환경에 따른 차이',
        body:
          '색상은 표준 색공간을 기준으로 변환하지만, 모니터·프린터·조명에 따라 실제로 보이는 색은 달라질 수 있습니다. 모스부호는 국제 표준 부호표를 따릅니다. 생성·변환 결과물의 활용 시 저작권·라이선스는 사용자가 확인해 주세요.',
      },
    ],
    faqs: [
      {
        q: '화면에서 본 색이 인쇄물과 다른 이유는 무엇인가요?',
        a: '화면은 빛(RGB), 인쇄는 잉크(CMYK)로 색을 표현하고 모니터·프린터마다 보정이 달라, 같은 색 코드라도 결과가 다를 수 있습니다. 정확한 인쇄색이 필요하면 색상 시안(컬러칩) 확인을 권합니다.',
      },
      {
        q: '모스부호는 어떤 표준을 쓰나요?',
        a: '국제 모스부호(International Morse Code) 표를 기준으로 알파벳·숫자·기호를 변환합니다.',
      },
    ],
  },

  edu: {
    intro:
      '과학 단위, 유효숫자, 우주 달력, 인지 테스트처럼 배우고 가르칠 때 쓰는 학습 도구 모음입니다. 학생과 교사, 과학을 좋아하는 분들이 개념을 직관적으로 다룰 수 있도록 구성했습니다.',
    sections: [
      {
        h: '어떤 상황에 무엇을 쓰나요',
        body:
          '이공계 학습에서는 유효숫자·과학적 표기 계산기로 실험값과 단위를 정리하고, 천문에서는 우주 달력·행성 비교 도구로 거대한 시간과 거리를 체감합니다. 회로 시뮬레이터·인지 테스트처럼 직접 조작하며 배우는 도구도 함께 제공합니다.',
      },
      {
        h: '교육 보조 도구로서',
        body:
          '교과·표준 정의에 기반하지만, 학습을 돕는 보조 도구이며 시험의 정답이나 교과서를 대체하지 않습니다. 개념을 빠르게 확인하고 흥미를 붙이는 용도로 활용하고, 평가·과제에는 공식 자료를 함께 참고하세요.',
      },
    ],
    faqs: [
      {
        q: '시험 답안 작성에 그대로 써도 되나요?',
        a: '개념 이해와 검산을 돕는 보조용으로 권장합니다. 유효숫자·단위 표기 규칙은 출제 기준에 따라 다를 수 있으니, 평가에는 교과서·강의 기준을 우선하세요.',
      },
      {
        q: '어떤 정의·표준을 따르나요?',
        a: 'SI 단위계와 교과 표준 정의를 기준으로 하며, 천문 데이터 등은 공개된 과학 자료를 참고합니다. 도구별로 근거를 본문에 표기합니다.',
      },
    ],
  },

  dev: {
    intro:
      '진법 변환, 인코딩, 정규식, 타임스탬프처럼 개발 중 자주 찾는 변환·검사 도구 모음입니다. 변환·검사 도구는 브라우저 안에서만 처리해 코드나 데이터가 외부 서버로 나가지 않습니다. 외부 조회가 본질인 OG 미리보기·인터넷 회선 진단만 예외입니다.',
    sections: [
      {
        h: '어떤 상황에 무엇을 쓰나요',
        body:
          '디버깅 중에는 진법·비트 변환과 타임스탬프 변환으로 값을 빠르게 확인하고, 데이터 처리에는 Base64·URL·JSON 변환과 정규식 테스트 도구를 씁니다. 짧은 변환 한 번을 위해 무거운 환경을 켤 필요 없이 브라우저에서 바로 끝낼 수 있습니다.',
      },
      {
        h: '데이터는 기기 밖으로 나가지 않습니다',
        body:
          'JSON·Base64·해시·JWT·정규식 같은 변환·검사 도구에 입력한 문자열과 코드는 브라우저에서만 처리되며 서버로 전송·저장되지 않습니다. 그래서 토큰·로그처럼 민감한 데이터도 비교적 안전하게 다룰 수 있습니다. 예외는 두 가지입니다. OG 미리보기는 입력한 공개 URL의 메타 태그를 서버가 대신 가져오고, 인터넷 회선 진단은 측정용 요청을 외부로 보냅니다. 공용 PC에서는 화면·클립보드에 남은 값에도 유의하세요.',
      },
    ],
    faqs: [
      {
        q: '입력한 코드나 데이터가 서버로 전송되나요?',
        a: '변환·검사 도구는 전적으로 브라우저 안에서 수행되며 입력값은 외부로 전송·저장되지 않습니다. 다만 OG 미리보기는 입력한 공개 URL을 서버가 대신 조회하고, 인터넷 회선 진단은 측정용 요청을 외부 사이트로 보냅니다. 자세한 내용은 개인정보처리방침에 있습니다.',
      },
      {
        q: '표준 알고리즘을 따르나요?',
        a: 'Base64·URL 인코딩, 해시, 정규식 등은 표준 사양을 따릅니다. 다만 브라우저 환경 특성상 매우 큰 입력은 처리 속도가 느려질 수 있습니다.',
      },
    ],
  },
}

// ──────────────────────────────────────────────────────
// 허브(분야 페이지) 구조 데이터 — CategoryView가 사용 (스펙 §10.19 · UX 감사 §5-3 Phase A, URL 변경 0)
//   h1 / guideTitle : 허브 H1 · 본문 시트 제목
//   groups          : 하위 분류(섹션 + sticky 칩). 여기 없는 도구는 Tool.group → 그래도 없으면 '그 밖의 도구'로 자동 수용
//                     (통폐합·신규 도구가 생겨도 허브에서 링크가 빠지지 않게)
//   picks           : 편집 선정 대표 도구 — 조회 순위(GA)가 3개 미만인 분야의 TOP3 보충용. 라벨로 구분 표기
//   situations      : 본문 시트 '이런 상황이라면 이 계산기' 표 (first = 먼저 볼 도구, next = 이어서)
// ──────────────────────────────────────────────────────

export interface CategoryGroupDef {
  name: string
  /** 한 줄 설명 (섹션 제목 아래) */
  blurb: string
  hrefs: string[]
}

export interface CategorySituation {
  when: string
  first: string[]
  next?: string[]
}

export interface CategoryHub {
  h1: string
  guideTitle: string
  groups: CategoryGroupDef[]
  picks: string[]
  situations: CategorySituation[]
}

/** 'finance', 'salary', 'loan' → ['/tools/finance/salary', '/tools/finance/loan'] */
const t = (cat: string, ...slugs: string[]) => slugs.map((s) => `/tools/${cat}/${s}`)

export const CATEGORY_HUBS: Record<string, CategoryHub> = {
  finance: {
    h1: '금융·재테크 계산기',
    guideTitle: '금융 계산기, 이렇게 고르세요',
    groups: [
      { name: '급여·4대보험', blurb: '받는 돈을 확인할 때 — 월급, 4대보험, 알바 주휴수당, 연차, 퇴직금, 실업급여, 연금', hrefs: t('finance', 'salary', '4-insurance', 'hourly-pay', 'annual-leave', 'severance', 'unemployment-benefit', 'national-pension') },
      { name: '세금', blurb: '신고 전에 미리 가늠하는 세금 — 연말정산, 종합소득세, 부가세, 양도·보유·상속세', hrefs: t('finance', 'year-end-tax', 'freelance-tax', 'vat', 'capital-gains-tax', 'property-holding-tax', 'inheritance', 'car-tax') },
      { name: '대출·부동산', blurb: '빌리고 사는 결정 — 대출 한도와 상환액, 취득세·중개보수, 전월세 비교, 청약, 경매', hrefs: t('finance', 'loan', 'dsr', 'acquisition-tax', 'brokerage-fee', 'rent-jeonse', 'housing-score', 'real-estate', 'auction') },
      { name: '투자·저축', blurb: '돈을 불리는 계산 — 예·적금 이자, 복리, 배당, 주식, 공모주, 금', hrefs: t('finance', 'deposit-interest', 'compound', 'savings', 'dividend', 'stock', 'ipo-deposit', 'installment', 'gold-converter', 'wealth-rank', 'historical-money') },
      { name: '자동차·가게', blurb: '생활 속 사업·유지비 — 자동차 1년 비용, 교통 과태료·범칙금·벌점, 음식점 원가율, 상가 임대료 인상 상한', hrefs: t('finance', 'car-cost', 'traffic-fine', 'cost-rate', 'commercial-lease') },
    ],
    picks: t('finance', 'salary', 'loan', 'severance'),
    situations: [
      { when: '이직·연봉 협상', first: t('finance', 'salary'), next: t('finance', '4-insurance') },
      { when: '퇴사', first: t('finance', 'severance'), next: t('finance', 'unemployment-benefit', 'annual-leave') },
      { when: '내 집 마련', first: t('finance', 'dsr'), next: t('finance', 'acquisition-tax', 'brokerage-fee', 'loan') },
      { when: '연초 세금 정리', first: t('finance', 'year-end-tax'), next: t('finance', 'freelance-tax') },
      { when: '목돈 모으기', first: t('finance', 'deposit-interest'), next: t('finance', 'compound', 'dividend') },
    ],
  },
  health: {
    h1: '건강·웰빙 계산기',
    guideTitle: '건강 계산기, 이렇게 쓰세요',
    groups: [
      { name: '체중·영양', blurb: '체형 점검과 식단 계획 — 비만도, 기초대사량, 감량 기간, 영양제', hrefs: t('health', 'bmi', 'bmr', 'weightloss', 'supplement') },
      { name: '혈당·검진', blurb: '검진을 챙기고 결과지를 읽을 때 — 건강검진·암검진 대상, 당화혈색소, 식품 당부하', hrefs: t('health', 'health-checkup', 'hba1c', 'glycemic-load') },
      { name: '여성·임신·자녀', blurb: '주기와 임신, 아이 성장 — 배란일, 임신 주수, 예상 키', hrefs: t('health', 'cycle', 'pregnancy', 'child-height') },
      { name: '생활 건강', blurb: '매일의 컨디션 — 알코올 분해, 카페인, 수면 부채, 자외선, 폭염 수분', hrefs: t('health', 'blood-alcohol', 'caffeine', 'sleep-debt', 'uv-protection', 'heat-hydration') },
      { name: '반려동물', blurb: '강아지·고양이 나이와 사료량, 예방접종 일정, 먹으면 위험한 음식', hrefs: t('health', 'pet', 'pet-vaccine', 'dog-toxic-food') },
    ],
    picks: t('health', 'bmi', 'bmr', 'pregnancy'),
    situations: [
      { when: '다이어트 시작', first: t('health', 'bmi'), next: t('health', 'bmr', 'weightloss') },
      { when: '임신 준비·임신 중', first: t('health', 'cycle'), next: t('health', 'pregnancy') },
      { when: '건강검진 결과 확인', first: t('health', 'hba1c'), next: t('health', 'glycemic-load') },
      { when: '술자리 다음 날', first: t('health', 'blood-alcohol'), next: t('health', 'sleep-debt') },
      { when: '폭염 속 야외 활동', first: t('health', 'heat-hydration'), next: t('health', 'uv-protection') },
    ],
  },
  cooking: {
    h1: '요리·식품 계산기',
    guideTitle: '요리 계산기, 이렇게 쓰세요',
    groups: [
      { name: '매일 요리', blurb: '양과 시간 맞추기 — 레시피 배율, 해동, 전자레인지, 계란, 라면', hrefs: t('cooking', 'recipe', 'serving', 'substitute', 'thawing', 'microwave', 'egg-timer', 'frying', 'ramen') },
      { name: '베이킹', blurb: '빵과 과자 — 베이커 퍼센트, 제빵 일정, 사워도우, 팬 호수', hrefs: t('cooking', 'baker-percent', 'baking-schedule', 'baking-recipe', 'sourdough') },
      { name: '커피·차', blurb: '추출 비율·온도·시간', hrefs: t('cooking', 'brew', 'tea') },
      { name: '보관·제철·명절', blurb: '식재료 보관 기한, 과일청, 김장, 차례상, 견과류', hrefs: t('cooking', 'food-storage', 'fruit-syrup', 'kimjang', 'holiday-table', 'nuts') },
      { name: '이유식·수유', blurb: '배죽 물양과 한 끼 양, 분유 하루 수유량', hrefs: t('cooking', 'baby-porridge', 'formula-feeding') },
    ],
    picks: t('cooking', 'recipe', 'baker-percent', 'microwave'),
    situations: [
      { when: '레시피 양 바꾸기', first: t('cooking', 'recipe'), next: t('cooking', 'serving', 'substitute') },
      { when: '홈베이킹', first: t('cooking', 'baker-percent'), next: t('cooking', 'baking-schedule', 'sourdough') },
      { when: '냉동 식재료 쓰기', first: t('cooking', 'thawing'), next: t('cooking', 'food-storage', 'microwave') },
      { when: '명절·김장 준비', first: t('cooking', 'holiday-table'), next: t('cooking', 'kimjang') },
      { when: '집에서 커피·차', first: t('cooking', 'brew'), next: t('cooking', 'tea') },
    ],
  },
  life: {
    h1: '생활 계산기',
    guideTitle: '생활 계산기, 이렇게 쓰세요',
    groups: [
      { name: '정산·경조사', blurb: '모임 비용 나누기, 축의금·부의금, 가족 호칭·가계도', hrefs: t('life', 'dutch', 'gift-money', 'kinship', 'family-tree') },
      { name: '여행·쇼핑', blurb: '여행 예산·팁·짐, 직구 관부가세, 단가 비교, 배상액', hrefs: t('life', 'travel-budget', 'travel-tip', 'packing', 'customs', 'unit-price', 'residual-value') },
      { name: '살림·생활', blurb: '빨래 건조, 청소 세제 희석, 집중 타이머, 차대번호', hrefs: t('life', 'laundry-dry', 'cleaning', 'pomodoro', 'vin-decoder') },
      { name: '뽑기·운세', blurb: '추첨과 재미 — 로또 번호, 랜덤 추첨, 사다리, 띠·별자리', hrefs: t('life', 'lotto', 'random', 'ladder', 'zodiac') },
      { name: '나는 상위 몇 %?', blurb: '공식 통계로 보는 키·몸무게·결혼 나이·출근 시간 백분위', hrefs: t('life', 'height-rank', 'weight-rank', 'marriage-age', 'commute-time') },
      { name: '재미·교양', blurb: '술 도수, 확률·과학 실험', hrefs: t('life', 'alcohol', 'monty-hall', 'drake') },
    ],
    picks: t('life', 'dutch', 'unit-price', 'gift-money'),
    situations: [
      { when: '모임·회식 정산', first: t('life', 'dutch'), next: t('life', 'alcohol') },
      { when: '결혼식·장례식', first: t('life', 'gift-money'), next: t('life', 'kinship') },
      { when: '해외여행 준비', first: t('life', 'travel-budget'), next: t('life', 'packing', 'travel-tip') },
      { when: '장보기·해외 직구', first: t('life', 'unit-price'), next: t('life', 'customs') },
      { when: '대청소', first: t('life', 'cleaning'), next: t('life', 'laundry-dry') },
    ],
  },
  sports: {
    h1: '스포츠 계산기',
    guideTitle: '운동 계산기, 이렇게 쓰세요',
    groups: [
      { name: '러닝·마라톤', blurb: '페이스, 기록 예측, 훈련 강도, 보급', hrefs: t('sports', 'pace', 'race-predictor', 'interval-training', 'buildup', 'vo2max', 'carb-loading', 'shoe-mileage') },
      { name: '헬스·근력', blurb: '최대 중량, 파워리프팅 점수, 체력 백분위, 하이록스, 체급 감량', hrefs: t('sports', 'one-rm', 'strength-level', 'fitness-rank', 'hyrox', 'fight-weight') },
      { name: '골프', blurb: '핸디캡, 비용, 비거리, 파크골프, 그립', hrefs: t('sports', 'golf-handicap', 'golf-cost', 'golf-distance', 'park-golf', 'grip-size') },
      { name: '구기·리그', blurb: '타율·OPS, 승점과 순위 경우의 수, 포메이션', hrefs: t('sports', 'baseball-stats', 'league-scenarios', 'formation') },
      { name: '아웃도어·수영·사이클', blurb: '등산 시간, 클라이밍 등급, 수영 페이스, 파워존', hrefs: t('sports', 'hiking-time', 'climbing-grade', 'swim-pace', 'ftp-zones') },
    ],
    picks: t('sports', 'pace', 'one-rm', 'golf-handicap'),
    situations: [
      { when: '첫 마라톤 준비', first: t('sports', 'race-predictor'), next: t('sports', 'pace', 'interval-training', 'carb-loading') },
      { when: '웨이트 트레이닝', first: t('sports', 'one-rm'), next: t('sports', 'strength-level') },
      { when: '골프 라운드', first: t('sports', 'golf-handicap'), next: t('sports', 'golf-cost', 'golf-distance') },
      { when: '주말 산행', first: t('sports', 'hiking-time') },
      { when: '리그 막바지 순위 싸움', first: t('sports', 'league-scenarios') },
    ],
  },
  interior: {
    h1: '주거·인테리어 계산기',
    guideTitle: '주거·인테리어 계산기, 이렇게 쓰세요',
    groups: [
      { name: '인테리어 자재', blurb: '면적 실측과 자재 물량 — 도배, 페인트, 바닥재, 몰딩, 커튼, 지붕', hrefs: t('interior', 'room-area', 'wallpaper', 'paint', 'flooring', 'molding', 'curtain-blind', 'roof') },
      { name: '냉난방·공기·조명', blurb: '에어컨 평형, 제습기 용량, 환기량, 조명 밝기', hrefs: t('interior', 'ac-capacity', 'dehumidifier', 'ventilation', 'lighting') },
      { name: '공구·자재·전기', blurb: '나사·볼트 규격, 배관, 전선 굵기, 철근 중량', hrefs: t('interior', 'screw', 'pipe', 'wire', 'rebar') },
    ],
    picks: t('interior', 'room-area', 'wallpaper', 'ac-capacity'),
    situations: [
      { when: '이사 전 셀프 시공', first: t('interior', 'room-area'), next: t('interior', 'wallpaper', 'paint', 'flooring') },
      { when: '여름 냉방·장마', first: t('interior', 'ac-capacity'), next: t('interior', 'dehumidifier') },
      { when: '조명 교체', first: t('interior', 'lighting'), next: t('interior', 'wire') },
      { when: '가구 조립·수리', first: t('interior', 'screw') },
    ],
  },
  unit: {
    h1: '단위 변환기 모음',
    guideTitle: '단위 변환기, 이렇게 쓰세요',
    groups: [
      { name: '일상 변환', blurb: '길이·무게·온도, 평수, 옷·신발 사이즈, 배터리 용량', hrefs: t('unit', 'converter', 'area', 'size', 'battery') },
      { name: '자동차', blurb: '연비, 타이어 공기압·규격, 썬팅 투과율', hrefs: t('unit', 'fuel-economy', 'tire-pressure', 'window-tint') },
      { name: '공학·과학', blurb: '경도, 점도, 방사선, 양조 도수·당도', hrefs: t('unit', 'hardness', 'viscosity', 'radiation', 'brewing') },
    ],
    picks: t('unit', 'area', 'converter', 'size'),
    situations: [
      { when: '아파트 면적 확인', first: t('unit', 'area') },
      { when: '해외 직구 사이즈', first: t('unit', 'size') },
      { when: '차량 점검', first: t('unit', 'tire-pressure'), next: t('unit', 'fuel-economy', 'window-tint') },
      { when: '비행기 보조배터리', first: t('unit', 'battery') },
    ],
  },
  date: {
    h1: '날짜·시간 계산기',
    guideTitle: '날짜 계산기, 이렇게 쓰세요',
    groups: [
      { name: '날짜 계산', blurb: '만 나이·기대수명, D-day, 전역일', hrefs: t('date', 'age', 'dday', 'military') },
      { name: '달력·연휴', blurb: '연차 붙이기, 양력·음력, 연호', hrefs: t('date', 'holiday-bridge', 'lunar', 'history-era') },
      { name: '시간·시차', blurb: '서버 시간, 세계 시간대, 시차 적응, 쉥겐 체류일', hrefs: t('date', 'server-time', 'timezone', 'jet-lag', 'schengen') },
    ],
    picks: t('date', 'age', 'dday', 'holiday-bridge'),
    situations: [
      { when: '연차 계획', first: t('date', 'holiday-bridge') },
      { when: '기념일·시험 준비', first: t('date', 'dday'), next: t('date', 'age') },
      { when: '해외 출장·여행', first: t('date', 'timezone'), next: t('date', 'jet-lag', 'schengen') },
      { when: '티켓팅·수강신청', first: t('date', 'server-time') },
    ],
  },
  art: {
    h1: '예술·창작 도구',
    guideTitle: '창작 도구, 이렇게 쓰세요',
    groups: [
      { name: '음악', blurb: '음역대, 카포, 코드, 스케일, 템포, 주파수', hrefs: t('art', 'vocal-range', 'capo', 'chord', 'scale', 'tap-tempo', 'frequency') },
      { name: '디자인·색', blurb: '색상 코드, 그라디언트, 황금 비율, 물감 혼합', hrefs: t('art', 'color', 'gradient-generator', 'golden-ratio', 'paint-mix') },
      { name: '사진·인쇄', blurb: '노출, 화각, 인쇄 해상도', hrefs: t('art', 'exposure', 'fov', 'print-resolution') },
      { name: '글쓰기·공예', blurb: '글자수, 더미 텍스트, 모스 부호, 이집트 상형문자 이름, 뜨개 게이지', hrefs: t('art', 'charcount', 'lorem', 'morse-code', 'hieroglyph', 'knit-gauge') },
    ],
    picks: t('art', 'charcount', 'color', 'chord'),
    situations: [
      { when: '노래 키 맞추기', first: t('art', 'vocal-range'), next: t('art', 'capo', 'chord') },
      { when: '디자인 색 정하기', first: t('art', 'color'), next: t('art', 'gradient-generator') },
      { when: '자기소개서·원고', first: t('art', 'charcount') },
      { when: '사진 촬영', first: t('art', 'exposure'), next: t('art', 'fov') },
      { when: '사진 인화·인쇄', first: t('art', 'print-resolution') },
    ],
  },
  edu: {
    h1: '교육·학습 도구',
    guideTitle: '학습 도구, 이렇게 쓰세요',
    groups: [
      { name: '시험·공부', blurb: '내신 5등급, 학점 환산, 복습 간격, 인지 테스트', hrefs: t('edu', 'nesin-5grade', 'gpa-converter', 'review-interval', 'cognitive-test') },
      { name: '과학 실험', blurb: '유효숫자, 과학 단위, 회로, 음속, 룸 모드', hrefs: t('edu', 'sig-figs', 'circuit-simulator', 'sound-speed', 'room-mode') },
      { name: '우주·사고력', blurb: '행성 비교, 코스믹 캘린더, 페르미 추정', hrefs: t('edu', 'planet-comparison', 'cosmic-calendar', 'fermi-estimate') },
    ],
    picks: t('edu', 'nesin-5grade', 'gpa-converter', 'review-interval'),
    situations: [
      { when: '내신 성적 계산', first: t('edu', 'nesin-5grade') },
      { when: '유학·편입 서류', first: t('edu', 'gpa-converter') },
      { when: '시험 공부 계획', first: t('edu', 'review-interval') },
      { when: '실험 보고서', first: t('edu', 'sig-figs') },
      { when: '과학 수업 자료', first: t('edu', 'planet-comparison'), next: t('edu', 'cosmic-calendar') },
    ],
  },
  dev: {
    h1: '개발자 도구',
    guideTitle: '개발자 도구, 이렇게 쓰세요',
    groups: [
      { name: '데이터 포맷·인코딩', blurb: 'JSON·YAML, Base64, URL 인코딩, 진법, CSS 단위', hrefs: t('dev', 'json', 'base64', 'url-encode', 'number-base', 'css-converter') },
      { name: '텍스트·보안', blurb: '정규식, 해시, JWT, 한영타 복원', hrefs: t('dev', 'regex', 'hash', 'jwt', 'keyboard-layout') },
      { name: '웹·API', blurb: 'cURL 변환, HTTP 상태 코드, 크론, OG 미리보기, 회선 진단', hrefs: t('dev', 'curl', 'http-status', 'cron', 'og-preview', 'network-test') },
      { name: 'AI·LLM', blurb: 'LLM 토큰·API 비용, 로컬 실행 VRAM·학습 메모리, 생성 속도·전기요금', hrefs: t('dev', 'token-counter', 'llm-vram', 'llm-speed') },
    ],
    picks: t('dev', 'json', 'regex', 'base64'),
    situations: [
      { when: 'API 디버깅', first: t('dev', 'curl'), next: t('dev', 'http-status', 'json') },
      { when: '인증 토큰 확인', first: t('dev', 'jwt'), next: t('dev', 'base64') },
      { when: '배치 작업 예약', first: t('dev', 'cron') },
      { when: 'LLM 비용·사양 검토', first: t('dev', 'token-counter'), next: t('dev', 'llm-vram', 'llm-speed') },
      { when: '공유 카드 점검', first: t('dev', 'og-preview') },
    ],
  },
}

/** 하위 분류를 못 찾은 도구가 모이는 그룹 이름 */
export const OTHER_GROUP = '그 밖의 도구'

export interface ResolvedGroup<T extends { href: string; group?: string }> {
  id: string
  name: string
  blurb: string
  tools: T[]
}

/** 분야 도구를 하위 분류로 나눈다. 우선순위: Tool.group(레지스트리) > CATEGORY_HUBS 그룹 hrefs > '그 밖의 도구'.
 *  그룹 안 순서는 hrefs 순서(편집 순), 그다음 레지스트리 순. 빈 그룹은 버린다 → 통폐합으로 도구가 빠져도 안전 */
export function resolveGroups<T extends { href: string; group?: string }>(catId: string, tools: readonly T[]): ResolvedGroup<T>[] {
  const hub = CATEGORY_HUBS[catId]
  const defs = hub?.groups ?? []
  const byName = new Map<string, ResolvedGroup<T>>()
  defs.forEach((g, i) => byName.set(g.name, { id: `g${i + 1}`, name: g.name, blurb: g.blurb, tools: [] }))
  const order = new Map<string, number>()
  defs.forEach((g) => g.hrefs.forEach((h, i) => { if (!order.has(h)) order.set(h, i) }))
  const other: ResolvedGroup<T> = { id: `g${defs.length + 1}`, name: OTHER_GROUP, blurb: '아직 하위 분류를 정하지 않은 도구', tools: [] }
  for (const tool of tools) {
    const named = tool.group ?? defs.find((g) => g.hrefs.includes(tool.href))?.name
    let target = named ? byName.get(named) : undefined
    if (!target && named) { // 레지스트리에만 있는 새 그룹 이름
      target = { id: `g${byName.size + 2}`, name: named, blurb: '', tools: [] }
      byName.set(named, target)
    }
    ;(target ?? other).tools.push(tool)
  }
  const out = [...byName.values(), other].filter((g) => g.tools.length > 0)
  for (const g of out) g.tools.sort((a, b) => (order.get(a.href) ?? 999) - (order.get(b.href) ?? 999))
  return out.map((g, i) => ({ ...g, id: `g${i + 1}` }))
}
