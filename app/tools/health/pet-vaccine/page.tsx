import PetVaccineClient from './PetVaccineClient'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from '@/components/ToolSection'
import Faq from '@/components/Faq'
import Disclaimer from '@/components/Disclaimer'
import Callout from '@/components/Callout'
import DataFigure from '@/components/DataFigure'
import RelatedTools from '@/components/RelatedTools'
import UpdatedMeta from '@/components/UpdatedMeta'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'
import { todayStr } from '@/lib/date'
import { VACCINES, CLASS_LABEL, WSAVA, RABIES, RABIES_LAW, seriesWeeks, type Species } from './petVaccineData'

export const metadata = buildMetadata({
  path: '/tools/health/pet-vaccine',
  title: '반려동물 예방접종 일정 계산기 — 강아지·고양이 종합백신·광견병 날짜',
  description:
    '생일만 넣으면 강아지·고양이 종합백신 차수별 날짜와 26주 추가·3년 주기, 광견병 접종일을 D-day로. WSAVA 2024 지침과 가축전염병 예방법 기준, 캘린더 파일 저장.',
  keywords: [
    '강아지 예방접종', '고양이 예방접종', '강아지 종합백신', '강아지 접종 일정', '고양이 종합백신',
    '광견병 접종', '반려동물 예방접종', 'DHPPL', 'WSAVA', '강아지 백신 스케줄',
  ],
})

/* 해설의 숫자는 계산기와 같은 함수(seriesWeeks)로 만든다 — 계산기 결과와 항상 같다 */
const START_ROWS = [WSAVA.coreStartMinWeeks, WSAVA.coreStartMaxWeeks].flatMap(start =>
  ([2, 3, 4] as const).map(iv => ({ start, iv, weeks: seriesWeeks(start, iv) })))
const KR_FIVE_FROM6 = seriesWeeks(6, 2) // 정책브리핑 '6~8주부터 2주 간격 5차'를 6주에 시작하면
const KR_FIVE_FROM8 = seriesWeeks(8, 2)
const EX = seriesWeeks(8, 3) // 해설 예시 — 생후 8주에 데려와 3주 간격
const wk = (a: number[]) => a.map(w => `${w}주`).join('·')
const SPECIES_TITLE: Record<Species, string> = { dog: '강아지', cat: '고양이' }

