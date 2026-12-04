import LunarClient from './LunarClient'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from "@/components/ToolSection"
import QuickAnswer from '@/components/QuickAnswer'
import { lunarQuickAnswer } from './lunarUtils'
import Faq from '@/components/Faq'
import ToolIconBadge from '@/components/ToolIconBadge'
import UpdatedMeta from '@/components/UpdatedMeta'
import Disclaimer from '@/components/Disclaimer'
import ToolPage from '@/components/ToolPage'
import RelatedTools from '@/components/RelatedTools'
import { todayStr } from '@/lib/date'
import {
  LUNAR_FIRST_YEAR, LUNAR_LAST_YEAR, LUNAR_FESTIVAL_DATE, KR_CN_HOLIDAY_DIFF, KR_CN_LEAP_DIFF, WEEKDAYS_KO,
  leapMonth, leapMonthSpans, lunarToSolar, weekdayOf, yearGanji, yearZodiac, type SolarDate,
} from '@/lib/krLunar'

export const metadata = buildMetadata({
  path: '/tools/date/lunar',
  title: '양력 음력 변환기 — 음력 생일·설날·추석 · 60갑자 간지',
  description: '양력 ↔ 음력 변환과 간지·띠·월건·일진. 음력 생일·기일의 앞으로 10년 양력 날짜, 설날·추석 등 명절 양력 날짜와 윤달 기간까지. 한국천문연구원 음력 기준.',
  keywords: ['양력음력변환기', '양음력변환', '음력양력변환', '음력달력', '음력생일', '윤달계산', '60갑자', '간지계산', '설날 양력', '추석 양력', '음력 생일 양력'],
})

/* ── 가이드의 날짜·표·예시는 빌드할 때 lib/krLunar(계산기와 같은 원천)로 계산한다 — 해가 바뀌면 다음 빌드에 따라온다 ── */
const Y = Number(todayStr().slice(0, 4))
const Y0 = Math.min(Y, LUNAR_LAST_YEAR - 3) // 명절 표(3년)·생일 예시(4년)가 2049년을 넘지 않게
const sol = (y: number, m: number, d: number, leap = false) => lunarToSolar(y, m, d, leap) as SolarDate // 범위 안 날짜만 넘긴다
const utc = (s: SolarDate) => Date.UTC(s.y, s.m - 1, s.d)
const md = (s: SolarDate) => `${s.m}/${s.d}`
const wd = (s: SolarDate) => WEEKDAYS_KO[weekdayOf(s.y, s.m, s.d)]
/** 'M월 D일' — 기준 해와 양력 해가 다르면 'YYYY년 M월 D일' */
const mdKo = (s: SolarDate, baseYear: number) => `${s.y !== baseYear ? `${s.y}년 ` : ''}${s.m}월 ${s.d}일`

/* 음력 생일 FAQ — 설날의 Y0~Y0+3 양력 날짜와, 그 사이 윤달 때문에 늦춰진 해 */
const SEOL_YEARS = [0, 1, 2, 3].map((k) => Y0 + k)
const SEOL = SEOL_YEARS.map((y) => ({ y, s: sol(y, 1, 1) }))
const SEOL_JUMP = SEOL.slice(1).map((b, i) => {
  const a = SEOL[i]
  return { a, b, days: (utc(b.s) - Date.UTC(a.s.y + 1, a.s.m - 1, a.s.d)) / 86_400_000, leap: leapMonth(a.y) }
}).find((j) => j.days > 0 && j.leap > 0)

/* 설날·추석 양력 범위(1900~2049) */
const fullRange = (m: number, d: number) => {
  const all = Array.from({ length: LUNAR_LAST_YEAR - LUNAR_FIRST_YEAR + 1 }, (_, i) => sol(LUNAR_FIRST_YEAR + i, m, d))
  const key = (s: SolarDate) => s.m * 100 + s.d
  const lo = all.reduce((p, s) => (key(s) < key(p) ? s : p)), hi = all.reduce((p, s) => (key(s) > key(p) ? s : p))
  return `${lo.m}월 ${lo.d}일 ~ ${hi.m}월 ${hi.d}일`
}

