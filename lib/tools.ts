export interface Tool {
  href:  string
  /** 이모지 — OG·레거시 호환용으로만 남김(스펙 §12). 화면 크롬엔 UiIcon/CatIcon */
  icon:  string
  /** 도구별 선 아이콘 이름(lib/toolIconPaths.ts — Tabler outline). 제목 앞·목록 카드에 분야 아이콘 대신 그린다(2026-12).
   *  도구마다 다른 그림(tests/tool-icons.test.mts) */
  lineIcon: string
  name:  string
  desc:  string
  /** @deprecated 수기 라벨(NEW 105/200 인플레). 화면 표시는 lib/toolSignals.ts `toolBadge()`가 결정한다:
   *  HOT = app/popular-tools.json(GA4 최근 28일 상위), NEW = 공개일(addedAt) 기준 NEW_BADGE_DAYS 이내.
   *  새 코드는 이 필드를 읽지 말 것 — 통폐합 단계에서 일괄 제거 예정 */
  badge?: 'hot' | 'new'
  /** 공개일 'YYYY-MM-DD' — 생략하면 lib/siteDates.json(git 첫 커밋, scripts/gen-site-dates.mjs 생성)을 쓴다.
   *  아직 커밋 전인 새 도구에만 적는다(지어낸 날짜 금지) */
  addedAt?: string
  /** 허브 하위 분류 이름 — 생략하면 lib/categoryGuides.ts의 그룹 정의(hrefs)를 따른다. 어느 쪽에도 없으면 '그 밖의 도구' */
  group?: string
}

export interface Category {
  id:    string
  icon:  string
  name:  string
  color: string
  /** 소형 텍스트용 잉크 — 흰 배경 4.5:1 이상 보장 (globals.css --cat-*-ink와 단일 소스) */
  ink: string
  /** 홈 벤토 타일 등에 노출되는 대표 도구 요약 한 줄 (실존 도구만 인용) */
  tagline?: string
  tools: Tool[]
}

