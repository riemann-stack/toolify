import Link from 'next/link'
import LunarClient from './LunarClient'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from "@/components/ToolSection"
import Faq from '@/components/Faq'
import ToolIconBadge from '@/components/ToolIconBadge'
import UpdatedMeta from '@/components/UpdatedMeta'
import Disclaimer from '@/components/Disclaimer'
import ToolPage from '@/components/ToolPage'
import { todayStr } from '@/lib/date'

export const metadata = buildMetadata({
  path: '/tools/date/lunar',
  title: '양력 음력 변환기 — 음력 생일·설날·추석 · 60갑자 간지',
  description: '양력 ↔ 음력 자유 변환 + 60갑자 간지·띠 자동 표시. 설날·추석 등 명절 양력 날짜와 윤달 계산, 제사·생일 음력 확인까지. 한국천문연구원 데이터 기준.',
  keywords: ['양력음력변환기', '양음력변환', '음력양력변환', '음력달력', '음력생일', '윤달계산', '60갑자', '간지계산', '설날 양력', '추석 양력', '음력 생일 양력'],
})

const FAQ_LD = [
              {
                q: '윤달이란 무엇인가요?',
                a: '음력은 1년이 약 354일이라 양력과 11일가량 차이가 납니다. 이를 보정하려고 2~3년에 한 번 한 달을 덧붙이는데, 이 달이 윤달입니다. 현행 규칙은 <strong>무중치윤법(無中置閏法)</strong> — 24절기 중 중기(中氣)가 들지 않는 달을 윤달로 삼으며, 결과적으로 약 19년에 7번꼴(메톤 주기 근사)이 됩니다. 예를 들어 윤4월은 「4월 다음에 다시 4월」이 한 번 더 오는 셈입니다.<br/><br/><strong>전통적으로 윤달은 「공달」</strong>이라 하여 손 없는 달로 여겨 이장(移葬)·수의 제작 등 평소 꺼리던 일을 하는 시기로 씁니다(한국민속대백과사전). 결혼은 이중적입니다 — 『동국세시기』 등 전통 문헌은 윤달 혼인을 좋다고 했지만, 현대에는 반대로 윤달 결혼을 피하는 속설도 퍼져 있습니다.',
              },
              {
                q: '음력 생일은 매년 양력으로 바뀌나요?',
                a: '네. 음력 생일은 매년 양력 날짜가 달라집니다. 예를 들어 <strong>음력 1월 1일(설날)은 2026년 2월 17일, 2027년 2월 7일, 2028년 1월 27일, 2029년 2월 13일</strong>입니다.<br/><br/>음력 1년(354~355일)이 양력보다 짧아 같은 음력 날짜는 해마다 대개 <strong>10~12일 앞당겨지고</strong>, 그 사이에 윤달이 한 번 끼면 반대로 <strong>17~20일 늦춰집니다</strong>(위 예의 2028→2029년은 2028년 윤5월 때문에 17일 늦춰짐). 그래서 양력 날짜는 약 한 달 폭 안에서 오르내립니다. 매년 본 계산기로 그해 양력 날짜를 확인해 미리 일정에 표시하는 것을 권장합니다.',
              },
              {
                q: '60갑자는 어떻게 계산되나요?',
                a: '천간 10개와 지지 12개를 순서대로 조합해 60년 주기로 순환합니다.<br/>· 2024년 = <strong>갑진(甲辰)</strong> · 청룡띠<br/>· 2025년 = <strong>을사(乙巳)</strong> · 푸른 뱀띠<br/>· 2026년 = <strong>병오(丙午)</strong> · 붉은 말띠<br/><br/>천간과 지지의 색·오행 의미가 결합되어 「청룡」, 「붉은 말」 등의 별칭으로 불리기도 합니다. 만 60세 생일을 「환갑(還甲)」이라 부르는 이유는 자기 출생 연도의 간지로 돌아오기 때문입니다.',
              },
              {
                q: '음력 생일을 양력으로 옮기면 띠가 달라질 수도 있나요?',
                a: '있습니다. <strong>띠는 음력 1월 1일(설날)을 기준</strong>으로 바뀌므로, 양력 1월~2월 초 출생자는 양력으로는 올해지만 음력으로는 전년도에 속할 수 있습니다.<br/><br/>예) 2024년 2월 5일 양력 출생 → 음력으로는 2023년(계묘·토끼띠) 12월. 본 계산기로 음력 변환 후 띠를 확인하는 것이 정확합니다.<br/><br/>참고: 설날 기준은 민속·달력 관행이며, 사주 명리에서는 <strong>입춘(2월 4일경)</strong>을 연도 경계로 삼아 결과가 다를 수 있습니다.',
              },
              {
                q: '설날·추석 양력 날짜는 매년 어떻게 정해지나요?',
                a: '설날 = 음력 1월 1일, 추석 = 음력 8월 15일로 음력 자체는 고정입니다. 양력 날짜는 그 해의 음력↔양력 매핑에 따라 결정되며, 한국천문연구원이 산출하고 정부(현재 우주항공청)가 매년 이듬해 달력의 기준인 「월력요항」으로 발표합니다.<br/><br/>1900~2049년 실측 기준 —<br/>· 설날 양력 범위 — <strong>1월 22일 ~ 2월 20일</strong><br/>· 추석 양력 범위 — <strong>9월 8일 ~ 10월 8일</strong>',
              },
              {
                q: '이 계산기의 기준은 무엇이고, 왜 2049년까지만 되나요?',
                a: '한국천문연구원(KASI) 음력 데이터와 전 구간(1900~2049년) 일치를 검증했고, 2025~2030년 국가 공휴일 발표(설날·추석·부처님오신날)와도 교차 확인했습니다. 상한이 2049년인 이유는 KASI가 확정 계산해 배포한 음양력 자료가 2050년까지이기 때문입니다.',
              },
              {
                q: '한국·중국·일본 음력이 모두 같은가요?',
                a: '대부분 같지만 다른 해가 있습니다. 음력은 「합삭(달과 태양이 일직선)」 시각이 든 날부터 한 달이 시작되는데, 각국 표준시(시차) 때문에 그 시각이 자정을 걸치면 시작일이 하루 달라집니다.<br/>· <strong>한국·중국</strong> — 시차 1시간(KST/CST). 합삭이 한국 자정 직후에 들면 하루 갈립니다. 실제로 <strong>1988·1997·2027·2028년 설날</strong>이 중국 춘절보다 하루 늦었고(2027년 한국 2/7 vs 중국 2/6), 2012년엔 윤달 배치가 달라(한국 윤3월 vs 중국 윤4월) 음력 4월 8일이 한 달 차이 났습니다. 같은 기간 추석 차이는 없었습니다.<br/>· <strong>일본</strong> — 1873년 1월 1일 메이지 개력으로 태양력 채택·음력 공식 폐지 (일부 전통 행사는 음력 사용)<br/>· <strong>베트남</strong> — UTC+7 기준 자체 음력. 1985년엔 설(Tết)이 1월 21일로 한국·중국(2월 20일)보다 <strong>한 달</strong> 빨랐고, 2007년(2/17 vs 2/18)처럼 하루 다른 해도 있습니다.',
              },
              {
                q: '음력 생일과 양력 생일 중 어느 쪽을 챙겨야 하나요?',
                a: '<strong>가족마다 다릅니다.</strong> 일반적인 패턴 —<br/>· 부모·조부모 세대 — 음력 생일을 본 생일로 인식<br/>· 1980년대 이후 출생자 — 대부분 양력 생일이 본 생일<br/>· 일부 가정 — 두 날을 모두 챙김 (양력은 친구·회사, 음력은 가족)<br/><br/>본인 음력 생일이 양력으로 매년 며칠인지 모르겠다면 본 계산기로 미리 5~10년치를 확인해 캘린더에 등록해두면 편합니다.',
              },
            ]