/* 한국 vs 중국 음력(1929~2049) — lib/krLunar KR_CN_* (중국 쪽 근거는 그 주석) */
const krOf = (x: (typeof KR_CN_HOLIDAY_DIFF)[number]) => sol(x.year, LUNAR_FESTIVAL_DATE[x.name].m, LUNAR_FESTIVAL_DATE[x.name].d)
const cnDiffDays = (x: (typeof KR_CN_HOLIDAY_DIFF)[number]) => (utc(krOf(x)) - utc(x.cn)) / 86_400_000
const diffYears = (name: keyof typeof LUNAR_FESTIVAL_DATE) => KR_CN_HOLIDAY_DIFF.filter((x) => x.name === name).map((x) => x.year).join('·')
const CN_EXAMPLE = KR_CN_HOLIDAY_DIFF.find((x) => x.year >= Y && cnDiffDays(x) === 1) ?? KR_CN_HOLIDAY_DIFF.find((x) => cnDiffDays(x) === 1)!
const CN_FAR = KR_CN_HOLIDAY_DIFF.filter((x) => cnDiffDays(x) !== 1) // 윤달 자리가 달라 한 달 갈린 날(2012 부처님오신날)
const leapDiffOf = (year: number) => KR_CN_LEAP_DIFF.find((l) => l.year === year)
const CN_FAQ = [
  `1929~${LUNAR_LAST_YEAR}년에 양력 날짜가 갈리는 날 — 설날 ${diffYears('설날')}년, 추석 ${diffYears('추석')}년, 부처님오신날(음력 4월 8일) ${diffYears('부처님오신날')}년입니다`,
  `(예: ${CN_EXAMPLE.year}년 ${CN_EXAMPLE.name} 한국 ${md(krOf(CN_EXAMPLE))} · 중국 ${md(CN_EXAMPLE.cn)}).`,
  CN_FAR.length === 0
    ? '모두 한국이 하루 늦습니다.'
    : `${CN_FAR.map((x) => {
        const l = leapDiffOf(x.year)
        return `${x.year}년 ${x.name}${l ? `은 윤달 자리가 달라(한국 윤${l.kr}월 · 중국 윤${l.cn}월)` : '은'} 한국 ${md(krOf(x))} · 중국 ${md(x.cn)}로 ${cnDiffDays(x)}일`
      }).join(', ')} 차이가 났고, 나머지는 모두 한국이 하루 늦습니다.`,
  `윤달이 갈린 해는 ${KR_CN_LEAP_DIFF.map((l) => `${l.year}년(한국 윤${l.kr}월 · 중국 윤${l.cn}월)`).join(', ')}입니다.`,
].join(' ')

/* 명절 표 — Y0~Y0+2 */
const FEST_YEARS = [Y0, Y0 + 1, Y0 + 2]
const FESTIVALS: { name: string; m: number; d: number }[] = [
  { name: '설날', ...LUNAR_FESTIVAL_DATE.설날 },
  { name: '정월 대보름', m: 1, d: 15 },
  { name: '부처님오신날', ...LUNAR_FESTIVAL_DATE.부처님오신날 },
  { name: '단오', m: 5, d: 5 },
  { name: '추석', ...LUNAR_FESTIVAL_DATE.추석 },
  { name: '중양절', m: 9, d: 9 },
]
const FEST_CN = KR_CN_HOLIDAY_DIFF.filter((x) => x.year >= FEST_YEARS[0] && x.year <= FEST_YEARS[2])

/* 윤달 — 다음 윤달 예시, 지난 윤달부터 2049년까지의 표 */
const LEAPS_ALL = leapMonthSpans(LUNAR_FIRST_YEAR, LUNAR_LAST_YEAR)
const LEAP_EX = LEAPS_ALL.find((l) => l.year >= Y) ?? LEAPS_ALL[LEAPS_ALL.length - 1]
const LEAP_EX_REG = sol(LEAP_EX.year, LEAP_EX.month, 10)
const LEAP_EX_LEAP = sol(LEAP_EX.year, LEAP_EX.month, 10, true)
const LEAP_PREV = [...LEAPS_ALL].reverse().find((l) => l.year < Y)
const LEAP_ROWS = LEAPS_ALL.filter((l) => l.year >= (LEAP_PREV ? LEAP_PREV.year : Y))
const span = (s: SolarDate, e: SolarDate) =>
  `${s.y}. ${s.m}. ${s.d}.(${wd(s)}) ~ ${e.y !== s.y ? `${e.y}. ` : ''}${e.m}. ${e.d}.(${wd(e)})`