export const categories: Category[] = [
  {
    id: 'finance', icon: '💰', name: '금융·재테크', color: 'var(--cat-finance)', ink: 'var(--cat-finance-ink)', tagline: '연봉 · 대출 · 연말정산 · 배당',
    tools: [
      { href: '/tools/finance/salary',   icon: '💰', lineIcon: 'cash-banknote', name: '연봉 실수령액 계산기', desc: '세금·4대보험 떼고 통장에 진짜 꽂히는 그 월급. 올해 요율 자동 적용 + 인상률·시급 환산.', badge: 'hot' },
      { href: '/tools/finance/year-end-tax', icon: '🧮', lineIcon: 'receipt-tax', name: '연말정산 계산기', desc: '총급여·신용카드·연금저축·의료비·월세 공제로 결정세액과 기납부세액을 비교해 예상 환급·추가납부액 추정. 2026년 귀속 기준.', badge: 'new' },
      { href: '/tools/finance/loan',     icon: '💳', lineIcon: 'building-bank', name: '대출이자 계산기',      desc: '원리금균등·원금균등부터 갈아타기·중도상환·금리 변동까지. 매달 얼마 나갈지 정확하게.' },
      { href: '/tools/finance/dsr',      icon: '🏦', lineIcon: 'chart-pie', name: 'DSR·LTV·스트레스DSR 계산기', desc: '연소득·집값·금리 한 번 입력으로 DSR·LTV·스트레스DSR 동시 계산. 변동/혼합/고정 금리별 최대 대출 한도까지.', badge: 'new' },
      { href: '/tools/finance/compound', icon: '📈', lineIcon: 'trending-up', name: '복리 계산기',          desc: '거치·적립·증액·인플레이션 반영. 시간이 만드는 자산을 시나리오별로 비교.' },
      { href: '/tools/finance/deposit-interest', icon: '🏦', lineIcon: 'pig-money', name: '예·적금 이자 계산기', desc: '정기예금·적금 세후 이자와 만기 수령액. 단리·월복리, 적금↔예금 금리 환산, 비과세까지.' },
      { href: '/tools/finance/stock',    icon: '📉', lineIcon: 'chart-candle', name: '주식 물타기 계산기',   desc: '추가 매수 시 평단가·회복 상승률을 즉시 계산 + 매매 전 투자 심리 7대 편향 가이드.' },
      { href: '/tools/finance/vat',      icon: '🧾', lineIcon: 'percentage', name: '부가세 계산기',        desc: '공급가·세액·합계 자유 역산. 견적서·세금계산서 그대로 쓰는 사업자·프리랜서 도구.' },
      { href: '/tools/finance/dividend', icon: '💰', lineIcon: 'calendar-dollar', name: '월배당 목표 자산 계산기', desc: '매달 받고 싶은 배당액에서 거꾸로 — 필요한 원금과 월 적립액, ISA·연금 절세까지.', badge: 'hot' },
      { href: '/tools/finance/inheritance', icon: '🏛️', lineIcon: 'gift', name: '상속·증여세 계산기', desc: '관계별 공제·10년 합산·배우자 공제 반영 정확한 세액 + 분산 증여 시뮬레이션.' },
      { href: '/tools/finance/car-cost', icon: '🚗', lineIcon: 'car', name: '자동차 유지비 계산기', desc: '유류·보험·세금·소모품·감가 합한 연간 진짜 비용. 차종·전기차 손익분기 비교.', badge: 'hot' },
      { href: '/tools/finance/car-tax',  icon: '🧾', lineIcon: 'license', name: '자동차 세금 종합 계산기', desc: '취득세·자동차세·유류세·공채·환경부담금까지 — 자동차 관련 모든 세금 한 화면에. 친환경차·다자녀·장애인 감면 + 5/10년 누적 시뮬.', badge: 'new' },
      { href: '/tools/finance/traffic-fine', icon: '🚦', lineIcon: 'traffic-lights', name: '교통 과태료·범칙금·벌점 계산기', desc: '과속·신호위반·주정차 등 위반별 현장 단속 범칙금과 벌점, 무인 카메라 과태료를 나란히 비교. 어린이보호구역 가중과 누적 벌점에 따른 면허 정지·취소 기준까지.', addedAt: '2026-12-09' },
      { href: '/tools/finance/historical-money', icon: '💰', lineIcon: 'currency-won', name: '한국 화폐가치 환산기', desc: '1960년 50환, 1980년 1만원의 현재 가치는? 圓·환·원 화폐사 + 1945~2026 구매력 환산. 짜장면·버스요금·라면 값 시대별 비교.', badge: 'new' },
      { href: '/tools/finance/real-estate', icon: '🏘️', lineIcon: 'home-stats', name: '부동산 수익률 계산기', desc: '매매가·임대·대출 레버리지 반영한 자기자본 수익률. 진짜 남는 돈을 확인.' },
      { href: '/tools/finance/acquisition-tax', icon: '🏠', lineIcon: 'home-dollar', name: '부동산 취득세 계산기', desc: '매매·증여·상속·신축 취득세·교육세·농특세. 다주택 중과·생애최초 감면까지 반영.' },
      { href: '/tools/finance/brokerage-fee', icon: '🤝', lineIcon: 'home-hand', name: '중개보수(복비) 계산기', desc: '매매·전세·월세 법정 상한 복비. 월세 환산·한도액·부가세·오피스텔까지.' },
      { href: '/tools/finance/capital-gains-tax', icon: '🏠', lineIcon: 'home-up', name: '1주택 양도소득세 계산기', desc: '1세대 1주택 양도세를 12억 비과세·고가주택 안분·장기보유특별공제·단기 중과세율, 2027년 양도분 10년 거주 기본공제까지 단계별로.', badge: 'new' },
      { href: '/tools/finance/property-holding-tax', icon: '🏡', lineIcon: 'building-estate', name: '주택 보유세 계산기', desc: '공시가격으로 재산세·종합부동산세·도시지역분·농특세까지. 1세대 1주택 특례와 고령·장기보유 세액공제 반영한 2026년분 보유세 추정.', badge: 'new' },
      { href: '/tools/finance/housing-score', icon: '🏠', lineIcon: 'home-star', name: '청약 가점 계산기', desc: '84점 만점(무주택 32 + 부양가족 35 + 통장 17) 자동 + 최근 평균 당첨 가점 비교 + 가점 향상 시뮬 + 6가지 특공 자격 가이드.', badge: 'new' },
      { href: '/tools/finance/cost-rate', icon: '🍽️', lineIcon: 'cash-register', name: '음식점 원가율 계산기', desc: '재료비·배달 수수료·포장재 반영한 실질 원가율과 마진. 메뉴 가격 결정에 바로.' },
      { href: '/tools/finance/commercial-lease', icon: '🏪', lineIcon: 'building-store', name: '상가 환산보증금·임대료 인상 상한 계산기', desc: '지역·보증금·월세로 환산보증금과 상가임대차법 적용 여부, 갱신·증액 때 보증금·월세 인상 상한, 소액임차인 최우선변제까지 시행령 기준으로.', addedAt: '2026-12-09' },
      { href: '/tools/finance/installment', icon: '💳', lineIcon: 'credit-card', name: '카드 할부 계산기', desc: '할부 개월수별 진짜 이자와 일시불·무이자 비교. 카드 선택의 기준을 숫자로.' },
      { href: '/tools/finance/4-insurance', icon: '🏥', lineIcon: 'umbrella', name: '4대보험 계산기', desc: '국민연금·건강·고용·산재 — 근로자/사업주 부담 정확히. 알바·프리랜서 비교까지.' },
      { href: '/tools/finance/hourly-pay', icon: '⏰', lineIcon: 'clock-dollar', name: '알바 급여·주휴수당 계산기', desc: '시급·근무시간으로 주휴수당·월급 환산, 야간·휴일 가산과 원천징수·4대보험 뺀 실수령.' },
      { href: '/tools/finance/annual-leave', icon: '🏖️', lineIcon: 'beach', name: '연차 계산기', desc: '입사일로 발생·잔여 연차와 연차수당, 회계연도 비례·퇴사 정산까지.' },
      { href: '/tools/finance/ipo-deposit', icon: '💰', lineIcon: 'rocket', name: '공모주 증거금 계산기', desc: '증거금 ↔ 예상 주수 양방향 + 5사6입·청약 한도 자동. 청약일 D-day 메모.', badge: 'new' },
      { href: '/tools/finance/savings', icon: '💰', lineIcon: 'moneybag', name: '저축액 계산기', desc: '수입·지출 → 저축률과 한국 평균 비교 + 6 항아리 분배. 청년도약·ISA 절세 시뮬.', badge: 'new' },
      { href: '/tools/finance/wealth-rank', icon: '🏆', lineIcon: 'crown', name: '자산 순위 계산기', desc: '내 순자산이 상위 몇 %? 전국·시도·연령대·세계 기준 + 상위 10%·1% 진입선. 2025 가계금융복지조사·UBS 기반.', badge: 'new' },
      { href: '/tools/finance/auction', icon: '🏛️', lineIcon: 'gavel', name: '경매 비용 계산기', desc: '낙찰가 + 취득세·명도·체납·수리·대출까지 진짜 들어가는 비용을 시나리오별로.', badge: 'new' },
      { href: '/tools/finance/severance', icon: '💼', lineIcon: 'door-exit', name: '퇴직금 실수령액 계산기', desc: '입사·퇴사일과 3개월 급여로 퇴직금·퇴직소득세·실수령 자동. DB/DC/IRP 4모드.', badge: 'new' },
      { href: '/tools/finance/unemployment-benefit', icon: '🪂', lineIcon: 'lifebuoy', name: '실업급여 계산기', desc: '퇴직 전 3개월 급여·나이·고용보험 가입기간으로 구직급여 1일액·소정급여일수·총수급액. 이직한 해의 상한·하한 자동 반영.', badge: 'new' },
      { href: '/tools/finance/national-pension', icon: '🧓', lineIcon: 'old', name: '국민연금 예상 수령액 계산기', desc: '가입기간·평균소득·생년으로 노령연금 월 예상액 추정 + 조기수령 감액·연기연금 가산·부양가족연금. 2026 A값 기준.', badge: 'new' },
      { href: '/tools/finance/freelance-tax', icon: '💼', lineIcon: 'file-invoice', name: '프리랜서 종합소득세 계산기', desc: '업종별 단순경비율·8단계 누진세 자동 + 노란우산·연금 절세 시나리오 5종 비교.', badge: 'new' },
      { href: '/tools/finance/rent-jeonse', icon: '🏠', lineIcon: 'key', name: '월세·전세 비교 계산기', desc: '전세·월세·반전세 3옵션 동시 비교. 대출이자·기회비용·세액공제 반영한 손익분기.', badge: 'new' },
      { href: '/tools/finance/gold-converter', icon: '🪙', lineIcon: 'coin', name: '금 단위·가격 계산기', desc: '돈·g·트로이온스·푼·냥 9단위 + 14K/18K/24K 환산. 시세 기반 실거래가까지.', badge: 'new' },
    ],
  },
  {
    id: 'health', icon: '🏃', name: '건강·웰빙', color: 'var(--cat-health)', ink: 'var(--cat-health-ink)', tagline: 'BMI · 칼로리 · 임신 주수',
    tools: [
      { href: '/tools/health/bmi',           icon: '⚖️', lineIcon: 'body-scan', name: 'BMI 계산기',                 desc: '키·몸무게로 비만도와 정상 체중 범위. 허리둘레·체지방률 추정까지 한 화면에.' },
      { href: '/tools/health/bmr',           icon: '🔥', lineIcon: 'flame', name: '기초대사량 계산기',          desc: '기초대사량과 하루 총 소비 칼로리 + 운동일/휴식일별 목표 칼로리 자동.' },
      { href: '/tools/health/weightloss',    icon: '🎯', lineIcon: 'trending-down', name: '체중 감량 기간 계산기',     desc: '목표 체중까지 며칠 + 정체기를 반영한 안전 페이스. 식단·운동 칼로리 자동 분리.', badge: 'hot' },
      { href: '/tools/health/pregnancy',     icon: '🤰', lineIcon: 'baby-carriage', name: '임신 주수 계산기',          desc: '지금 임신 몇 주차인지 + 산전 검사·태아 크기·출산 준비를 자동 타임라인으로.' },
      { href: '/tools/health/pet',           icon: '🐾', lineIcon: 'paw', name: '반려동물 계산기', desc: '강아지·고양이 사람 나이와 사료량·체중 평가·수명 진행률을 한눈에.' },
      { href: '/tools/health/pet-vaccine',   icon: '💉', lineIcon: 'vaccine', name: '반려동물 예방접종 일정 계산기', desc: '강아지·고양이 생일만 넣으면 종합백신 차수별 날짜와 26주 추가·3년 주기, 광견병 접종일을 D-day로.', addedAt: '2026-12-09' },
      { href: '/tools/health/dog-toxic-food', icon: '🐶', lineIcon: 'dog', name: '강아지 위험 음식 계산기', desc: '초콜릿·자일리톨·포도·양파를 먹었을 때 몸무게당 섭취량과 위험 단계, 바로 병원에 가야 하는지 알려 줍니다.', addedAt: '2026-12-09' },
      { href: '/tools/health/blood-alcohol', icon: '🍺', lineIcon: 'glass-full', name: '혈중알코올 계산기',     desc: '지금 운전 가능 시각과 다음날 아침 출근 BAC. 1·2·3차 누적과 ALDH2 분해 속도까지.' },
      { href: '/tools/health/supplement',    icon: '💊', lineIcon: 'pill', name: '영양제 중복 체크 계산기',   desc: '복용 중인 영양제 50종 자동 합산 → 상한 초과·약물 상호작용 경고.' },
      { href: '/tools/health/uv-protection', icon: '☀️', lineIcon: 'sun', name: '자외선 지수 계산기', desc: '오늘 UV 지수와 내 피부 타입 기준 일광화상 위험 시간 + SPF 차단제 권장.' },
      { href: '/tools/health/cycle',           icon: '🌙', lineIcon: 'calendar-heart', name: '생리주기·배란일 계산기', desc: '마지막 생리일과 평균 주기로 다음 생리·배란·가임기를 원형 시각화 + phase별 컨디션.', badge: 'hot' },
      { href: '/tools/health/caffeine',        icon: '☕', lineIcon: 'coffee', name: '카페인 잔존량 트래커', desc: '지금 체내 카페인 mg과 취침 시 잔존량을 반감기 5h로 실시간 추적. 24+ 한국 음료 프리셋.', badge: 'new' },
      { href: '/tools/health/sleep-debt',      icon: '😴', lineIcon: 'zzz', name: '수면 부채 트래커', desc: '지난 7·14·30일 누적 수면 부족 시간 + 회복까지 며칠 더 자야 0이 되는지 자동.', badge: 'new' },
      { href: '/tools/health/child-height',    icon: '📏', lineIcon: 'mood-kid', name: '자녀 예상 키 계산기', desc: '부모 키로 아들·딸의 예상 성인 키를 중간부모키(MPH) 공식으로 계산 + ±8.5cm 예측 범위. 통계 추정이며 의학 진단 아님.', badge: 'new' },
      { href: '/tools/health/heat-hydration',  icon: '💧', lineIcon: 'droplet', name: '폭염 수분·전해질 계산기', desc: '체중·활동·폭염 특보 단계로 오늘 마셔야 할 물의 양과 음용 패턴 + 전해질 보충 시점·저나트륨혈증 주의. 2026 폭염 3단계 반영.', badge: 'new' },
      { href: '/tools/health/hba1c',           icon: '🩸', lineIcon: 'test-pipe', name: '당화혈색소 변환기', desc: '건강검진 당화혈색소(HbA1c %)를 추정 평균혈당(eAG mg/dL·mmol/L)으로 양방향 변환 + 정상·당뇨 전단계·당뇨 진단 구간과 환산표.', badge: 'new' },
      { href: '/tools/health/glycemic-load',   icon: '🍚', lineIcon: 'candy', name: '당부하지수(GL) 계산기', desc: '음식·섭취량으로 당부하지수(GL) 계산 + 한 끼 총 GL 합산 + 밥·과일·간식 GI 조회표. 저·중·고 판정으로 혈당 관리 참고.', badge: 'new' },
      { href: '/tools/health/health-checkup',  icon: '🩺', lineIcon: 'stethoscope', name: '국가건강검진·암검진 대상 계산기', desc: '출생연도·성별·가입 유형으로 올해·내년 일반건강검진(짝수·홀수년생)과 위·간·대장·유방·자궁경부·폐암 검진 대상, 주기, 검사, 본인부담을 이유와 함께.', addedAt: '2026-12-09' },
    ],
  },
  {
    id: 'cooking', icon: '🍳', name: '요리·식품', color: 'var(--cat-cooking)', ink: 'var(--cat-cooking-ink)', tagline: '레시피 · 베이킹 · 커피',
    tools: [
      { href: '/tools/cooking/recipe',  icon: '📐', lineIcon: 'chef-hat', name: '레시피 비율 계산기', desc: '인분만 바꾸면 모든 재료가 비례 자동. 큰술↔g↔ml 환산과 장보기 리스트까지.' },
      { href: '/tools/cooking/thawing', icon: '🧊', lineIcon: 'snowflake', name: '해동 시간 계산기',    desc: '냉장·전자레인지·찬물·실온 4가지 해동법 비교 + 식품별 위험도와 시작·완료 시각.' },
      { href: '/tools/cooking/microwave', icon: '🔥', lineIcon: 'microwave', name: '전자레인지 출력 환산기', desc: '600W 레시피를 우리집 800W에선 몇 분? 한국 식품 12종 프리셋 + 카운트다운 타이머.', badge: 'hot' },
      { href: '/tools/cooking/sourdough', icon: '🍞', lineIcon: 'bread', name: '사워도우 스타터 계산기', desc: '스타터 안정화 진단 + 피크 시간 예측 + 급이 일정 자동 스케줄러.' },
      { href: '/tools/cooking/frying',    icon: '🍳', lineIcon: 'grill-spatula', name: '튀김 시간 계산기',   desc: '재료별 최적 기름 온도와 시간 + 에어프라이어 변환. 바삭함은 디테일에서.' },
      { href: '/tools/cooking/nuts',      icon: '🥜', lineIcon: 'seedling', name: '견과류 섭취량 계산기', desc: '12종 견과류 일일 권장 알 수·칼로리·영양소. 알레르기 필터와 셀레늄 자동 경고.' },
      { href: '/tools/cooking/serving',   icon: '🍽️', lineIcon: 'bowl-spoon', name: '1인분 분량 계산기',         desc: 'n인분 식단의 재료별 정확한 분량과 합산 장보기. 채식·비건·글루텐프리 필터.' },
      { href: '/tools/cooking/food-storage', icon: '🧊', lineIcon: 'fridge', name: '식재료 보관 계산기', desc: '냉장·냉동 식재료가 언제까지 안전한지 + 소비 기한 알림으로 음식물 쓰레기 줄이기.' },
      { href: '/tools/cooking/substitute', icon: '🔄', lineIcon: 'replace', name: '식재료 대체 계산기', desc: '버터가 없을 때, 고추장이 떨어졌을 때 — 50+ 식재료 대체 비율과 비건·GF 옵션.' },
      { href: '/tools/cooking/baker-percent', icon: '🥖', lineIcon: 'scale', name: '베이커 퍼센트 계산기', desc: '밀가루 100% 기준 모든 재료 비율 자동 + 수분율·르방. 빵 종류별 프리셋 8종.', badge: 'hot' },
      { href: '/tools/cooking/baking-schedule', icon: '🍞', lineIcon: 'calendar-time', name: '제빵 타임라인 계산기', desc: '완성 시각만 알려주세요. 오토리즈·폴딩·발효·굽기 일정을 시간 단위로 역산.', badge: 'hot' },
      { href: '/tools/cooking/ramen', icon: '🍜', lineIcon: 'soup', name: '라면 물양 계산기', desc: '라면 개수·국물 농도·토핑별 권장 물양과 시간. 신라면·짜파게티·불닭·비빔면 전부.', badge: 'new' },
      { href: '/tools/cooking/brew', icon: '☕', lineIcon: 'filter', name: '커피 브루잉 계산기', desc: '핸드드립·콜드브루·에어로프레스 6가지 추출법 + 비율·온도·시간·분쇄도 매트릭스.', badge: 'new' },
      { href: '/tools/cooking/tea', icon: '🍵', lineIcon: 'teapot', name: '차 우리기 계산기', desc: '녹차·말차·우롱·홍차·보이·허브 9종 + 온도/시간/비율 + 냉침 모드와 떫음 게이지.', badge: 'new' },
      { href: '/tools/cooking/baking-recipe', icon: '🧁', lineIcon: 'cake', name: '제과 레시피 계산기', desc: '마들렌·파운드 등 제과 10종 비율 + 식감 보정·틀 용량·케이크 팬 호수 배율.', badge: 'new' },
      { href: '/tools/cooking/egg-timer', icon: '🥚', lineIcon: 'egg', name: '계란 삶는 시간 계산기', desc: '반숙·완숙·잼노른자 8단계 익힘 + 계란 크기·시작 온도 자동 보정 + 실시간 타이머.', badge: 'new' },
      { href: '/tools/cooking/kimjang', icon: '🥬', lineIcon: 'pepper', name: '김장 양 계산기', desc: '가족 수·소비·기간만 알려주면 배추 포기·양념·비용 자동. KAMIS 실시간 시세 연동.', badge: 'new' },
      { href: '/tools/cooking/holiday-table', icon: '🍱', lineIcon: 'bowl-chopsticks', name: '명절 상차림 계산기', desc: '설날·추석·제사 × 차례상·간소·식사 + 인원 입력 → 50종 품목 수량·비용 자동. KAMIS 실시간 시세 + 5열 차례상 배치.', badge: 'new' },
      { href: '/tools/cooking/fruit-syrup', icon: '🍯', lineIcon: 'lemon', name: '과일청 담그기 계산기', desc: '매실청·레몬청·유자청 설탕 비율(1:1) + 필요 유리병 크기·숙성 D-day 일정. 제철 과일 캘린더와 보관 궁합까지.', badge: 'new' },
      { href: '/tools/cooking/baby-porridge', icon: '🍚', lineIcon: 'baby-bottle', name: '이유식 배죽 물양 계산기', desc: '10배죽~진밥 물양 자동 — 불린쌀·생쌀·쌀가루·밥 기준 환산 + 월령별 한 끼 양·큐브 소분 역산.', badge: 'new' },
      { href: '/tools/cooking/formula-feeding', icon: '🍼', lineIcon: 'milk', name: '분유 수유량 계산기', desc: '아기 몸무게·월령으로 하루 분유량 범위와 1회 양 — 미국소아과학회(AAP) 기준을 mL로 정확히 환산 + 월령별 수유 간격·하루 최대량.', addedAt: '2026-12-09' },
    ],
  },
  {
    id: 'life', icon: '🎲', name: '생활·재미', color: 'var(--cat-life)', ink: 'var(--cat-life-ink)', tagline: '로또 · 더치페이 · 사다리',
    tools: [
      { href: '/tools/life/lotto',         icon: '🎰', lineIcon: 'clover', name: '로또 번호 생성기', desc: '8가지 생성 모드 + 번호 분석 + 가상 추첨으로 1등 체감. 당첨금 세후까지.', badge: 'hot' },
      { href: '/tools/life/random',        icon: '🎲', lineIcon: 'dice-5', name: '랜덤 추첨기', desc: '룰렛 회전으로 점심·벌칙부터 팀 나누기·자리 배치까지. 모바일에서도 빠른 칩 입력.' },
      { href: '/tools/life/ladder',        icon: '🪜', lineIcon: 'ladder', name: '사다리타기',          desc: '캐릭터 16종 + 클릭·전체·역추적 공개 + 결과 복사. 진짜 한 번에 끝나는 사다리.' },
      { href: '/tools/life/dutch',         icon: '🍻', lineIcon: 'receipt-2', name: '더치페이 계산기', desc: '한 명이 선결제했을 때 가장 적은 송금 횟수로 정산. 8가지 상황 프리셋 포함.' },
      { href: '/tools/life/zodiac',        icon: '🐯', lineIcon: 'stars', name: '띠·별자리 계산기',    desc: '내 띠·별자리·60갑자·오행을 한 카드로 + 두 사람 궁합과 가족 띠 비교까지.', badge: 'hot' },
      { href: '/tools/life/kinship',       icon: '👨‍👩‍👧‍👦', lineIcon: 'users-group', name: '가족 호칭 계산기',    desc: '아버지의 사촌은? 관계를 따라가면 호칭어·지칭어·촌수와 가계도가 자동으로. 시가·처가·사돈까지.', badge: 'new' },
      { href: '/tools/life/family-tree',   icon: '🌳', lineIcon: 'sitemap', name: '우리 집 가계도 만들기', desc: '칸을 눌러 가족을 더하면 친가·외가가 한 장의 가계도로. 이름·출생 연도·고인 표시, 호칭은 나 기준으로 저절로.', badge: 'new' },
      { href: '/tools/life/travel-tip',    icon: '💵', lineIcon: 'tip-jar', name: '해외여행 팁 계산기',   desc: '18+ 국가별 식당·택시·호텔·골프·마사지 적정 팁. 만족도 보정과 인원 분할.', badge: 'new' },
      { href: '/tools/life/travel-budget', icon: '✈️', lineIcon: 'plane-departure', name: '해외여행 예산 계산기', desc: '18+ 도시 × 배낭·중간·럭셔리 3스타일 평균 + 9개 항목 자동 추천을 도넛 차트로.', badge: 'new' },
      { href: '/tools/life/packing',       icon: '🧳', lineIcon: 'luggage', name: '여행 짐 계산기',     desc: '일수·기온·세탁 가능·활동량으로 카테고리별 옷 개수 + 최소·넉넉 2버전.', badge: 'new' },
      { href: '/tools/life/customs',       icon: '📦', lineIcon: 'package-import', name: '관부가세 계산기', desc: '미국·중국·유럽·일본 직구 면세 한도 + 30+ 품목 관세율. 백화점 가격과 직접 비교.', badge: 'new' },
      { href: '/tools/life/pomodoro',      icon: '🍅', lineIcon: 'alarm', name: '뽀모도로 타이머',     desc: '25/5분부터 딥워크·수능까지 7가지 프리셋. 일일·주간 통계와 연속일수 추적.' },
      { href: '/tools/life/alcohol',       icon: '🍺', lineIcon: 'bottle', name: '알코올 도수 계산기',  desc: '소맥·하이볼 황금비율 + 목표 도수 희석과 같은 알코올량 비교.', badge: 'hot' },
      { href: '/tools/life/drake',         icon: '👽', lineIcon: 'ufo', name: '드레이크 방정식 계산기', desc: '외계 문명은 몇 개나 존재할까. 7개 변수를 직접 조정하며 페르미 역설까지.' },
      { href: '/tools/life/laundry-dry',   icon: '🧺', lineIcon: 'hanger', name: '빨래 건조 시간 계산기', desc: '온도·습도·소재별 가장 빠른 건조 조합 + 전기료 비교까지.' },
      { href: '/tools/life/cleaning',      icon: '🧽', lineIcon: 'spray', name: '상황별 청소 세제 계산기', desc: '화장실·주방·기름때 상황별 추천 세제·희석량 + 락스+산성=염소가스 등 혼합 금지 안전 가이드.', badge: 'new' },
      { href: '/tools/life/monty-hall',    icon: '🚪', lineIcon: 'door', name: '몬티홀 시뮬레이터', desc: '바꿔야 유리한 진짜 이유. 3·10·100·1000문 시뮬과 베이즈 추론으로 직관을 깨다.' },
      { href: '/tools/life/unit-price',    icon: '🏷️', lineIcon: 'tags', name: '단가 비교 계산기',        desc: '마트·편의점·코스트코 가격을 1ml·1g·1개당 실질 단가로 즉시. 1+1·2+1도 정확히.' },
      { href: '/tools/life/gift-money',    icon: '🧧', lineIcon: 'mail-heart', name: '축의금·부의금 계산기', desc: '관계·참석 여부로 결혼식 축의금·장례식 부의금 적정액 추천 + 홀수 관례·봉투 문구·신권 매너까지.', badge: 'new' },
      { href: '/tools/life/vin-decoder',   icon: '🚗', lineIcon: 'barcode', name: '차대번호(VIN) 해석기', desc: '17자리 차대번호 자리별 분해 — 제조국·제조사·연식·공장 해석 + 체크 디지트 검증, 연식 코드 변환, 제조사 코드 사전. (이력 조회 아님)', badge: 'new' },
      { href: '/tools/life/height-rank',   icon: '📏', lineIcon: 'ruler-measure', name: '키 백분위 계산기', desc: '내 키 상위 몇 %? 사이즈코리아 8차 실측 통계(성별·연령대별) + 100명 중 몇 번째 + 분포 곡선 위 내 위치.', badge: 'new' },
      { href: '/tools/life/weight-rank',   icon: '⚖️', lineIcon: 'scale-outline', name: '몸무게 백분위 계산기', desc: '같은 성별·나이 100명 중 몸무게는 몇 번째? 2024 국민체력측정통계(성별·연령대별 평균·표준편차) + 연령대별 평균과 건강검진 평균 비교.', addedAt: '2026-12-02' },
      { href: '/tools/life/marriage-age',  icon: '💍', lineIcon: 'hearts', name: '결혼 나이 백분위 계산기', desc: '첫 결혼 나이, 100명 중 몇 번째로 빨랐을까? 2025년 초혼 부부 198,603쌍의 나이 분포 + 평균 초혼 나이 변화·시도별 비교.', addedAt: '2026-12-02' },
      { href: '/tools/life/commute-time',  icon: '🚇', lineIcon: 'bus', name: '출퇴근 시간 백분위 계산기', desc: '편도 출근 시간, 통근자 100명 중 몇 번째로 길까? 2025 인구주택총조사 통근 인구 분포 + 지역·교통수단별 비교, 1년 출퇴근 시간.', addedAt: '2026-12-02' },
      { href: '/tools/life/residual-value', icon: '⚖️', lineIcon: 'receipt-refund', name: '잔존가치·보상액 계산기', desc: '수리불가·분실·세탁사고 배상액을 소비자분쟁해결기준(공정위 고시) 원문대로 — 가전 정액감가+10% 가산, 세탁물 배상비율표.', badge: 'new' },
    ],
  },
  {
    id: 'sports', icon: '⛳', name: '스포츠', color: 'var(--cat-sports)', ink: 'var(--cat-sports-ink)', tagline: '러닝 페이스 · 골프 · 등산',
    tools: [
      { href: '/tools/sports/fight-weight',    icon: '🥊', lineIcon: 'karate', name: '격투기 체급 계산기',     desc: '복싱·UFC·MMA 체급별 감량 계획과 D-day 일정 + 위험도 자동 경고.' },
      { href: '/tools/sports/baseball-stats',  icon: '⚾', lineIcon: 'ball-baseball', name: '야구 타율 계산기',   desc: '타율·출루율·장타율·OPS·ERA·WHIP 즉시 계산 + KBO 평균 비교.' },
      { href: '/tools/sports/league-scenarios', icon: '⚽', lineIcon: 'tournament', name: '축구 순위·승점 경우의 수 계산기', desc: '월드컵·K리그·챔스 경우의 수·자력/타력 진출 조건·타이브레이커 + 시즌 승점 예측·라이벌 추격.', badge: 'new' },
      { href: '/tools/sports/formation',       icon: '⚽', lineIcon: 'soccer-field', name: '축구 포메이션 생성기', desc: '5·7·9·11인제 22+ 포메이션 + 명단 칩 입력으로 그라운드 위에 시각화. PNG 다운로드.', badge: 'new' },
      { href: '/tools/sports/pace',            icon: '🏃', lineIcon: 'run', name: '러닝 페이스 계산기',     desc: '페이스 ↔ 완주 시간·트레드밀 시속·스플릿 + 레이스 플랜(구간 전략·코스 고도·통과 시각).' },
      { href: '/tools/sports/race-predictor',  icon: '🏅', lineIcon: 'medal', name: '마라톤 기록 계산기', desc: '5km·10km·하프 기록으로 풀코스 예상 시간 + 기온·고도·연령 자동 보정.', badge: 'hot' },
      { href: '/tools/sports/hyrox',           icon: '🏋️', lineIcon: 'treadmill', name: '하이록스(HYROX) 계산기', desc: '8km 런 + 8개 스테이션 + 록스존으로 완주 시간 예측 + 목표 페이스 역산 + Open/Pro 부문별 중량표.', badge: 'new' },
      { href: '/tools/sports/hiking-time',     icon: '🥾', lineIcon: 'trekking', name: '등산 시간 계산기',   desc: '한국 100대 명산 35+ 프리셋 + 체력·날씨 보정. 일몰 전 하산 자동 진단.', badge: 'new' },
      { href: '/tools/sports/one-rm',          icon: '🏋️', lineIcon: 'barbell', name: '1RM 계산기',             desc: '5RM·8RM 기록으로 진짜 최대 무게 추정 + RPE 보정과 워밍업 5세트 자동.' },
      { href: '/tools/sports/strength-level',  icon: '🏋️', lineIcon: 'weight', name: '파워리프팅 계산기', desc: '3대 합·Wilks·DOTS·IPF GL 점수 + 체급 레벨, 대회 1·2·3차 시도 전략, 원판(IPF 색상) 세팅, 합계·점수 추이 기록.', badge: 'new' },
      { href: '/tools/sports/fitness-rank', icon: '💪', lineIcon: 'stretching', name: '체력 백분위 계산기', desc: '악력·윗몸일으키기·유연성·20m 왕복오래달리기, 같은 성별·나이 중 상위 몇 %? 2024 국민체력측정통계 + 국민체력100 인증기준 비교.', addedAt: '2026-12-02' },
      { href: '/tools/sports/climbing-grade',  icon: '🧗', lineIcon: 'mountain', name: '클라이밍 등급 변환기', desc: '볼더링 V↔Font, 루트 YDS↔French↔UIAA 난이도 환산 + 입문~엘리트 밴드·변환표.', badge: 'new' },
      { href: '/tools/sports/interval-training',icon: '🏃‍♂️', lineIcon: 'stopwatch', name: '인터벌 훈련 계산기',   desc: 'VDOT 인터벌 페이스·야소 800·4~16주 스케줄 + 이지·LSD 페이스·존2 심박.' },
      { href: '/tools/sports/buildup',         icon: '📈', lineIcon: 'stairs-up', name: '러닝 빌드업 계산기', desc: '거리·페이스·구간·프로파일 → 구간별 페이스표와 워치 포맷 자동 + 안전성 체크.', badge: 'new' },
      { href: '/tools/sports/vo2max',          icon: '🫁', lineIcon: 'lungs', name: 'VO₂ Max 계산기', desc: '쿠퍼·1.5마일·락포트·노르웨이 등 6가지 방법으로 심폐 체력 추정 + 동년배 5단계 등급 + 마라톤 예상 시간 + 강도별 트레이닝 페이스.', badge: 'new' },
      { href: '/tools/sports/carb-loading',    icon: '🍚', lineIcon: 'baguette', name: '카보로딩 계산기', desc: '체중·대회 유형으로 대회 전 하루 탄수화물 목표량(g)과 날짜별 플랜 + 밥·바나나·젤 음식 환산. IOC·ACSM 기준.', badge: 'new' },
      { href: '/tools/sports/ftp-zones',       icon: '🚴', lineIcon: 'bike', name: 'FTP·파워존 계산기', desc: '20분·램프·8분 테스트로 FTP 추정 + Coggan 7단계 파워존(W)·W/kg 등급·즈위프트 카테고리. 실내 사이클·즈위프트용.', badge: 'new' },
      { href: '/tools/sports/park-golf', icon: '⛳', lineIcon: 'scoreboard', name: '파크골프 스코어카드', desc: '9홀 파33·18홀 최대 4인 실시간 합계·순위 + OB 2벌타 규칙·더블파 컷 로컬룰 + 라운드 기록 저장.', badge: 'new' },
      { href: '/tools/sports/shoe-mileage',    icon: '👟', lineIcon: 'shoe', name: '러닝화 수명 계산기', desc: '주간 거리·체중·미드솔 소재(EVA·TPU·PEBA)로 러닝화 예상 수명(km)과 교체 예상일 + 2족 로테이션 연장 효과.', badge: 'new' },
      { href: '/tools/sports/swim-pace',       icon: '🏊', lineIcon: 'swimming', name: '수영 페이스·SWOLF 계산기', desc: '100m 페이스 ↔ 총기록 양방향 + 25m·50m 풀 왕복수 환산 + SWOLF·인터벌 send-off·영법별 예상기록.', badge: 'new' },
      { href: '/tools/sports/golf-handicap',     icon: '⛳', lineIcon: 'golf', name: '골프 핸디캡 계산기',     desc: 'WHS 핸디캡·코스 핸디캡·스태블포드 + 라운드 자동 저장으로 발전 추이까지.' },
      { href: '/tools/sports/golf-cost',         icon: '🏌️', lineIcon: 'coins', name: '골프 비용 계산기', desc: '그린피·카트·캐디·식사·교통 1인당 정산 + 회원권 손익 분기점.' },
      { href: '/tools/sports/golf-distance',     icon: '🎯', lineIcon: 'route', name: '골프 비거리 계산기', desc: '드라이버·7번 기록으로 전체 클럽 비거리 추정 + 바람·고도·기온 보정.', badge: 'hot' },
      { href: '/tools/sports/grip-size',         icon: '🤝', lineIcon: 'hand-grab', name: '그립 사이즈 계산기', desc: '손 측정 한 번으로 테니스(L1~L5)·골프(언더/표준/미드/점보)·배드민턴(G2~G6)·스쿼시 4종목 동시 추천.', badge: 'new' },
    ],
  },
  {
    id: 'interior', icon: '🏠', name: '주거·인테리어', color: 'var(--cat-interior)', ink: 'var(--cat-interior-ink)', tagline: '평수 · 도배 · 에어컨 평형',
    tools: [
      { href: '/tools/interior/room-area',     icon: '📐', lineIcon: 'dimensions', name: '공간 면적 계산기',           desc: '벽·바닥·천장·평수·부피 한 번에 — 도배·페인트·에어컨 평형 계산의 기본.', badge: 'hot' },
      { href: '/tools/interior/ventilation',   icon: '💨', lineIcon: 'wind', name: '환기량 계산기',     desc: '공간 부피·인원으로 필요 환기량 + 공기청정기 CADR 매칭과 창문 환기 시간.', badge: 'new' },
      { href: '/tools/interior/wallpaper',     icon: '🧱', lineIcon: 'wallpaper', name: '도배 계산기',         desc: '벽 면적으로 필요한 벽지 롤 수와 셀프 시공 비용 견적.' },
      { href: '/tools/interior/paint',         icon: '🎨', lineIcon: 'paint', name: '페인트 계산기',       desc: '벽·천장 면적과 칠할 횟수로 필요한 페인트량과 구매 조합.' },
      { href: '/tools/interior/curtain-blind', icon: '🪟', lineIcon: 'window', name: '커튼 블라인드 계산기', desc: '창문 사이즈로 커튼·블라인드·롤스크린 추천 사이즈를 자동으로.' },
      { href: '/tools/interior/lighting',      icon: '💡', lineIcon: 'bulb', name: '조명 밝기 계산기',           desc: '공간별 필요 루멘과 조명 개수 + W↔lm 환산과 색온도 가이드.' },
      { href: '/tools/interior/ac-capacity',   icon: '❄️', lineIcon: 'air-conditioning', name: '에어컨 평형 계산기',         desc: '면적·향·층수·단열을 반영한 추천 평형 + BTU·W 환산.', badge: 'hot' },
      { href: '/tools/interior/dehumidifier',  icon: '💧', lineIcon: 'mist', name: '제습기 용량 계산기',         desc: '평수·주거유형으로 적정 제습량(L/일)과 권장 제품 용량 + 월 전기요금. 지하·장마철 보정.', badge: 'new' },
      { href: '/tools/interior/flooring',      icon: '🪵', lineIcon: 'layout-grid', name: '바닥재 계산기',       desc: '장판·강화마루·강마루·원목·데코타일 박스 수와 비용 견적.' },
      { href: '/tools/interior/molding',       icon: '📏', lineIcon: 'frame', name: '몰딩 계산기',           desc: '천장 몰딩·걸레받이·띠몰딩의 길이·개수·비용.' },
      { href: '/tools/interior/roof',          icon: '🏠', lineIcon: 'building-cottage', name: '지붕 면적 계산기',           desc: '박공·모임·외쪽·평지붕·맞배 5가지 + 물매·처마·로스율 → 자재 면적과 단가.', badge: 'new' },
      { href: '/tools/interior/screw',         icon: '🔩', lineIcon: 'nut', name: '나사 규격 계산기',     desc: 'M·UNC·UNF·PT·목재·석고 7종 탭드릴·관통홀 + 볼트 스패너·알렌·와셔·토크.', badge: 'new' },
      { href: '/tools/interior/pipe',          icon: '🔧', lineIcon: 'droplet-cog', name: '배관 규격 변환기',             desc: 'A호칭·인치·DN 통합 + 강관·PVC·PB·XL·동관·STS 6재질 실제 OD/ID와 유량.', badge: 'new' },
      { href: '/tools/interior/wire',          icon: '⚡', lineIcon: 'plug-connected', name: '전선 굵기 계산기',     desc: '사용 가전 W에 맞는 전선 굵기와 차단기 + 전압강하 자동. KEC 2021 기준.', badge: 'new' },
      { href: '/tools/interior/rebar',         icon: '🏗️', lineIcon: 'crane', name: '철근 중량 계산기',             desc: 'KS D 3504 12규격 + 길이별 본수·중량·톤·단가 + 트럭 적재 매칭.', badge: 'new' },
    ],
  },
  {
    id: 'unit', icon: '📐', name: '단위·변환', color: 'var(--cat-unit)', ink: 'var(--cat-unit-ink)', tagline: '평↔㎡ · 사이즈 · 연비',
    tools: [
      { href: '/tools/unit/converter',     icon: '📐', lineIcon: 'transform', name: '단위 변환기',         desc: '길이·무게·온도·압력·당도 등 14가지 분야를 한 번에. 척·치·푼·평·정보·근·돈·홉 같은 한국 전통 도량형도 변환.', badge: 'hot' },
      { href: '/tools/unit/area',          icon: '🏠', lineIcon: 'ruler-2', name: '평수 변환기',          desc: '아파트 평형·전용·공급·계약면적 환산 + 평형별 방 크기 가이드.' },
      { href: '/tools/unit/size',          icon: '🛍️', lineIcon: 'shirt', name: '사이즈 변환기',    desc: 'US·EU·UK 의류·신발·속옷·반지를 한국 사이즈로 + 브랜드별 차이 가이드.', badge: 'hot' },
      { href: '/tools/unit/battery',       icon: '🔋', lineIcon: 'battery-charging', name: '배터리 용량 변환기',         desc: 'mAh·Wh·Ah 변환 + 비행기 반입 가능 여부 자동 판정.' },
      { href: '/tools/unit/fuel-economy',  icon: '⛽', lineIcon: 'gas-station', name: '연비 변환기',           desc: 'km/L·L/100km·mpg 변환 + 전기차 전비와 연료별 100km 비용 비교.' },
      { href: '/tools/unit/tire-pressure', icon: '🛞', lineIcon: 'wheel', name: '타이어 계산기',       desc: '공기압(psi·kPa·bar) 변환·체크 + 규격 해석·인치업·트레드 마모·DOT 제조주차 교체시기.' },
      { href: '/tools/unit/window-tint',   icon: '🪟', lineIcon: 'sunglasses', name: '썬팅 투과율(VLT) 계산기', desc: '원유리 × 필름 농도를 곱해 실제 가시광선 투과율 계산 + 앞면 70%·옆면 40% 법규 대조·차광률·야간 시인성.', badge: 'new' },
      { href: '/tools/unit/hardness',      icon: '🛠️', lineIcon: 'diamond', name: '경도(Hardness) 변환기',  desc: 'HRC·HRB·HV·HB·인장강도 동시 환산 (ASTM E140 강철 표). 칼 강재·공구·금속 가공 — 칼덕·메이커·엔지니어용.', badge: 'new' },
      { href: '/tools/unit/viscosity',     icon: '🛢️', lineIcon: 'bucket-droplet', name: '점도(Viscosity) 변환기', desc: 'cP·cSt·SUS·Pa·s 동시 환산 + SAE J300 엔진오일(0W-20·5W-30 등)·ISO VG 산업 윤활유 등급 매칭. 자동차 DIY·산업 정비용.', badge: 'new' },
      { href: '/tools/unit/brewing',       icon: '🍺', lineIcon: 'barrel', name: '양조 도수·당도 변환기',   desc: 'Brix·Plato·SG·Baumé·Oechsle 5종 동시 환산 + OG/FG 기반 ABV·Proof + pH/TA 참고. 자가양조·홈와인·잼·치즈 메이커용.', badge: 'new' },
      { href: '/tools/unit/radiation',     icon: '☢️', lineIcon: 'radioactive', name: '방사선·전자파 변환기',   desc: 'Sv·rem·Gy·rad·Bq·Ci 동시 환산 + μSv/h ↔ mSv/년 + CT·치과·항공 일상 노출 비교 + SAR·EMF 별도 섹션.', badge: 'new' },
    ],
  },
  {
    id: 'date', icon: '📅', name: '날짜·시간', color: 'var(--cat-date)', ink: 'var(--cat-date-ink)', tagline: '만 나이 · D-Day · 전역일',
    tools: [
      { href: '/tools/date/server-time', icon: '⏱️', lineIcon: 'clock-bolt', name: '실시간 서버 시간', desc: '수강신청·티켓팅을 위한 NTP 동기화 KST를 밀리초로. 카운트다운·알림음 포함.', badge: 'new' },
      { href: '/tools/date/age',         icon: '🎂', lineIcon: 'calendar-user', name: '나이 계산기', desc: '만 나이·D-day·1만일 기념·인생 통계·기대수명 기준 남은 시간까지 한 화면에.' },
      { href: '/tools/date/dday',        icon: '📅', lineIcon: 'calendar-event', name: 'D-Day 계산기', desc: '여러 D-day 저장 + 진행률·평일·영업일 페이스 + 반복 D-day.' },
      { href: '/tools/date/holiday-bridge', icon: '🌉', lineIcon: 'calendar-star', name: '징검다리 연휴 플래너', desc: '보유 연차로 2026~2030 공휴일·대체공휴일에 맞춰 가장 길게 쉬는 연차 배치 추천 + 효율배수·공짜 연휴·미니 캘린더.', badge: 'new' },
      { href: '/tools/date/military',    icon: '🎖️', lineIcon: 'military-rank', name: '군대 전역일 계산기', desc: '입대일 기준 전역일과 복무율을 시각화.' },
      { href: '/tools/date/history-era', icon: '📜', lineIcon: 'hourglass', name: '연호·연대 변환기',   desc: '단기·불기·조선왕·간지·일본·중국 연호 동시 변환 + 단군~현재 통합 연표.' },
      { href: '/tools/date/lunar',       icon: '🌙', lineIcon: 'moon', name: '양력 음력 변환기',         desc: '양력 ↔ 음력 자유 변환 + 60갑자 간지·띠 자동.' },
      { href: '/tools/date/jet-lag',     icon: '✈️', lineIcon: 'plane-arrival', name: '시차 적응 계산기',          desc: '여행 전·중·후 시차 적응 일정과 수면 타이밍 자동 가이드.' },
      { href: '/tools/date/timezone',    icon: '🌐', lineIcon: 'world', name: '시간대(타임존) 변환기',     desc: 'UTC·KST·EST·PST·BST·시드니·인도(+5:30)·이란·네팔(+5:45) 동시 변환. DST 자동, 회의 슬롯 추천.', badge: 'new' },
      { href: '/tools/date/schengen',    icon: '🇪🇺', lineIcon: 'e-passport', name: '쉥겐 체류일 계산기',         desc: '유럽 무비자 90/180일 규칙 — 출입국 기록으로 남은 체류일·연속 체류·다음 입국 가능일 자동 계산.', badge: 'new' },
    ],
  },
  {
    id: 'art', icon: '🎨', name: '예술·창작', color: 'var(--cat-art)', ink: 'var(--cat-art-ink)', tagline: '음악 · 색상 · 글자수',
    tools: [
      /* 🎵 음악 */
      { href: '/tools/art/vocal-range', icon: '🎤', lineIcon: 'microphone', name: '음역대 측정기', desc: '마이크로 실시간 음정 감지로 내 최저·최고음 측정 + 한국 노래 30+곡 키 매칭.', badge: 'new' },
      { href: '/tools/art/frequency', icon: '🎵', lineIcon: 'wave-sine', name: '주파수↔음정 변환기',    desc: 'Hz ↔ 음정 변환 + MIDI 번호와 파장 계산. 튜닝과 사운드 디자인용.' },
      { href: '/tools/art/capo',      icon: '🎸', lineIcon: 'guitar-pick', name: '기타 카포 계산기', desc: '원곡 키와 카포 위치로 변환된 코드 + 쉬운 코드 추천.' },
      { href: '/tools/art/tap-tempo', icon: '👆', lineIcon: 'metronome', name: '탭 템포 계산기',         desc: '박자에 맞춰 탭하면 BPM 자동 측정 + 메트로놈·음표별 딜레이 ms 계산.', badge: 'hot' },
      { href: '/tools/art/chord',     icon: '🎹', lineIcon: 'music', name: '코드 구성음 계산기',     desc: 'Cmaj7·Dm7 등 코드의 구성음과 역방향 검색 + 다이아토닉 코드표.' },
      { href: '/tools/art/scale',     icon: '🎼', lineIcon: 'piano', name: '스케일 음계 계산기',     desc: '12키 × 12스케일 + 피아노·기타 지판 시각화 + 7 모드 비교와 소리 재생.', badge: 'new' },
      /* 🎨 디자인·미술 */
      { href: '/tools/art/color',     icon: '🎨', lineIcon: 'color-picker', name: '색상 코드 변환기', desc: 'HEX·RGB·HSL·OKLCH 변환 + WCAG 대비비 + 팔레트·Tailwind 매칭·이미지 색 추출.', badge: 'hot' },
      { href: '/tools/art/gradient-generator', icon: '🌈', lineIcon: 'blend-mode', name: 'CSS 그라디언트 생성기', desc: 'Linear·Radial·Conic·Mesh 5종 × OKLCH·LAB 보간 + Tailwind/SwiftUI/Flutter 코드.', badge: 'new' },
      { href: '/tools/art/golden-ratio',  icon: '🌀', lineIcon: 'spiral', name: '황금 비율 계산기',    desc: 'φ = 1.618 가로·세로 + 황금 직사각형·나선 시각화 + 16:9·A4·인스타·유튜브 비교.' },
      { href: '/tools/art/paint-mix', icon: '🎨', lineIcon: 'color-filter', name: '색상 혼합 계산기', desc: '물감·빛·RYB 색 혼합 시뮬 + ml/g 분량 환산 + ΔE 색 매칭과 자주 쓰는 레시피.', badge: 'new' },
      { href: '/tools/art/knit-gauge', icon: '🧶', lineIcon: 'needle-thread', name: '뜨개질 게이지 계산기', desc: '10cm² 게이지로 패턴 코·단수 변환 + 한국 사이즈별 코 계산·늘림 균등 분배.', badge: 'new' },
      { href: '/tools/art/exposure',  icon: '📸', lineIcon: 'aperture', name: '사진 노출 계산기',    desc: '조리개·셔터·ISO 3축을 자유롭게 + 옵션 잠금으로 등가 노출 시뮬. ND·Sunny 16 포함.', badge: 'new' },
      { href: '/tools/art/fov',       icon: '📷', lineIcon: 'angle', name: '카메라 화각 계산기', desc: '풀프레임~스마트폰 7종 센서 × 4-800mm 35mm 환산 + 화각·시야 너비·등가 조리개.', badge: 'new' },
      { href: '/tools/art/print-resolution', icon: '🖨️', lineIcon: 'printer', name: '인쇄 해상도 계산기', desc: '인쇄 크기·용도(DPI)로 필요한 최소 픽셀·메가픽셀 + 내 이미지로 인쇄 품질 역산과 품질별 최대 크기.', badge: 'new' },
      /* ✍️ 글쓰기·콘텐츠 */
      { href: '/tools/art/charcount', icon: '🔡', lineIcon: 'text-size', name: '글자수 세기',          desc: '공백 포함·제외 실시간 카운트. SNS·자소서·논문 글자 수 체크.', badge: 'hot' },
      { href: '/tools/art/lorem',     icon: '📝', lineIcon: 'file-text', name: '더미 텍스트 생성기', desc: '문단·버튼·카드·리뷰·JSON 더미를 UI 목업에 바로 붙여 쓸 수 있게.' },
      { href: '/tools/art/morse-code', icon: '📡', lineIcon: 'antenna', name: '모스 부호·NATO 변환기', desc: '한글·영문 모스 부호 양방향 변환 + 소리·빛 재생·SOS + NATO 음성기호(Alfa·Bravo) 철자 변환.', badge: 'new' },
      { href: '/tools/art/hieroglyph', icon: '📜', lineIcon: 'ankh', name: '이집트 상형문자 이름 변환기', desc: '한글·영문 이름을 고대 이집트 단자음 기호로 바꿔 카르투슈에 담아요. 기호마다 소리·그림·가디너 번호와 복사·이미지 공유.', addedAt: '2026-12-09' },
    ],
  },
  {
    id: 'edu', icon: '🔬', name: '교육·학습', color: 'var(--cat-edu)', ink: 'var(--cat-edu-ink)', tagline: '학점 환산 · 복습 간격',
    tools: [
      { href: '/tools/edu/planet-comparison', icon: '🪐', lineIcon: 'planet', name: '행성 비교 계산기', desc: '8개 행성에서 내 몸무게·나이·하루 길이가 어떻게 달라지는지 시각화.', badge: 'hot' },
      { href: '/tools/edu/cosmic-calendar',   icon: '🌌', lineIcon: 'galaxy', name: '코스믹 캘린더',     desc: '138억 년 우주 역사를 1년 달력으로 압축한 인터랙티브 타임라인.' },
      { href: '/tools/edu/circuit-simulator', icon: '⚡', lineIcon: 'circuit-resistor', name: '옴의 법칙 계산기', desc: '직렬·병렬 회로 전압·전류·저항·전력 시각화 + 단계별 풀이와 빈출 7문제.' },
      { href: '/tools/edu/sound-speed',        icon: '🔊', lineIcon: 'speakerphone', name: '음속 계산기',     desc: '천둥·번개 거리·소리 도달 시간·반향·RT60. 빛 vs 소리를 직관적으로.' },
      { href: '/tools/edu/room-mode',          icon: '🔊', lineIcon: 'device-speaker', name: '룸 모드 계산기',       desc: '방 가로·세로·높이로 축방향·접선·사선 모드 + 슈로더 주파수와 베이스 트랩 가이드.', badge: 'new' },
      { href: '/tools/edu/review-interval',    icon: '🧠', lineIcon: 'repeat', name: '복습 간격 계산기',     desc: '에빙하우스 망각곡선·SM-2 알고리즘으로 다음 복습일 자동 + 학습 항목 관리.', badge: 'hot' },
      { href: '/tools/edu/cognitive-test',     icon: '🧠', lineIcon: 'brain', name: '인지 능력 테스트',     desc: '반응속도·스트룹·이중 과제로 집중력과 인지 처리 속도를 게임처럼 측정.' },
      { href: '/tools/edu/fermi-estimate',     icon: '🧮', lineIcon: 'zoom-question', name: '페르미 추정 계산기',   desc: '막막한 문제를 변수로 쪼개고 시나리오로 비교해 대략 답을 추정하는 사고력 훈련.' },
      { href: '/tools/edu/gpa-converter',       icon: '🎓', lineIcon: 'school', name: '학점(GPA) 환산기',     desc: '한국 4.5·4.3 ↔ 미국 4.0 ↔ 영국 학위 등급. WES·비례·평어 3방식 동시 비교 + 한국 대학별 만점 가이드.', badge: 'new' },
      { href: '/tools/edu/sig-figs',            icon: '📏', lineIcon: 'decimal', name: '유효숫자·과학적 표기 계산기', desc: '유효숫자 판별·반올림·오차 전파 + 과학적 표기·SI 접두어·과학 단위 환산·물리 상수표.', badge: 'new' },
      { href: '/tools/edu/nesin-5grade',        icon: '📊', lineIcon: 'list-numbers', name: '내신 5등급제 계산기', desc: '2025 고1부터 적용 내신 5등급 이수단위 가중 평균 + 구 9등급 환산 병기 + 성취도 A~E. 석차·재적수·단위만 입력.', badge: 'new' },
    ],
  },
  {
    id: 'dev', icon: '🖥️', name: '개발자', color: 'var(--cat-dev)', ink: 'var(--cat-dev-ink)', tagline: 'JSON · 정규식 · Base64',
    tools: [
      { href: '/tools/dev/base64',    icon: '🔐', lineIcon: 'file-code', name: 'Base64 인코더/디코더', desc: '텍스트 ↔ Base64 즉시 변환 + URL 안전 모드.' },
      { href: '/tools/dev/json',      icon: '📋', lineIcon: 'braces', name: 'JSON 포맷터',          desc: 'JSON 정렬·압축·검증·트리 뷰·TS 인터페이스·CSV + YAML↔JSON 양방향 변환.' },
      { href: '/tools/dev/css-converter', icon: '🎨', lineIcon: 'file-type-css', name: 'CSS 단위 변환기',    desc: 'px·rem·em 변환 + clamp()·aspect-ratio 자동 생성.' },
      { href: '/tools/dev/number-base',   icon: '🔢', lineIcon: 'binary', name: '진법 변환기',       desc: '2·8·10·16진 변환 + 비트 시각화 + 2의 보수·ASCII·비트 연산.' },
      { href: '/tools/dev/hash', icon: '🔒', lineIcon: 'hash', name: '해시 생성기', desc: 'MD5·SHA-1·SHA-256·SHA-512 동시 + HMAC 서명·파일 무결성·SRI 해시. 전부 브라우저 처리.', badge: 'new' },
      { href: '/tools/dev/regex', icon: '🔍', lineIcon: 'regex', name: '정규식 테스트기', desc: 'JavaScript 정규식 실시간 매칭·하이라이트 + 캡처·치환·분할 + 한국 데이터 패턴 30+.', badge: 'new' },
      { href: '/tools/dev/url-encode', icon: '🔗', lineIcon: 'link', name: 'URL 인코더/디코더', desc: 'URL 인코드/디코드 + URL 분해와 쿼리 파라미터 표 편집. UTM·추적 파라미터 일괄 정리.', badge: 'new' },
      { href: '/tools/dev/curl', icon: '🌀', lineIcon: 'terminal-2', name: 'cURL 변환기', desc: 'cURL 명령어를 fetch·axios·Python·Node·Go 5 언어로 즉시 변환. 한국 API 12개 예시.', badge: 'new' },
      { href: '/tools/dev/http-status', icon: '🌐', lineIcon: 'world-www', name: 'HTTP 상태 코드 검색기', desc: 'HTTP 65+ 상태 코드 한국어 설명·발생 시기·해결 힌트. CORS·JWT·Lambda 시나리오.', badge: 'new' },
      { href: '/tools/dev/network-test', icon: '🌐', lineIcon: 'wifi', name: '인터넷 회선 진단', desc: '핑·지터·요청 실패율로 티켓팅·수강신청에 쓸 회선인지 판정. 다운로드·예매처 연결은 참고로 표시.', badge: 'new' },
      { href: '/tools/dev/token-counter', icon: '🪙', lineIcon: 'sparkles', name: 'AI 토큰 카운터', desc: 'GPT·Claude·Gemini 토큰 수와 컨텍스트 사용량 동시 추정 + 입력·출력 단가 반영 API 비용. 한국어 비효율 인사이트.', badge: 'new' },
      { href: '/tools/dev/llm-vram', icon: '🧠', lineIcon: 'cpu', name: '로컬 LLM VRAM 계산기', desc: 'GGUF 양자화별 가중치 + KV 캐시 + 오버헤드로 필요 VRAM 계산 — Llama·Qwen·Gemma·EXAONE 프리셋 + RTX·Mac 적합 판정.', badge: 'new' },
      { href: '/tools/dev/llm-speed', icon: '🏎️', lineIcon: 'gauge', name: '로컬 LLM 속도·전기요금 계산기', desc: 'GPU·Mac 메모리 대역폭과 모델 크기로 초당 생성 토큰(tok/s)을 추정하고 하루·한 달 전기요금까지. llama.cpp 공개 실측으로 보정.', addedAt: '2026-12-09' },
      { href: '/tools/dev/og-preview', icon: '🖼️', lineIcon: 'photo', name: 'OG 미리보기 시뮬레이터', desc: '카카오톡·페이스북·X·LinkedIn·Slack에서 공유될 때의 카드를 한 화면에. 메타태그 검증 + 코드 생성 + 카카오톡 캐시 가이드.', badge: 'new' },
      { href: '/tools/dev/keyboard-layout', icon: '⌨️', lineIcon: 'keyboard', name: '한영타 변환기', desc: '한영키 안 누르고 친 오타 복원 (dkssud → 안녕). 영문↔한글 양방향 + 겹받침·겹모음 처리.', badge: 'new' },
      { href: '/tools/dev/jwt', icon: '🔑', lineIcon: 'shield-lock', name: 'JWT 디코더', desc: 'JWT header·payload 클레임 표시 + exp·iat·nbf KST 환산·만료 여부. 서명 검증은 안 함, 전부 브라우저 처리.', badge: 'new' },
      { href: '/tools/dev/cron', icon: '⏱️', lineIcon: 'clock-cog', name: 'Cron 표현식 생성기·해석기', desc: '크론 표현식을 한국어로 해석하고 다음 실행 시각을 KST로 계산. 빌더·프리셋·요일/월 별칭 지원.', badge: 'new' },
    ],
  },
]

// 전체 툴 flat 배열 (검색·홈 인기 툴용)
export const allTools: Tool[] = categories.flatMap(c => c.tools)

// 총 툴 수
export const totalTools = allTools.length