export default function LunarPage() {
  return (
    <ToolPage width={760} slug="/tools/date/lunar">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/date/lunar" />양력 음력 변환기
      </h1>
      <p className="tp-lead">
        양력 ↔ 음력 자유 변환 + <strong style={{ color: 'var(--text)' }}>60갑자 간지·띠</strong> 자동.
      </p>

      <UpdatedMeta
        date="2026년 7월"
        basis="한국천문연구원(KASI) 음력 데이터 1900~2049 전수 일치 · 2025~2030 공휴일 발표 교차 확인"
        sources={[
          { label: '한국천문연구원 음양력변환', href: 'https://astro.kasi.re.kr' },
          { label: '한국민속대백과사전', href: 'https://folkency.nfm.go.kr' },
        ]}
      />

      {/* 첫 화면은 오늘 — 빌드 날짜로 그리고 기기 날짜로 맞춘다(4-insurance 패턴) */}
      <LunarClient buildDate={todayStr()} />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>

        {/* 1. 양력 vs 음력 차이 */}
        <div>
          <h2 className="g-h2">양력과 음력, 무엇이 다를까?</h2>
          <p className="g-p">
            <strong style={{ color: 'var(--text)' }}>양력(태양력)</strong>은 계절이 한 바퀴 도는 태양년(약 365.2422일)에 맞춘 달력으로, 오늘날 쓰는 그레고리력은 평년 365일에 윤년을 끼워 평균 365.2425일이 되게 합니다.
            <strong style={{ color: 'var(--text)' }}> 음력</strong>은 달이 차고 기우는 주기(삭망월, 약 29.53일)를 한 달로 삼아 1년이 354~355일로 양력보다 11일가량 짧습니다. 한국 음력은 윤달로 계절을 맞추므로 정확히는 <strong style={{ color: 'var(--text)' }}>태음태양력</strong>입니다.
            이 차이를 보정하기 위해 중기(中氣)가 들지 않는 달을 윤달로 삼는 <strong style={{ color: 'var(--accent)' }}>무중치윤법</strong>으로 윤달을 끼워 넣으며, 결과적으로 약 19년에 7번꼴(메톤 주기 근사)이 됩니다.
          </p>
          <p className="g-p">
            한국의 공식 달력은 을미개혁 때 음력 1895년 11월 17일을 <strong style={{ color: 'var(--text)' }}>양력 1896년 1월 1일(건양 원년)</strong>로 삼은 이후 양력이지만, <strong style={{ color: 'var(--text)' }}>설날·추석·부처님오신날·단오·제사·음력 생일</strong> 등 전통 절기는 여전히 음력 기준으로 챙깁니다. 일부 가정은 음력 생일·양력 생일을 모두 챙기기도 합니다.
          </p>
          <div className="tableScroll" style={{ marginTop: 14 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>구분</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--accent)', fontWeight: 700 }}>양력 (태양력)</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--cat-health)', fontWeight: 700 }}>음력 (태음태양력)</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['기준', '지구의 태양 공전', '달의 차오름·이지러짐'],
                  ['1년 길이', '365일 (윤년 366일)', '354~355일 (윤달 든 해 383~385일)'],
                  ['1개월 길이', '28~31일 고정', '29일(작은달) 또는 30일(큰달) — 해마다 배치가 다름'],
                  ['윤 보정', '4년마다 윤일(2/29) — 단 100의 배수 해는 빼고 400의 배수 해는 넣음', '무중치윤법 (약 19년에 7번꼴)'],
                  ['시작', '1896년 채택 (을미개혁·건양)', '신라·고려·조선~현재'],
                  ['주 용도', '일상·법정·국제', '설·추석·제사·음력 생일'],
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)', fontWeight: 500 }}>{r[0]}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)' }}>{r[1]}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)' }}>{r[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 2. 한국 명절 음력 → 양력 (2026~2028) */}
        <div>
          <h2 className="g-h2">한국 명절 음력 → 양력 (2026~2028)</h2>
          <p className="g-p">
            매년 양력 날짜가 바뀝니다. 설·추석은 한국에서 가장 큰 명절(3일 연휴).
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>명절 (음력)</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'center', color: 'var(--accent)', fontWeight: 700 }}>2026</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'center', color: 'var(--muted)', fontWeight: 500 }}>2027</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'center', color: 'var(--muted)', fontWeight: 500 }}>2028</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['🌅 설날 (1.1)',         '2/17', '2/7',  '1/27'],
                  ['🌕 정월 대보름 (1.15)', '3/3',  '2/21', '2/10'],
                  ['🌸 부처님오신날 (4.8)', '5/24', '5/13', '5/2'],
                  ['🌿 단오 (5.5)',         '6/19', '6/9',  '5/28'],
                  ['🌾 추석 (8.15)',        '9/25', '9/15', '10/3'],
                  ['🎋 중양절 (9.9)',       '10/19','10/8', '10/26'],
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 500, whiteSpace: 'nowrap' }}>{r[0]}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'center', color: 'var(--accent)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r[1]}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'center', color: 'var(--muted)', fontFamily: 'var(--font-sans)' }}>{r[2]}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'center', color: 'var(--muted)', fontFamily: 'var(--font-sans)' }}>{r[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            ※ 한국천문연구원 데이터·국가 공휴일 발표 기준. 2027년 설날(2/7)·2028년 설날(1/27)은 중국 춘절(각 2/6·1/26)과 하루 다른 해입니다 —
            한국 음력은 KST 합삭 기준이라 중국력 기반 달력·앱과 차이가 날 수 있습니다.
          </p>
        </div>

        {/* 2-1. 윤달 — 값은 LunarClient의 LUNAR_INFO(KASI 기준)로 lunarToSolar를 돌려 확인한 결과 */}
        <div>
          <h2 className="g-h2">윤달 — 언제 오고, 어떻게 입력하나</h2>
          <p className="g-p">
            윤달은 바로 앞 달의 이름을 한 번 더 쓰는 달이라, 윤달이 든 해에는 같은 음력 날짜가 두 번 있습니다.
            2028년에는 윤5월이 들어 <strong>음력 5월 10일은 양력 6월 2일, 윤5월 10일은 양력 7월 2일</strong>로 한 달이 떨어집니다.
            이 계산기의 「음력 → 양력」에서는 그해에 그 달의 윤달이 있을 때만 「윤O월로 계산」 체크박스가 나타납니다.
            윤달에 있었던 날짜(윤달생 생일·윤달 기일 등)를 옮길 때만 체크하고, 평달 날짜라면 체크하지 않은 채로 두세요.
          </p>
          <p className="g-p">
            같은 달의 윤달이 다시 오는 일은 드뭅니다. 예컨대 2020년 윤4월 15일(양력 6월 6일)에 태어났다면, 이 계산기가 다루는 2049년까지 윤4월은 다시 오지 않습니다.
            그래서 윤달생 생일이나 윤달 기일은 흔히 평달의 같은 날짜(이 예에서는 음력 4월 15일 — 2026년 양력 5월 31일)로 챙기는데, 집안 관례에 따라 다를 수 있습니다.
          </p>
          <p className="g-p">
            1900~2049년 150년 동안 윤달은 55번 들었고, 그중 <strong>윤5월이 13번</strong>으로 가장 많았습니다. 반면 윤9·10·11월은 각 1번뿐이고 윤12월·윤1월은 한 번도 없습니다.
            지구가 태양에 가장 가까운 1월 초 무렵에는 공전이 빨라 중기(中氣) 사이 간격이 한 달보다 짧아지므로, 겨울 달에는 중기가 빠지는 일(= 윤달 조건)이 거의 생기지 않기 때문입니다.
            이장·수의 준비처럼 윤달에 맞춰 일정을 잡으려면 아래 기간을 참고하세요.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 420 }}>
              <caption className="srOnly">2025~2047년 윤달과 양력 기간 (한국천문연구원 음력 기준)</caption>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>음력 연도</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>윤달</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>양력 기간 (윤달 1일 ~ 말일)</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontWeight: 500 }}>일수</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['2025', '윤6월', '2025. 7. 25.(금) ~ 8. 22.(금)', '29일'],
                  ['2028', '윤5월', '2028. 6. 23.(금) ~ 7. 21.(금)', '29일'],
                  ['2031', '윤3월', '2031. 4. 22.(화) ~ 5. 20.(화)', '29일'],
                  ['2033', '윤11월', '2033. 12. 22.(목) ~ 2034. 1. 19.(목)', '29일'],
                  ['2036', '윤6월', '2036. 7. 23.(수) ~ 8. 21.(목)', '30일'],
                  ['2039', '윤5월', '2039. 6. 22.(수) ~ 7. 20.(수)', '29일'],
                  ['2042', '윤2월', '2042. 3. 22.(토) ~ 4. 19.(토)', '29일'],
                  ['2044', '윤7월', '2044. 8. 23.(화) ~ 9. 20.(화)', '29일'],
                  ['2047', '윤5월', '2047. 6. 23.(일) ~ 7. 22.(월)', '30일'],
                ].map((r, i) => (
                  <tr key={r[0]} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>{r[0]}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--accent-ink)', fontWeight: 700 }}>{r[1]}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{r[2]}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontVariantNumeric: 'tabular-nums' }}>{r[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            ※ 2025년 윤6월은 지난 윤달로, 그해 윤달생의 생일 확인용으로 함께 적었습니다. 2033년 윤11월은 옛 계산 방식을 따른 일부 달력·프로그램이 윤7월로 적어 온 드문 사례(이른바 「2033년 문제」)이니, 그 무렵 일정은 해당 연도 월력요항으로 다시 확인하세요.
          </p>
        </div>

        {/* 3. 60갑자 — 천간 · 지지 */}
        <div>
          <h2 className="g-h2">60갑자 — 천간(10) × 지지(12)</h2>
          <p className="g-p">
            동아시아 전통 연도 표기. 천간 10개와 지지 12개를 순차로 조합해 60년마다 한 번 순환합니다 — 그래서 만 60세 환갑(還甲)은 「자기 출생 간지로 돌아오는」 의미.
          </p>
          <p className="g-p">
            주기가 60년인 이유는 <strong style={{ color: 'var(--text)' }}>10과 12의 최소공배수가 60</strong>이기 때문입니다.
            또한 천간이 양(갑·병·무·경·임)이면 지지도 양(자·인·진·오·신·술)끼리만 짝지어지므로 120개가 아닌 <strong style={{ color: 'var(--text)' }}>60개 조합</strong>만 존재합니다 — 갑축(甲丑)·을자(乙子) 같은 간지는 없습니다.
            천간의 오행·색과 지지의 동물이 결합해 「청룡(갑진)」 「붉은 말(병오)」 같은 별칭이 만들어집니다.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div style={{ background: 'var(--bg2)', border: '1px solid color-mix(in srgb, var(--accent) 25%, transparent)', borderRadius: 'var(--radius-m)', padding: '14px 18px' }}>
              <p style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 700, marginBottom: 8 }}>천간 (10)</p>
              <p style={{ fontSize: 14, color: 'var(--text)', lineHeight: 1.85, fontFamily: 'var(--font-sans)' }}>
                甲(갑) · 乙(을) · 丙(병) · 丁(정) · 戊(무)<br/>
                己(기) · 庚(경) · 辛(신) · 壬(임) · 癸(계)
              </p>
            </div>
            <div style={{ background: 'var(--bg2)', border: '1px solid color-mix(in srgb, var(--cat-health) 25%, transparent)', borderRadius: 'var(--radius-m)', padding: '14px 18px' }}>
              <p style={{ fontSize: 13, color: 'var(--cat-health)', fontWeight: 700, marginBottom: 8 }}>지지 (12) · 띠</p>
              <p style={{ fontSize: 14, color: 'var(--text)', lineHeight: 1.85, fontFamily: 'var(--font-sans)' }}>
                子(자·쥐) · 丑(축·소) · 寅(인·범) · 卯(묘·토끼)<br/>
                辰(진·용) · 巳(사·뱀) · 午(오·말) · 未(미·양)<br/>
                申(신·원숭이) · 酉(유·닭) · 戌(술·개) · 亥(해·돼지)
              </p>
            </div>
          </div>
          <div className="tableScroll" style={{ marginTop: 14 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>최근 연도</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>간지</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>띠</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['2024', '甲辰 (갑진)', '🐲 청룡띠'],
                  ['2025', '乙巳 (을사)', '🐍 푸른 뱀띠'],
                  ['2026', '丙午 (병오)', '🐴 붉은 말띠'],
                  ['2027', '丁未 (정미)', '🐑 붉은 양띠'],
                  ['2028', '戊申 (무신)', '🐒 누런 원숭이띠'],
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--accent)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r[0]}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600 }}>{r[1]}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{r[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 4. 사용 방법 (기존 유지) */}
        <div>
          <h2 className="g-h2">사용 방법</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {[
              { step: '1', title: '변환 방향 선택', content: '상단 토글에서 "양력 → 음력" 또는 "음력 → 양력" 을 고릅니다.' },
              { step: '2', title: '날짜 입력', content: '년/월/일 드롭다운에서 변환할 날짜를 선택합니다. 양력 1900년 1월 31일부터 2049년 12월 31일까지 지원됩니다 (한국천문연구원 확정 데이터 범위).' },
              { step: '3', title: '윤달 체크 (필요 시)', content: '음력 → 양력 변환 시 해당 월이 윤달이 있는 달이라면 "윤O월로 계산" 체크박스가 나타납니다.' },
              { step: '4', title: '결과 확인', content: '변환된 날짜와 해당 연도의 60갑자, 띠를 함께 확인할 수 있습니다.' },
            ].map((item) => (
              <div key={item.step} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '14px 18px', display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: '18px', fontWeight: 800, color: 'var(--accent)', minWidth: '24px' }}>{item.step}</span>
                <div>
                  <p style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text)', marginBottom: '4px' }}>{item.title}</p>
                  <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.7 }}>{item.content}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 5. FAQ (아코디언) */}
        <div>
          <Faq items={FAQ_LD} />
        </div>

        {/* 면책·기준 고지 */}
        <Disclaimer
          variant="default"
          sources={[
            { label: '한국천문연구원 음양력변환', href: 'https://astro.kasi.re.kr' },
            { label: '2027년 월력요항 (우주항공청)', href: 'https://www.kasa.go.kr/prog/plcyBrf/brief/kor/sub01_01_04/view.do?plcyBrfNo=431' },
          ]}
        >
          본 변환기는 한국천문연구원(KASI) 음력 데이터(1900~2049) 기준입니다.
          한국 음력은 KST 합삭 시각 기준이라 중국·베트남 등 다른 나라 음력과 일부 날짜가 다를 수 있으며
          (예: 2027년 한국 설날 2월 7일 vs 중국 춘절 2월 6일), 중국력 기반 달력·앱과 결과가 다른 해가 있습니다.
          제사·택일 등 중요한 날짜는 그해 발표되는 공식 달력(월력요항)으로 재확인하세요.
        </Disclaimer>

        {/* 6. 관련 도구 — 2열 카드 그리드 */}
        <div>
          <h2 className="g-h2">함께 쓰면 좋은 도구</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            {[
              { href: '/tools/life/zodiac',     icon: '🐲', name: '띠·별자리 계산기',   desc: '60갑자·궁합·삼합' },
              { href: '/tools/date/age',        icon: '🎂', name: '나이 계산기',         desc: '만 나이 통일법 기준' },
              { href: '/tools/date/dday',       icon: '📅', name: 'D-Day 계산기',        desc: '두 날짜 사이·페이스' },
              { href: '/tools/date/military',   icon: '🎖️', name: '군대 전역일 계산기',  desc: '전역일·복무율' },
              { href: '/tools/date/history-era', icon: '📜', name: '연호·연대 변환기',   desc: '단기·조선왕·간지·한·중·일' },
              { href: '/tools/date/holiday-bridge', icon: '🌉', name: '징검다리 연휴 플래너', desc: '설·추석 연휴에 연차 붙이기' },
            ].map(t => (
              <Link key={t.href} href={t.href} style={{
                display: 'flex', alignItems: 'center', gap: '12px',
                background: 'var(--bg2)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius-m)', padding: '14px 16px', textDecoration: 'none',
              }}>
                <span style={{ fontSize: '22px', flexShrink: 0 }}>{t.icon}</span>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text)', marginBottom: '3px' }}>{t.name}</div>
                  <div style={{ fontSize: '12px', color: 'var(--muted)', lineHeight: 1.4 }}>{t.desc}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>

      </div>
    </ToolPage>
  )
}