// 윤4월생 예시(2020년 윤4월 15일) — 2021~2049년에 윤4월이 없다(tests/golden/lunar.test.mts '윤달')
const LEAP4_BIRTH = sol(2020, 4, 15, true)
const LEAP4_REG_THIS_YEAR = sol(Math.min(Y, LUNAR_LAST_YEAR), 4, 15)

/* 60갑자 — 천간 오행의 색(갑을 푸른·병정 붉은·무기 누런·경신 흰·임계 검은)과 띠 동물. 예전 표(2024 청룡 ~ 2028 누런 원숭이)와 같은 규칙 */
const STEM_COLOR = ['푸른', '푸른', '붉은', '붉은', '누런', '누런', '흰', '흰', '검은', '검은'] as const
const ganjiRow = (y: number) => {
  const g = yearGanji(y)
  return { y, hanja: g.hanja, hangul: g.hangul, animal: `${STEM_COLOR[g.stem]} ${yearZodiac(y)}띠` }
}
const GANJI_ROWS = [-2, -1, 0, 1, 2].map((k) => ganjiRow(Y0 + k))

const FAQ_LD = [
              {
                q: '윤달이란 무엇인가요?',
                a: '음력은 1년이 약 354일이라 양력과 11일가량 차이가 납니다. 이를 보정하려고 2~3년에 한 번 한 달을 덧붙이는데, 이 달이 윤달입니다. 현행 규칙은 <strong>무중치윤법(無中置閏法)</strong> — 24절기 중 중기(中氣)가 들지 않는 달을 윤달로 삼으며, 결과적으로 약 19년에 7번꼴(메톤 주기 근사)이 됩니다. 예를 들어 윤4월은 「4월 다음에 다시 4월」이 한 번 더 오는 셈입니다.<br/><br/><strong>전통적으로 윤달은 「공달」</strong>이라 하여 손 없는 달로 여겨 이장(移葬)·수의 제작 등 평소 꺼리던 일을 하는 시기로 씁니다(한국민속대백과사전). 결혼은 이중적입니다 — 『동국세시기』 등 전통 문헌은 윤달 혼인을 좋다고 했지만, 현대에는 반대로 윤달 결혼을 피하는 속설도 퍼져 있습니다.',
              },
              {
                q: '음력 생일은 매년 양력으로 바뀌나요?',
                // 예시 날짜와 '늦춰진 해'는 빌드 때 계산(SEOL·SEOL_JUMP). 10~12일·17~20일은 1900~2049 모든 음력 날짜의 해마다 변화를 잰 값
                a: `네. 음력 생일은 매년 양력 날짜가 달라집니다. 예를 들어 <strong>음력 1월 1일(설날)은 ${SEOL.map(({ s }) => `${s.y}년 ${s.m}월 ${s.d}일`).join(', ')}</strong>입니다.<br/><br/>음력 1년(354~355일)이 양력보다 짧아 같은 음력 날짜는 해마다 대개 <strong>10~12일 앞당겨지고</strong>, 그 사이에 윤달이 한 번 끼면 반대로 <strong>17~20일 늦춰집니다</strong>${SEOL_JUMP ? `(위 예의 ${SEOL_JUMP.a.y}→${SEOL_JUMP.b.y}년은 ${SEOL_JUMP.a.y}년 윤${SEOL_JUMP.leap}월 때문에 ${SEOL_JUMP.days}일 늦춰짐)` : ''}. 그래서 양력 날짜는 약 한 달 폭 안에서 오르내립니다. 위 계산기의 「음력 → 양력」에서 날짜를 고르면 결과 아래에 앞으로 10년의 양력 날짜가 나오니, 미리 일정에 넣어 두세요.`,
              },
              {
                q: '60갑자는 어떻게 계산되나요?',
                a: `천간 10개와 지지 12개를 순서대로 조합해 60년 주기로 순환합니다.<br/>${GANJI_ROWS.slice(0, 3).map((r) => `· ${r.y}년 = <strong>${r.hangul}(${r.hanja})</strong> · ${r.animal}`).join('<br/>')}<br/><br/>천간과 지지의 색·오행 의미가 결합되어 「청룡」, 「붉은 말」 등의 별칭으로 불리기도 합니다. 만 60세 생일을 「환갑(還甲)」이라 부르는 이유는 자기 출생 연도의 간지로 돌아오기 때문입니다.`,
              },
              {
                q: '음력 생일을 양력으로 옮기면 띠가 달라질 수도 있나요?',
                a: '있습니다. <strong>띠는 음력 1월 1일(설날)을 기준</strong>으로 바뀌므로, 양력 1월~2월 초 출생자는 양력으로는 올해지만 음력으로는 전년도에 속할 수 있습니다.<br/><br/>예) 2024년 2월 5일 양력 출생 → 음력으로는 2023년(계묘·토끼띠) 12월. 본 계산기로 음력 변환 후 띠를 확인하는 것이 정확합니다.<br/><br/>참고: 설날 기준은 민속·달력 관행이며, 사주 명리에서는 <strong>입춘(2월 4일경)</strong>을 연도 경계로 삼아 결과가 다를 수 있습니다.',
              },
              {
                q: '설날·추석 양력 날짜는 매년 어떻게 정해지나요?',
                a: `설날 = 음력 1월 1일, 추석 = 음력 8월 15일로 음력 자체는 고정입니다. 양력 날짜는 그 해의 음력↔양력 매핑에 따라 결정되며, 한국천문연구원이 산출하고 정부(현재 우주항공청)가 매년 이듬해 달력의 기준인 「월력요항」으로 발표합니다.<br/><br/>${LUNAR_FIRST_YEAR}~${LUNAR_LAST_YEAR}년을 계산해 보면 —<br/>· 설날 양력 범위 — <strong>${fullRange(1, 1)}</strong><br/>· 추석 양력 범위 — <strong>${fullRange(8, 15)}</strong>`,
              },
              {
                q: '이 계산기의 기준은 무엇이고, 왜 2049년까지만 되나요?',
                // 공휴일 대조는 tests/golden/lunar.test.mts(특일 정보 2018~2027). 2050년 끝은 korean-lunar-calendar 0.4.0 자료 범위(양력 2050-12-31, 음력 2050-11-18)
                a: '한국천문연구원(KASI) 기준 음력 자료로 계산하며, 1900~2049년의 모든 날짜가 그 자료와 같은지 검산 테스트로 확인합니다. 2018~2027년 정부 공휴일(설날·추석·부처님오신날) 날짜와도 모두 일치합니다. 2028년 이후 공휴일은 매년 발표되는 이듬해 월력요항으로 확정됩니다.<br/><br/>2049년까지인 것은 이 계산기가 쓰는 KASI 기준 음력 자료가 양력 2050년 말(음력 2050년 11월)에서 끝나, 온전한 마지막 음력 해인 2049년까지만 담았기 때문입니다.',
              },
              {
                q: '한국·중국·일본 음력이 모두 같은가요?',
                // 한국·중국은 lib/krLunar KR_CN_HOLIDAY_DIFF·KR_CN_LEAP_DIFF(1929~2049)로 빌드 때 만든 문장(CN_FAQ)
                a: `대부분 같지만 다른 해가 있습니다. 음력은 「합삭(달과 태양이 일직선)」 시각이 든 날부터 한 달이 시작되는데, 각국 표준시(시차) 때문에 그 시각이 자정을 걸치면 시작일이 하루 달라집니다.<br/>· <strong>한국·중국</strong> — 시차 1시간(한국 UTC+9 · 중국 UTC+8). 합삭이 한국 시각 0~1시(중국 시각 전날 23~24시)에 들면 한국의 그달이 하루 늦게 시작합니다. ${CN_FAQ}<br/>· <strong>일본</strong> — 1873년 1월 1일 메이지 개력으로 태양력 채택·음력 공식 폐지 (일부 전통 행사는 음력 사용)<br/>· <strong>베트남</strong> — UTC+7 기준 자체 음력. 1985년엔 설(Tết)이 1월 21일로 한국·중국(2월 20일)보다 <strong>한 달</strong> 빨랐고, 2007년(2/17 vs 2/18)처럼 하루 다른 해도 있습니다.`,
              },
              {
                q: '음력 생일과 양력 생일 중 어느 쪽을 챙겨야 하나요?',
                a: '<strong>가족마다 다릅니다.</strong> 음력 생일만 챙기는 집, 양력 생일만 챙기는 집, 두 날을 모두 챙기는 집(양력은 친구·회사, 음력은 가족)이 있습니다.<br/><br/>음력 생일을 챙긴다면 위 계산기의 「음력 → 양력」에서 태어난 해의 음력 생일을 고르세요. 결과 아래에 앞으로 10년의 양력 날짜가 나오니 캘린더에 미리 넣어 두면 편합니다. 윤달생이면 윤달 체크박스를 켜면 됩니다 — 같은 윤달이 없는 해는 평달 같은 날로 계산해 알려 줍니다.',
              },
            ]