const FAQ_LD = [
  {
    q: '종합백신은 꼭 5차까지 맞아야 하나요?',
    a: `횟수보다 <strong>마지막 기초 접종이 생후 ${WSAVA.finalMinWeeks}주 이상</strong>이냐가 중요합니다. WSAVA 2024 지침은 ${WSAVA.coreStartMinWeeks}~${WSAVA.coreStartMaxWeeks}주에 시작해 ${WSAVA.intervalMinWeeks}~${WSAVA.intervalMaxWeeks}주마다 맞히고 ${WSAVA.finalMinWeeks}주 이상에서 끝내라고 해서, 시작 나이와 간격에 따라 횟수가 달라집니다. 예를 들어 ${WSAVA.coreStartMinWeeks}주에 시작해 2주 간격이면 ${wk(KR_FIVE_FROM6)}로 ${KR_FIVE_FROM6.length}회, 8주에 시작해 4주 간격이면 ${wk(seriesWeeks(8, 4))}로 ${seriesWeeks(8, 4).length}회입니다. 그 뒤 ${WSAVA.boosterWeeks}주(약 6개월)에 한 번 더 맞히거나 20주 이후 항체검사로 보호를 확인합니다.`,
  },
  {
    q: '성견·성묘가 되면 종합백신을 매년 맞아야 하나요?',
    a: `WSAVA 2024 지침은 약독화 생백신(MLV) 코어 백신에 한 번 제대로 반응한 개는 여러 해 면역이 유지된다며 <strong>${WSAVA.boosterWeeks}주 접종 뒤 3살에, 그 뒤로는 3년보다 자주 맞히지 않도록</strong> 권합니다. 고양이도 혼자 지내는 실내묘는 3년 이상 간격이고, 호텔·바깥 출입이 잦은 고양이는 허피스·칼리시만 매년까지 맞힐 수 있습니다. 다만 국내 안내(정책브리핑 2022)는 혼합백신을 1년에 1회로 소개하고, 제품 설명서와 병원 방침도 달라서 실제 주기는 수의사와 정하세요. 항체검사로 추가 접종이 필요한지 확인하는 방법도 있습니다.`,
  },
  {
    q: '광견병 주사는 꼭 맞아야 하나요? 언제부터 맞나요?',
    a: `${RABIES_LAW.lawName}은 개와 고양이를 가축으로 보고(법 제2조, 시행령 제2조), 시장·군수·구청장이 예방접종을 명령할 수 있게 합니다(${RABIES_LAW.order}). 광견병 예방주사를 맞지 않은 개·고양이가 건물 밖을 돌아다니면 소유자 부담으로 억류·살처분 등 조치를 할 수 있고(${RABIES_LAW.roaming}), 명령을 어기면 과태료 대상입니다(${RABIES_LAW.fine}). 정책브리핑 안내는 <strong>생후 ${RABIES.firstMonths}개월 이후 접종, 그 뒤 1년에 1회</strong>입니다. 접종 나이·기간은 법률에 숫자로 있지 않고 시·군·구 고시로 정하므로 사는 곳의 고시도 확인하세요.`,
  },
  {
    q: '접종 날짜를 놓쳤어요. 처음부터 다시 맞아야 하나요?',
    a: `WSAVA 지침은 앞서 몇 번을 맞았든 <strong>마지막 기초 접종을 ${WSAVA.finalMinWeeks}주 이상에 맞히는 것</strong>을 기준으로 삼습니다. 계산기에 이미 맞은 횟수와 마지막으로 맞은 날을 넣으면 거기서 이어 가는 날짜를 다시 계산하고, 지난 예정일은 오늘로 당겨 보여 줍니다. 오래 끊긴 성견은 1회, 성묘는 2~4주 간격 2회를 권하는 지침 내용도 반영했습니다. 논코어·렙토스피라 백신은 오래 끊겼으면 2~4주 간격 2회로 다시 시작하라는 것이 지침의 권고라 병원과 상의하세요.`,
  },
  {
    q: '집 밖에 안 나가는 고양이도 백신을 맞아야 하나요?',
    a: '범백·허피스·칼리시 백신은 WSAVA가 모든 고양이에게 권하는 코어 백신입니다. 다만 혼자 지내는 실내묘는 ‘저위험’으로 보아 성묘의 추가 접종을 3년 이상 간격으로 맞히고, 바깥 출입·호텔·여러 마리 생활이면 허피스·칼리시를 더 자주(최대 매년) 맞히는 것을 고려합니다. 백혈병(FeLV) 백신은 유행 지역에서 1살 미만과 바깥 출입하는 성묘에게 코어이고, 접종 전에 FeLV 음성인지 검사합니다.',
  },
  {
    q: '코로나 장염·켄넬코프 백신은 꼭 맞아야 하나요?',
    a: '켄넬코프(보르데텔라·파라인플루엔자) 백신은 WSAVA 분류로 논코어라 생활에 따라 정합니다. 감염을 막지는 못하고 증상을 줄여 주며, 코·입으로 넣는 백신은 1회, 주사 백신은 2~4주 간격 2회 뒤 매년 맞힙니다. 코로나 장염(개 코로나바이러스) 백신은 WSAVA 2024 지침이 ‘권장하지 않음’으로 분류합니다 — 성견에서 중요한 원인이라는 근거가 약하고 강아지 설사는 대개 가볍다는 이유입니다. 국내 안내 자료에는 기본 접종으로 소개되기도 하니 수의사와 상의하세요.',
  },
]

export default function PetVaccinePage() {
  return (
    <ToolPage width={760} slug="/tools/health/pet-vaccine">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/health/pet-vaccine" />반려동물 예방접종 일정 계산기
      </h1>
      <p className="tp-lead">
        생일과 이미 맞은 접종을 넣으면 강아지·고양이 <strong style={{ color: 'var(--text)' }}>종합백신 차수별 날짜·26주 추가·3년 주기와 광견병 접종일</strong>을 D-day로 보여 줍니다.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis={`WSAVA 2024 개·고양이 백신 지침 — 종합백신(코어) ${WSAVA.coreStartMinWeeks}~${WSAVA.coreStartMaxWeeks}주 시작·${WSAVA.intervalMinWeeks}~${WSAVA.intervalMaxWeeks}주 간격·마지막 ${WSAVA.finalMinWeeks}주 이상·${WSAVA.boosterWeeks}주 추가·3살 뒤 3년 주기 · 광견병은 가축전염병 예방법(제15조·제20조 제4항·제60조)과 시·군·구 접종 명령 고시, 일정은 정책브리핑(2022-03-07) '생후 3개월 이후·1년에 1회'`}
        sources={[
          { label: 'WSAVA — 2024 개·고양이 백신 지침(PDF)', href: 'https://wsava.org/wp-content/uploads/2024/04/WSAVA-Vaccination-guidelines-2024.pdf' },
          { label: 'WSAVA — 개 백신 요약표(PDF)', href: 'https://wsava.org/wp-content/uploads/2025/06/Dogs-Vaccination-Table.pdf' },
          { label: 'WSAVA — 고양이 백신 요약표(PDF)', href: 'https://wsava.org/wp-content/uploads/2025/06/Cats-Vaccination-Table.pdf' },
          { label: '국가법령정보센터 — 가축전염병 예방법', href: 'https://www.law.go.kr/법령/가축전염병예방법' },
          { label: '정책브리핑 — 반려동물 건강, 이렇게 챙겨요(2022)', href: 'https://www.korea.kr/news/cultureColumnView.do?newsId=148899015' },
        ]}
      />

      <PetVaccineClient buildDate={todayStr()} />

      <GuideDivider />

      <h2 className="g-h2">코어 백신과 논코어 백신 — 누구나 맞는 것과 생활 따라 정하는 것</h2>
      <p className="g-p">
        세계소동물수의사회(WSAVA) 2024 지침은 백신을 세 갈래로 나눕니다. <strong>코어 백신</strong>은 사는 곳과 생활을 따져 본 뒤에도 모든 개·고양이가 맞아야 하는 백신으로,
        개는 홍역(CDV)·전염성 간염(CAV)·파보(CPV), 고양이는 범백(FPV)·칼리시(FCV)·허피스(FHV)입니다. 흔히 &lsquo;종합백신&rsquo;이라 부르는 주사가 이 코어 백신을 묶은 것이고,
        이 계산기의 날짜도 코어 백신과 광견병만 만듭니다. 광견병은 병이 있는 지역에서 개·고양이 모두의 코어입니다.
      </p>
      <p className="g-p">
        2024년판에서 달라진 점은 개 렙토스피라와 고양이 백혈병(FeLV)입니다. 렙토스피라는 병이 있고 원인 혈청군에 맞는 백신이 있는 지역에서 모든 개에게 권하는 코어로,
        백혈병은 유행 지역의 1살 미만 고양이와 바깥에 나가는 성묘에게 코어로 바뀌었습니다. <strong>논코어 백신</strong>은 사는 곳이나 생활(바깥 출입, 여러 마리와 함께 지냄)
        때문에 특정 병에 걸릴 위험이 있을 때만 권하는 백신이고, 근거가 부족해 어디에서도 권하지 않는 백신은 &lsquo;권장하지 않음&rsquo;으로 따로 둡니다.
      </p>
      {(['dog', 'cat'] as Species[]).map((sp, i) => (
        <DataFigure key={sp} n={i + 1} title={`${SPECIES_TITLE[sp]} 백신 분류 — WSAVA 2024`} source={<>자료: WSAVA 2024 지침 표 1·2와 요약표 — 계산기의 &lsquo;상의할 백신&rsquo; 카드와 같은 데이터</>}>
          <table>
            <thead>
              <tr><th scope="col">백신</th><th scope="col">분류</th><th scope="col">접종 시점(요약)</th></tr>
            </thead>
            <tbody>
              {VACCINES.filter(v => v.species === sp).map(v => (
                <tr key={v.name}>
                  <th scope="row" className="wrap">{v.name}</th>
                  <td className={v.cls === 'core' ? 'em wrap' : 'wrap'}>{CLASS_LABEL[v.cls]}</td>
                  <td className="wrap">{v.timing === '—' ? (v.when ?? '—') : v.timing}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataFigure>
      ))}

      <h2 className="g-h2">왜 마지막 접종이 생후 {WSAVA.finalMinWeeks}주 이후여야 하나</h2>
      <p className="g-p">
        갓 태어난 강아지·고양이는 어미 젖으로 받은 항체(모체 이행 항체)로 한동안 보호받는데, 이 항체가 백신 바이러스도 함께 막아 버립니다. 항체가 언제 줄어드는지는
        같은 배에서 난 형제끼리도 다르기 때문에, 지침은 한 번에 끝내지 않고 <strong>{WSAVA.intervalMinWeeks}~{WSAVA.intervalMaxWeeks}주마다 여러 번 맞혀 마지막을 {WSAVA.finalMinWeeks}주 이상에</strong> 두라고 합니다.
        {WSAVA.finalMinWeeks}주쯤이면 대부분의 새끼에서 모체 항체가 충분히 줄어 백신에 반응할 수 있어서, 기초 접종 가운데 가장 중요한 한 번이 바로 이 접종입니다.
        간격을 짧게 할수록 보호받지 못하는 틈이 줄지만 2주보다 자주 맞히는 것은 권하지 않고, 위험이 특히 높은 지역에서는 마지막을 18~{WSAVA.highRiskFinalWeeks}주로 늦추기도 합니다.
      </p>
      <p className="g-p">
        일부 제품은 10주나 12주에 기초 접종을 끝내도록 허가되어 있지만, WSAVA는 이런 &lsquo;이른 마무리&rsquo;를 권하지 않습니다. 그리고 {WSAVA.finalMinWeeks}주 이후에 맞혀도 소수는 모체 항체가 남아 반응하지 못할 수 있어,
        마지막 접종 4주 뒤({WSAVA.serologyFromWeeks}주 이후) 항체검사를 하거나 <strong>{WSAVA.boosterWeeks}주(약 6개월) 무렵 한 번 더</strong> 맞히라고 권합니다. 예전에 1살 무렵(12~16개월) 맞히던 첫 추가 접종을
        앞당긴 것으로, 맞는 횟수는 늘지 않고 보호받지 못하는 기간만 줄어듭니다. 아래 표는 시작 나이와 간격에 따라 기초 접종이 몇 번, 몇 주에 놓이는지 계산기와 같은 규칙으로 계산한 것입니다.
      </p>
      <DataFigure n={3} title="첫 접종 나이·간격별 기초 접종 주령" unit="단위: 생후 주" source={<>자료: WSAVA 2024(마지막 접종 {WSAVA.finalMinWeeks}주 이상) — 계산기와 같은 함수로 계산, 그 뒤 {WSAVA.boosterWeeks}주 추가는 표에서 뺌</>}>
        <table>
          <thead>
            <tr><th scope="col">시작</th><th scope="col">간격</th><th scope="col">접종 주령</th><th scope="col" className="r">횟수</th></tr>
          </thead>
          <tbody>
            {START_ROWS.map(r => (
              <tr key={`${r.start}-${r.iv}`}>
                <th scope="row">{r.start}주</th>
                <td>{r.iv}주</td>
                <td className="wrap">{wk(r.weeks)}</td>
                <td className="r em">{r.weeks.length}회</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        국내 안내 자료(정책브리핑 2022)는 혼합백신을 &lsquo;생후 6~8주부터 2주 간격으로 5차까지&rsquo;로 소개합니다. 같은 규칙을 대 보면 8주에 시작한 경우 5차가 {KR_FIVE_FROM8[4]}주라
        WSAVA 조건과 맞지만, 6주에 시작하면 5차가 {KR_FIVE_FROM6[4]}주에 놓여 {WSAVA.finalMinWeeks}주 이상 접종이 한 번 더 필요합니다. 생후 8주에 데려와 3주 간격으로 맞히면 {wk(EX)}로 {EX.length}회,
        이어서 {WSAVA.boosterWeeks}주 추가가 들어갑니다. 기초 접종을 마치기 전이라도 사회화는 대개 시작할 수 있다는 것이 지침의 입장이지만, 조심스러운 환경에서 하되 집 밖의 오염됐을 수 있는 곳은 피하고
        건강한 강아지와 접종을 마친 성견만 만나게 하라고 덧붙입니다.
      </p>

      <h2 className="g-h2">성견·성묘 추가 접종 주기</h2>
      <p className="g-p">
        약독화 생백신(MLV) 코어 백신에 제대로 반응한 개는 추가 접종 없이도 여러 해 튼튼한 면역을 유지합니다. 그래서 WSAVA는 {WSAVA.boosterWeeks}주 추가 접종 뒤 다음 접종을
        <strong> 3살에, 그 뒤로는 3년보다 자주 하지 않도록</strong>{' '}권합니다(26주 접종 3년 뒤인 3살 반 대신 3살로 당기는 것은 연 1회 건강검진과 맞추기 위한 편의).
        불활화(사백신) 코어 백신은 생백신만큼 오래가지 않으므로 이 주기는 생백신 기준입니다. 계산기의 &lsquo;3살&rsquo; 줄과 &lsquo;이후 3년마다&rsquo; 안내가 이 내용입니다.
      </p>
      <p className="g-p">
        고양이는 범백 면역은 오래가지만 허피스·칼리시 면역은 부분적이고, 호텔에 맡겨지는 스트레스로 약해질 수 있습니다. 혼자 지내며 호텔에 가지 않는 실내묘는 3년 이상 간격,
        호텔·바깥 출입·다른 고양이와 접촉이 잦은 고양이는 범백은 3년보다 자주 하지 않되 허피스·칼리시는 <strong>매년까지</strong> 맞힐 수 있고, 호텔에 맡기기 1~2주 전에 맞히면 좋다고 합니다.
        논코어 백신은 대개 매년 맞혀야 효과가 유지되고, 오래 끊겼으면 2~4주 간격 2회로 다시 시작합니다.
      </p>
      <Callout tone="note" title="국내 안내·제품 설명서와 다를 때">
        정책브리핑(2022)은 혼합백신을 &lsquo;추후 1년에 1회&rsquo;로 소개하고, 제품 설명서의 추가 접종 주기도 제품마다 다릅니다. 지침도 법이나 제품 기준과 부딪히면 그쪽을 따르도록 하므로,
        실제 주기는 다니는 동물병원과 정하세요. 추가 접종이 꼭 필요한지 항체검사로 확인하는 방법도 있습니다.
      </Callout>

      <h2 className="g-h2">광견병 — 법이 정한 것과 사는 곳 고시</h2>
      <p className="g-p">
        {RABIES_LAW.lawName}은 개를 가축으로, 광견병을 제2종 가축전염병으로 정하고(법 제2조), 시행령은 고양이도 가축에 넣습니다(시행령 제2조).
        시장·군수·구청장은 전염병을 막는 데 필요하면 예방접종을 명령할 수 있고({RABIES_LAW.order}), 명령을 하려면 실시 {RABIES_LAW.noticeDays}일 전까지 목적·지역·대상 가축과 병·실시 기간을 고시해야 합니다({RABIES_LAW.notice}).
        특히 <strong>광견병 예방주사를 맞지 않은 개·고양이가 건물 밖에서 돌아다니면</strong> 소유자 부담으로 억류하거나 살처분 등 필요한 조치를 할 수 있고({RABIES_LAW.roaming}),
        접종 명령을 어기면 {RABIES_LAW.fineCapManwon.toLocaleString('ko-KR')}만원 이하의 과태료 대상입니다({RABIES_LAW.fine} — 구체 금액은 시행령 제16조의 별표 3 부과기준).
      </p>
      <p className="g-p">
        다만 법률·시행령·시행규칙 어디에도 &lsquo;몇 개월부터, 몇 년마다&rsquo;라는 숫자는 없습니다. 접종 나이와 기간은 시·군·구가 내는 접종 명령 고시에 들어가므로 사는 곳 시·군·구청 누리집의 고시·공고나
        동물병원에서 확인하세요. 계산기는 정책브리핑 안내인 <strong>생후 {RABIES.firstMonths}개월 이후 첫 접종, 그 뒤 1년에 1회</strong>로 날짜를 만듭니다. WSAVA 지침도 일부 지역에서 12주에 첫 접종,
        1년 뒤 추가를 권하고 1살(또는 첫 접종 1년 뒤) 추가는 필수로 보며, 지침과 법이 다르면 법을 따르라고 합니다.
      </p>

      <h2 className="g-h2">접종 전후 주의</h2>
      <p className="g-p">
        정책브리핑 안내는 <strong>급격한 환경 변화가 있으면 적응 기간을 가진 뒤</strong> 접종하라고 합니다. WSAVA 지침이 꼽는 흔한 부작용은 주사 자리의 통증·부기와
        기운 없음·식욕 저하·발열·구토 같은 가벼운 반응이고, 두드러기와 아나필락시스(급성 알레르기)는 드뭅니다. 지침이 소개한 일본 연구(동물병원 573곳, 광견병을 뺀 개 혼합백신 접종 57,300건)에서는
        1만 마리당 62.7마리꼴로 부작용이 보고됐고, 그 83.3%가 접종 12시간 안에 나타났습니다. 아나필락시스는 모두 접종 60분 안에, 거의 절반(46.3%)은 5분 안에 시작됐습니다.
      </p>
      <p className="g-p">
        그래서 접종한 날은 곁에서 지켜보는 것이 좋고, 얼굴이 붓거나 두드러기가 돋는 등 반응이 보이면 바로 접종한 동물병원에 연락하세요. 지침은 미국의 약 500만 마리 자료를 들어
        프렌치 불도그·닥스훈트·보스턴 테리어 같은 일부 품종의 급성 부작용 위험이 높았고, 체중 5kg 미만의 작은 개가 한 번에 여러 백신을 맞을 때 특히 위험했다고 적습니다.
        같은 날 몇 가지를 맞힐지는 수의사와 상의하세요. 임신한 고양이와 생후 4주 미만 새끼 고양이에게는 생백신을 쓰지 않습니다.
      </p>

      <Faq items={FAQ_LD} />

      <Disclaimer
        variant="medical"
        sources={[
          { label: 'WSAVA 2024 백신 지침', href: 'https://wsava.org/global-guidelines/vaccination-guidelines/' },
          { label: '국가법령정보센터 — 가축전염병 예방법', href: 'https://www.law.go.kr/법령/가축전염병예방법' },
        ]}
      >
        계산기의 날짜는 WSAVA 지침과 국내 안내를 바탕으로 한 <strong>예정일 참고값</strong>입니다. 백신 제품마다 허가된 접종 시기·간격이 다르고, 건강 상태·임신·지난 부작용에 따라 일정이 바뀔 수 있으니
        실제 접종은 동물병원 수의사의 안내를 따르세요. 광견병 접종 나이·기간은 사는 시·군·구의 접종 명령 고시를 확인하세요.
      </Disclaimer>

      <RelatedTools items={[
        { href: '/tools/health/pet', desc: '사람 나이·사료량·체중 평가' },
        { href: '/tools/health/dog-toxic-food', desc: '초콜릿·자일리톨·포도 먹었을 때' },
        { href: '/tools/date/dday', desc: '다음 접종일 D-day 따로 세기' },
      ]} />
    </ToolPage>
  )
}