export default function LunarPage() {
  return (
    <ToolPage width={760} slug="/tools/date/lunar">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/date/lunar" />양력 음력 변환기
      </h1>
      <p className="tp-lead">
        양력 날짜를 넣으면 한국천문연구원 기준 음력(윤달 포함)을, 음력 날짜를 넣으면 양력을 알려 줍니다.
        간지와 음력 생일·기일의 앞으로 10년 양력 날짜도 함께 나옵니다.
      </p>

      {/* 기준: 전 날짜 대조·공휴일 대조는 tests/golden/lunar.test.mts. 2025~2030 '공휴일 발표'는 2027년분까지만 나와 있어 고침(월력요항 2027 = 우주항공청 2026-06) */}
      <UpdatedMeta
        date="2026년 12월"
        basis="한국천문연구원(KASI) 음력 자료 1900~2049 모든 날짜 일치 · 2018~2027 설날·추석·부처님오신날 공휴일 일치"
        sources={[
          { label: '한국천문연구원 음양력변환', href: 'https://astro.kasi.re.kr' },
          { label: '2027년 월력요항 (우주항공청)', href: 'https://www.kasa.go.kr/prog/plcyBrf/brief/kor/sub01_01_04/view.do?plcyBrfNo=431' },
          { label: '한국민속대백과사전', href: 'https://folkency.nfm.go.kr' },
        ]}
      />

      {/* 첫 화면은 오늘 — 빌드 날짜로 그리고 기기 날짜로 맞춘다(4-insurance 패턴) */}
      <LunarClient buildDate={todayStr()} />

      <GuideDivider />
      <QuickAnswer {...lunarQuickAnswer()} />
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

        {/* 2. 한국 명절 음력 → 양력 — 빌드 해부터 3년(FEST_YEARS), 중국과 갈리는 날은 FEST_CN */}
        <div>
          <h2 className="g-h2">한국 명절 음력 → 양력 ({FEST_YEARS[0]}~{FEST_YEARS[2]})</h2>
          <p className="g-p">
            음력 명절은 매년 양력 날짜가 바뀝니다. 설날과 추석은 전날·다음 날까지 사흘 연휴이고, 부처님오신날은 하루 공휴일입니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>명절 (음력)</th>
                  {FEST_YEARS.map((y, i) => (
                    <th key={y} scope="col" style={{ padding: '10px 12px', textAlign: 'center', color: i === 0 ? 'var(--accent)' : 'var(--muted)', fontWeight: i === 0 ? 700 : 500 }}>{y}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {FESTIVALS.map((f, i) => (
                  <tr key={f.name} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <th scope="row" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--text)', fontWeight: 500, whiteSpace: 'nowrap' }}>{f.name} ({f.m}.{f.d})</th>
                    {FEST_YEARS.map((y, j) => (
                      <td key={y} style={{ padding: '10px 12px', textAlign: 'center', color: j === 0 ? 'var(--accent)' : 'var(--muted)', fontWeight: j === 0 ? 700 : 400, fontVariantNumeric: 'tabular-nums' }}>
                        {md(sol(y, f.m, f.d))}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            ※ 한국천문연구원 음력 기준입니다. 공휴일은 그해 월력요항으로 확정됩니다.{' '}
            {FEST_CN.length > 0
              ? `이 가운데 ${FEST_CN.map((x) => `${x.year}년 ${x.name}(한국 ${md(krOf(x))} · 중국 ${md(x.cn)})`).join(', ')}은 중국 음력과 날짜가 다릅니다 — 중국 음력을 쓰는 달력·앱과 결과가 다를 수 있습니다.`
              : '이 기간 설날·추석·부처님오신날은 중국 음력과 날짜가 같습니다.'}
          </p>
        </div>

        {/* 2-1. 윤달 — 예시·표는 lib/krLunar로 빌드 때 계산(LEAP_EX·LEAP_ROWS). 55번·윤5월 13번 등 횟수는 1900~2049 고정 자료(골든 테스트 '윤달') */}
        <div>
          <h2 className="g-h2">윤달 — 언제 오고, 어떻게 입력하나</h2>
          <p className="g-p">
            윤달은 바로 앞 달의 이름을 한 번 더 쓰는 달이라, 윤달이 든 해에는 같은 음력 날짜가 두 번 있습니다.
            {LEAP_EX.year}년에는 윤{LEAP_EX.month}월이 들어 <strong>음력 {LEAP_EX.month}월 10일은 양력 {mdKo(LEAP_EX_REG, LEAP_EX.year)}, 윤{LEAP_EX.month}월 10일은 양력 {mdKo(LEAP_EX_LEAP, LEAP_EX.year)}</strong>로 한 달이 떨어집니다.
            이 계산기의 「음력 → 양력」에서는 그해에 그 달의 윤달이 있을 때만 「윤O월로 계산」 체크박스가 나타납니다.
            윤달에 있었던 날짜(윤달생 생일·윤달 기일 등)를 옮길 때만 체크하고, 평달 날짜라면 체크하지 않은 채로 두세요.
          </p>
          <p className="g-p">
            같은 달의 윤달이 다시 오는 일은 드뭅니다. 예컨대 2020년 윤4월 15일(양력 {LEAP4_BIRTH.m}월 {LEAP4_BIRTH.d}일)에 태어났다면, 이 계산기가 다루는 2049년까지 윤4월은 다시 오지 않습니다.
            그래서 윤달생 생일이나 윤달 기일은 흔히 평달의 같은 날짜(이 예에서는 음력 4월 15일 — {LEAP4_REG_THIS_YEAR.y}년 양력 {LEAP4_REG_THIS_YEAR.m}월 {LEAP4_REG_THIS_YEAR.d}일)로 챙기는데, 집안 관례에 따라 다를 수 있습니다.
            「음력 → 양력」 결과 아래 앞으로 10년 목록은 같은 윤달이 있는 해는 윤달로, 없는 해는 평달 같은 날로 계산해 줄마다 적어 줍니다.
          </p>
          <p className="g-p">
            1900~2049년 150년 동안 윤달은 55번 들었고, 그중 <strong>윤5월이 13번</strong>으로 가장 많았습니다. 반면 윤9·10·11월은 각 1번뿐이고 윤12월·윤1월은 한 번도 없습니다.
            지구가 태양에 가장 가까운 1월 초 무렵에는 공전이 빨라 중기(中氣) 사이 간격이 한 달보다 짧아지므로, 겨울 달에는 중기가 빠지는 일(= 윤달 조건)이 거의 생기지 않기 때문입니다.
            이장·수의 준비처럼 윤달에 맞춰 일정을 잡으려면 아래 기간을 참고하세요.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 420 }}>
              <caption className="srOnly">{LEAP_ROWS[0].year}~{LEAP_ROWS[LEAP_ROWS.length - 1].year}년 윤달과 양력 기간 (한국천문연구원 음력 기준)</caption>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>음력 연도</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>윤달</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>양력 기간 (윤달 1일 ~ 말일)</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontWeight: 500 }}>일수</th>
                </tr>
              </thead>
              <tbody>
                {LEAP_ROWS.map((l, i) => (
                  <tr key={l.year} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>{l.year}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--accent-ink)', fontWeight: 700 }}>윤{l.month}월</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{span(l.start, l.end)}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontVariantNumeric: 'tabular-nums' }}>{l.days}일</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            {LEAP_PREV && `※ ${LEAP_PREV.year}년 윤${LEAP_PREV.month}월은 지난 윤달로, 그해 윤달생의 생일 확인용으로 함께 적었습니다. `}
            {LEAP_ROWS.some((l) => l.year === 2033) && '2033년 윤11월은 옛 계산 방식을 따른 일부 달력·프로그램이 윤7월로 적어 온 드문 사례(이른바 「2033년 문제」)이니, 그 무렵 일정은 해당 연도 월력요항으로 다시 확인하세요.'}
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
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>연도 (설날부터)</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>간지</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>띠 (천간 색 + 동물)</th>
                </tr>
              </thead>
              <tbody>
                {GANJI_ROWS.map((r, i) => (
                  <tr key={r.y} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: r.y === Y ? 'var(--accent)' : 'var(--text)', fontWeight: r.y === Y ? 700 : 500, fontVariantNumeric: 'tabular-nums' }}>{r.y}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600 }}>{r.hanja} ({r.hangul})</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{r.animal}</td>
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
              { step: '2', title: '날짜 입력', content: '처음에는 오늘 날짜가 들어 있고, 년/월/일 드롭다운에서 바꿉니다. [오늘]을 누르면 오늘로 돌아옵니다. 양력 1900년 1월 31일부터 2049년 12월 31일까지 바꿀 수 있습니다.' },
              { step: '3', title: '윤달 체크 (필요 시)', content: '음력 → 양력 변환 시 그해에 고른 달의 윤달이 있으면 "윤O월로 계산" 체크박스가 나타납니다. 음력 30일을 골랐는데 그해 그달이 29일까지면 29일로 계산하고 알려 줍니다.' },
              { step: '4', title: '결과 확인', content: '바뀐 날짜와 띠·세차·월건·일진을 함께 보여 줍니다. 음력 → 양력이면 그 음력 날짜의 앞으로 10년 양력 날짜가 결과 아래에 나옵니다 — 음력 생일·기일을 캘린더에 넣어 둘 때 쓰세요.' },
            ].map((item) => (
              <div key={item.step} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '14px 18px', display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: '18px', fontWeight: 700, color: 'var(--accent)', minWidth: '24px' }}>{item.step}</span>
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
          본 변환기는 한국천문연구원(KASI) 음력 자료(1900~2049) 기준입니다.
          한국 음력은 1912년부터 동경 135° 표준시(UTC+9)로 합삭 시각을 계산합니다(1911년 이전 날짜는 KASI 자료를 따라 UTC+8 기준).
          그래서 중국·베트남 등 다른 나라 음력과 일부 날짜가 다를 수 있으며
          (예: 2027년 한국 설날 2월 7일 vs 중국 춘절 2월 6일), 중국력 기반 달력·앱과 결과가 다른 해가 있습니다.
          제사·택일 등 중요한 날짜는 그해 발표되는 공식 달력(월력요항)으로 재확인하세요.
        </Disclaimer>

        {/* 6. 관련 도구 — 앞 3개가 결과 아래 '이어서 해 볼 계산' */}
        <RelatedTools items={[
          { href: '/tools/life/zodiac', desc: '설날 기준 띠·60갑자·오행과 두 사람 궁합' },
          { href: '/tools/date/age', desc: '만 나이 통일법 기준 나이' },
          { href: '/tools/date/dday', desc: '바꾼 양력 날짜를 D-day로 저장' },
          { href: '/tools/date/military', desc: '입대일 기준 전역일·복무율' },
          { href: '/tools/date/history-era', desc: '단기·조선 왕 연호·간지 연도 변환' },
          { href: '/tools/date/holiday-bridge', desc: '설·추석 연휴에 연차 붙이기' },
        ]} />

      </div>
    </ToolPage>
  )
}
