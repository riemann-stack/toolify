import Link from 'next/link'
import EggTimerClient from './EggTimerClient'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from "@/components/ToolSection"
import Faq from '@/components/Faq'
import Callout from '@/components/Callout'
import UpdatedMeta from '@/components/UpdatedMeta'
import styles from './egg-timer.module.css'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'
import { calculate, fmtMS, DONENESS, SIZES, type CalcInputs } from './eggUtils'
import { eggGrade, eggGradeRangeText } from '@/lib/krEggGrades'

// 크기별 흔한 용도 (중량 기준은 lib/krEggGrades · 시간 보정은 eggUtils.SIZES)
const SIZE_USE: Record<string, string> = {
  wang: '대형마트·이중노른자 가능성', teuk: '마트·편의점 표준 (가장 흔함)', dae: '소형마트·재래시장', jung: '계란말이·간편식', so: '베이킹·도시락',
}
const XL_RANGE = eggGradeRangeText(eggGrade('XL'))

export const metadata = buildMetadata({
  path: '/tools/cooking/egg-timer',
  title: '계란 삶는 시간 계산기 — 반숙·완숙·잼노른자 8단계 + 한국 요리 프리셋 타이머',
  description:
    '반숙·완숙·잼노른자 8단계 익힘 + 한국 계란 크기·시작 온도·조리법·고도 자동 보정. 한국 요리 10종 프리셋과 실시간 타이머.',
  keywords: [
    '계란 삶는 시간', '계란 삶기', '계란 익히는 시간',
    '반숙 시간', '완숙 시간', '잼 노른자 시간',
    '라멘 계란 시간', '아지타마 시간', '양념장계란', '마야크 에그',
    '라면 계란 반숙', '김밥 계란', '장조림 계란', '백숙 계란',
    '특란 삶는 시간', '왕란 삶는 시간', '한국 계란 크기',
    '마요계란', '데빌드 에그', '에그 샐러드',
    '계란 껍질 잘 벗기기', '노른자 회녹색', '계란 갈라짐 방지',
    '냉장 계란 삶기', '실온 계란', '계란 찜기',
    '인스턴트팟 계란', '5-5-5 룰', '고도 계란 삶기',
    '계란 응고 온도', '계란 단백질', '온천계란 시간',
    '계란 타이머', '실시간 계란 알림',
  ],
})

/* ── 보정표·계산 예시 — 도구의 calculate()로 빌드 시 생성 ── */
const calc = (donenessId: string, over: Partial<CalcInputs> = {}) =>
  calculate({ donenessId, sizeId: 'teuk', tempId: 'room', methodId: 'boil', count: 1, altitudeM: 0, ...over })
const MATRIX_COLS: { label: string; over: Partial<CalcInputs> }[] = [
  { label: '특란·실온 (기준)', over: {} },
  { label: '특란·냉장', over: { tempId: 'fridge' } },
  { label: '왕란·냉장', over: { sizeId: 'wang', tempId: 'fridge' } },
  { label: '대란·실온', over: { sizeId: 'dae' } },
  { label: '찜기·특란·실온', over: { methodId: 'steam' } },
]
const MATRIX = DONENESS.map(d => ({ id: d.id, label: d.label, cells: MATRIX_COLS.map(c => fmtMS(calc(d.id, c.over).totalSec)) }))
const EX1 = calc('jammy', { sizeId: 'wang', tempId: 'fridge' })
const EX2 = calc('hard', { methodId: 'steam', count: 12 })
const EX3 = calc('soft', { sizeId: 'dae', altitudeM: 1000 })
const HARD_SEC = DONENESS.find(d => d.id === 'hard')!.seconds

const FAQ_LD = [
              {
                q: '냉장 vs 실온, 시간 얼마나 차이나나요?',
                a: '약 <strong>+1분 차이</strong>. 냉장(4°C) 계란을 끓는 물에 바로 넣으면 내부가 데워지는 데 추가 시간이 필요합니다. 또한 <strong>갈라짐 위험도 큼</strong> — 식초 1Ts 첨가 또는 30분~1시간 실온 방치 후 조리 권장.<br/><br/>반대로 미지근(30°C, 미지근 물에 5분 담갔다 빼기)은 −30초. 결과적으로 냉장 vs 미지근은 약 90초 차이.',
              },
              {
                q: '껍질이 안 벗겨질 때 해결법?',
                a: '4가지 핵심 —<br/>· <strong>5~7일 묵은 계란 사용</strong> — 너무 신선한 계란은 막이 단단해 안 벗겨짐<br/>· <strong>식초 1Ts 또는 베이킹소다 1ts</strong> 끓는 물에 첨가<br/>· <strong>삶은 직후 얼음물 5분</strong> — 막이 수축하며 흰자와 분리<br/>· <strong>둥근 쪽 (공기집)부터 까기</strong> — 살짝 굴려 균열 낸 뒤 시작<br/><br/>특히 잼 노른자는 흰자가 약해 더 어려움 — 묵은 계란 + 얼음물 조합 필수.',
              },
              {
                q: '노른자가 회녹색이 되는 이유?',
                a: '<strong>너무 오래 끓이면</strong> 흰자의 황(S)과 노른자의 철(Fe)이 반응해 황화철(FeS)이 형성됩니다. 회색-녹색 띠처럼 보이며 황 냄새가 납니다.<br/><br/><strong>안전성 문제는 없지만</strong> 식감과 비주얼이 떨어집니다.<br/>예방 —<br/>· 13분 넘게 삶았다면 그대로 두지 말고 바로 식히기<br/>· 완성 즉시 얼음물에 5분 (반응 정지) — 단단한 완숙(14분)은 특히 필수<br/>· 자주 발생하면 시간 1~2분 단축',
              },
              {
                q: '잼 노른자 정확한 시간은?',
                a: `<strong>7분 (특란 + 실온 + 끓는 물 투입)</strong>이 표준. 라멘 아지타마와 양념장계란(마야크 에그)의 핵심 단계입니다. 흰자는 완전히 익고 노른자는 걸쭉한 잼 농도.<br/><br/>정확도가 중요하니 다음 조건 통일 —<br/>· 크기: 특란(XL, ${XL_RANGE})<br/>· 온도: 실온 (30분 꺼낸 상태) — 냉장 시 8분<br/>· 조리법: 끓는 물 투입 → 정확히 7분 → 즉시 얼음물 5분<br/>· 껍질 까기: 5~7일 묵은 계란 사용 + 둥근 쪽부터<br/><br/>±15초 차이로 농도가 크게 달라지므로 타이머 필수.`,
              },
              {
                q: '라면 계란 반숙은 몇 분?',
                a: '취향에 따라 <strong>6분(반숙) ~ 7분(잼 노른자)</strong>이 무난합니다.<br/>· <strong>6분</strong> — 흰자 완전 익힘 + 노른자 약 60% 흐름<br/>· <strong>7분</strong> — 노른자가 걸쭉한 「잼」 농도 (라멘 아지타마와 동일, 가장 일반적)<br/>· <strong>5분</strong> — 거의 흐르는 상태. 노른자를 깨서 국물에 풀고 싶을 때<br/><br/><strong>라면과 동시 조리는 비추천</strong> — 라면 자체 조리 시간이 3~5분이라 6~7분짜리 계란을 같이 넣으면 라면이 너무 불어버립니다. 라면 끓이기 전에 따로 삶아두고 완성 직전에 올리는 것이 정석.',
              },
              {
                q: '12개 한꺼번에 삶을 때 시간 보정은?',
                a: '계란이 많을수록 물의 열용량이 부족해져 약간 더 시간이 걸립니다 —<br/>· <strong>1~11개</strong>: 표준 시간 (영향 미미)<br/>· <strong>12~17개</strong>: <strong>+1분</strong><br/>· <strong>18개+</strong>: <strong>+2분</strong> 또는 2번에 나눠 조리<br/><br/>또한 냄비가 너무 작으면 물 온도가 더 떨어지므로 큰 냄비 + 충분한 물(계란이 완전히 잠길 정도) 사용 권장.',
              },
              {
                q: '고도가 높은 곳에서 시간은?',
                a: '고도가 높을수록 물의 끓는점이 낮아져(100m당 -0.3°C) 더 오래 걸립니다 —<br/>· <strong>0~300m</strong> (한국 대부분 도시): 보정 불필요<br/>· <strong>500m</strong>: +5%<br/>· <strong>1,000m</strong> (한라산 영실): +10%<br/>· <strong>1,500m+</strong> (백두산·후지산): +15%<br/><br/>한국 도시에서는 거의 영향 없음. 캠핑·산행 시에만 고려.',
              },
              {
                q: '찜기로 삶으면 끓이기와 차이?',
                a: '<strong>찜기는 +1~2분(약 +10%) 더 필요</strong>합니다. 끓는 물에 직접 닿는 것보다 증기로 익히는 열전달이 약하기 때문.<br/><br/><strong>장점</strong> — 균일한 익힘(위치별 차이 적음), 껍질 잘 벗겨짐, 갈라짐 위험 적음.<br/><strong>단점</strong> — 시간 ↑, 정확도 ↓. 한 번에 많은 양(12개+) 익힐 때는 찜기가 유리.',
              },
              {
                q: '계란이 자꾸 갈라지는데 왜 그런가요?',
                a: '주요 원인 3가지 —<br/>· <strong>냉장 → 끓는 물 직행</strong> — 급격한 온도 차로 껍질 팽창. 30분 실온 방치 또는 미지근 물 5분 담그기로 예방<br/>· <strong>둥근 쪽 공기집 압력</strong> — 가열 시 공기가 팽창하면서 껍질을 깨뜨림. 압정으로 미세 구멍을 뚫어 압력 배출<br/>· <strong>물에 던져 넣기</strong> — 부드럽게 숟가락으로 살짝 내려놓기<br/><br/><strong>식초 1Ts 첨가</strong>도 효과적 — 새어나온 흰자가 빨리 응고해 더 이상 새지 않게 막아줍니다.',
              },
              {
                q: '온천계란(온센타마고)은 어떻게 만드나요?',
                a: '<strong>65~70°C 따뜻한 물에 30~40분</strong> 담가 천천히 익히는 방식입니다. 보통 삶은 계란과 다른 점은 <strong>흰자가 살짝 응고된 상태(반투명 푸딩)이고 노른자는 균일한 커스터드 농도</strong>가 된다는 것입니다.<br/><br/>가정용 간이 방법 —<br/>· 보온병에 70°C 물 + 계란 → 30분 방치<br/>· 또는 큰 냄비 끓는 물 끄고 계란 투입 → 10분 방치<br/><br/>본 도구의 8단계와는 별도 카테고리. 일본 료칸 조식·소바 토핑·오야꼬동에 사용.',
              },
            ]

export default function EggTimerPage() {
  return (
    <ToolPage width={880} slug="/tools/cooking/egg-timer">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/cooking/egg-timer" />계란 삶는 시간 계산기
      </h1>
      <p className="tp-lead">
        반숙·완숙·잼노른자 <strong style={{ color: 'var(--text)' }}>8단계 익힘</strong> + 계란 크기·시작 온도 자동 보정 + 실시간 타이머.
      </p>
      <UpdatedMeta
        date="2026년 9월"
        basis="계란 크기는 축산법 시행규칙 중량규격(2XL~S, 2026.5.21 명칭 개편) · 가열 기준은 식약처 살모넬라 예방 수칙(중심온도 75℃ 1분 이상)"
        sources={[
          { label: '농림축산식품부 계란 중량규격 명칭 개편(2026.5.21)', href: 'https://www.mafra.go.kr/home/5109/subview.do?enc=Zm5jdDF8QEB8JTJGYmJzJTJGaG9tZSUyRjc5MiUyRjU3Nzk4MiUyRmFydGNsVmlldy5kbyUzRg%3D%3D' },
          { label: '식약처 살모넬라 식중독 예방', href: 'https://www.mfds.go.kr/brd/m_99/view.do?seq=43647' },
          { label: 'USDA FSIS Shell Eggs from Farm to Table', href: 'https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/eggs/shell-eggs-farm-table' },
        ]}
      />

      <EggTimerClient />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>

        {/* 1. 익힘 8단계 시간표 */}
        <section>
          <h2 className="g-h2">익힘 8단계 — 30초 단위로 기억하자</h2>
          <p className="g-p">
            끓는 물에 특란을 넣은 순간부터 잰 시간 기준입니다. 30초 단위로 노른자 농도가 크게 달라지므로 타이머로 정확히 맞추세요.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['시간', '단계', '노른자 농도', '추천 요리'].map(h => (
                    <th scope="col" key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  ['5:00',   '흐름 노른자',     '완전 흐름',           '토스트 디핑·에그 베네딕트'],
                  ['6:00',   '반숙',            '60% 흐름',            '라면·우동·반숙 토핑'],
                  ['6:30',   '흐름반숙',        '가장자리 살짝 굳음',   '반숙 샐러드'],
                  ['7:00',   '잼 노른자',       '걸쭉한 잼 농도',       '라멘 아지타마·양념장계란'],
                  ['8:30',   '커스터드',        '커스터드 푸딩 농도',   '오야꼬동·찜요리'],
                  ['10:00',  '부드러운 완숙',    '균일·살짝 촉촉',       '에그 샌드위치'],
                  ['11:30',  '표준 완숙',       '균일하게 단단',        '마요계란·데일리'],
                  ['14:00',  '단단한 완숙',      '아주 단단',           '장조림·김밥·백숙용'],
                ].map(([t, stage, yolk, use], i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--accent)', fontWeight: 700, fontFamily: 'var(--font-sans)' }}>{t}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600 }}>{stage}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{yolk}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{use}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            ※ 특란({XL_RANGE}) + 실온(20°C) + 끓는 물 투입 기준. 냉장 계란은 +1분, 왕란은 +30초.
          </p>
        </section>

        {/* 2. 한국 계란 크기 */}
        <section>
          <h2 className="g-h2">한국 계란 크기 (축산물 등급판정 세부기준 중량규격)</h2>
          <p className="g-p">
            2026년 5월 21일 축산법 시행규칙 개정으로 명칭이 왕란→2XL, 특란→XL, 대란→L, 중란→M, 소란→S로 바뀌었습니다. 중량 기준은 그대로이고, 2026년 11월까지 6개월 유예기간 동안은 두 명칭이 함께 쓰입니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 480 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap', width: 70 }}>크기</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>무게 (g)</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>특란 대비 시간</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>용도</th>
                </tr>
              </thead>
              <tbody>
                {SIZES.map(z => [
                  z.label.replace('(', ' ('),
                  z.rangeG.replace('g+', 'g 이상'),
                  z.adjustmentSec === 0 ? '기준' : `${z.adjustmentSec > 0 ? '+' : '-'}${Math.abs(z.adjustmentSec)}초`,
                  SIZE_USE[z.id] ?? '',
                ]).map(([size, w, adj, use], i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--accent)', fontWeight: 700, whiteSpace: 'nowrap' }}>{size}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontWeight: 700, whiteSpace: 'nowrap' }}>{w}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)', fontFamily: 'var(--font-sans)', whiteSpace: 'nowrap' }}>{adj}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{use}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. 한국 요리 추천표 — 핵심 팁 컬럼 제거, 모바일 1줄 표시 */}
        <section>
          <h2 className="g-h2">한국 요리별 익힘 추천</h2>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 380 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>요리</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>추천 단계</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>시간</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['🍜 라면 계란',       '잼 노른자',    '7:00'],
                  ['🍙 김밥 계란',       '단단한 완숙',  '14:00'],
                  ['🥩 장조림 계란',     '표준 완숙',    '11:30'],
                  ['🍱 마야크(양념장)',  '잼 노른자',    '7:00'],
                  ['🍜 라멘 아지타마',   '잼 노른자',    '7:00'],
                  ['🥚 마요계란',       '표준 완숙',    '11:30'],
                  ['🍳 데빌드 에그',     '단단한 완숙',  '14:00'],
                  ['🥗 반숙 샐러드',     '흐름반숙',     '6:30'],
                  ['🐔 백숙용',         '단단한 완숙',  '14:00'],
                  ['🥚 데일리 한 알',   '반숙',         '6:00'],
                ].map(([dish, stage, time], i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600, whiteSpace: 'nowrap' }}>{dish}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--accent)', fontWeight: 700, whiteSpace: 'nowrap' }}>{stage}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontWeight: 700, textAlign: 'right' }}>{time}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ marginTop: 12 }}>
            <Callout tone="tip">
              <strong>특란 + 끓는 물 투입 + 실온</strong> 기준. 냉장 계란은 +1분, 왕란은 +30초. 라면 계란은 라면 끓이기와 별도로 삶은 뒤 토핑하는 것이 정확합니다 (라면 자체 조리 시간이 3~5분이라 동시 조리 어려움).
            </Callout>
          </div>
        </section>

        {/* 3-1. 보정 계산 방식 — calculate()로 생성 */}
        <section>
          <h2 className="g-h2">시간 보정은 이렇게 계산됩니다</h2>
          <p className="g-p">
            계산기는 익힘 단계의 기준 시간(특란·실온·끓는 물 투입)에서 출발해 순서대로 보정합니다. 먼저 <strong>찜기는 기준 시간 × 1.1</strong>을 하고, 계란 크기(왕란 +30초 · 대란 −15초 · 중란 −30초 · 소란 −45초)와 시작 온도(냉장 +1분 · 미지근 −30초)를 더합니다.
            찬물에 계란을 같이 넣고 끓이는 <strong>냉수 시작</strong>은 물이 끓는 순간 타이머를 켜고, 기준 시간에서 1분을 뺍니다. 그다음 <strong>고도 100m당 1%</strong>를 곱하고, 마지막으로 한 번에 <strong>12~17개는 +1분, 18개 이상은 +2분</strong>을 더합니다. 인스턴트팟(5-5-5 룰)은 이 보정과 관계없이 압력 5분·자연감압 5분·얼음물 5분으로 고정됩니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 560 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>익힘 단계</th>
                  {MATRIX_COLS.map(c => (
                    <th scope="col" key={c.label} style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MATRIX.map((r, i) => (
                  <tr key={r.id} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600, whiteSpace: 'nowrap' }}>{r.label}</td>
                    {r.cells.map((v, j) => (
                      <td key={j} style={{ padding: '10px 12px', textAlign: 'right', color: j === 0 ? 'var(--accent-ink)' : 'var(--text)', fontWeight: j === 0 ? 700 : 400, whiteSpace: 'nowrap' }}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            몇 가지 예를 풀어 보면 이렇습니다. 냉장고에서 바로 꺼낸 <strong>왕란으로 잼 노른자</strong>를 만들면 7분 + 30초(왕란) + 1분(냉장) = <strong>{fmtMS(EX1.totalSec)}</strong>입니다.
            <strong> 찜기에 특란 12개를 표준 완숙</strong>으로 찌면 11분 30초 × 1.1에 1분(12개)을 더해 <strong>{fmtMS(EX2.totalSec)}</strong>이 나옵니다.
            해발 1,000m 캠핑장에서 <strong>대란 반숙</strong>을 삶으면 (6분 − 15초) × 1.10 = <strong>{fmtMS(EX3.totalSec)}</strong>으로, 물이 100℃보다 낮은 온도에서 끓는 만큼 시간을 늘립니다.
            보정값은 가정용 냄비·가스레인지에서 흔히 쓰는 경험치라, 화력이 약하거나 물이 적어 계란을 넣은 뒤 다시 끓기까지 오래 걸리면 표보다 30초~1분 더 필요할 수 있습니다. 한 번 삶아 잘라 보고 다음번에 30초 단위로 조정하세요.
          </p>
        </section>

        {/* 3-2. 식품 안전·보관 */}
        <section>
          <h2 className="g-h2">반숙 계란과 식품 안전 · 삶은 계란 보관</h2>
          <p className="g-p">
            달걀 껍데기와 드물게 내용물에는 살모넬라균이 있을 수 있습니다. 식약처는 달걀 요리를 <strong>중심온도 75℃에서 1분 이상</strong> 가열하고, 가급적 <strong>노른자와 흰자가 모두 단단해질 때까지</strong> 익혀 먹도록 권합니다.
            표의 반숙·잼 노른자처럼 노른자가 흐르는 단계는 이 기준에 못 미치므로, 영유아·임신부·고령자·면역력이 약한 사람에게는 노른자까지 굳는 <strong>표준 완숙({fmtMS(HARD_SEC)}) 이상</strong>을 고르는 것이 안전합니다.
            생달걀을 만진 뒤에는 비누로 손을 씻고, 금이 간 달걀은 삶기 전에 버리거나 바로 완전히 익혀 쓰세요.
          </p>
          <p className="g-p">
            삶은 계란은 식힌 뒤 냉장 보관하고 실온에는 2시간 이상 두지 마세요. 미국 USDA 식품안전검사청(FSIS)은 삶은 계란을 조리 후 2시간 안에 냉장하면 <strong>껍질째든 깐 것이든 냉장 7일</strong>까지 안전하다고 안내합니다. 다만 껍질을 깐 계란은 표면이 마르고 냉장고 냄새를 쉽게 흡수하므로, 맛을 생각하면 밀폐 용기에 담아 되도록 빨리 먹는 편이 낫습니다.
            장조림·양념장 계란(마야크 에그)처럼 절이는 계란도 반드시 냉장 보관하고, 반숙으로 만든 절임 계란은 완숙보다 빨리 먹는 편이 좋습니다. 노른자 테두리가 회녹색으로 변한 것은 오래 익혀 생긴 황화철로, 먹어도 안전합니다.
          </p>
        </section>

        {/* 4. FAQ — 아코디언 */}
        <section>
          <Faq items={FAQ_LD} />
        </section>

        {/* 5. 응고 온도 과학 */}
        <section>
          <h2 className="g-h2">흰자·노른자 응고 온도 (왜 30초 차이로 농도가 달라지나)</h2>
          <p className="g-p">
            계란은 단백질 덩어리이고, 단백질은 일정 온도에 도달하면 변성·응고합니다. 흰자와 노른자는 굳기 시작하는 온도가 다르고, 끓는 물(100°C)에 넣은 계란은 바깥부터 데워지므로 시간이 지날수록 중심 온도가 아래 임계점을 차례로 지납니다.
            본 도구의 8단계 시간은 열전달을 직접 계산한 값이 아니라, 특란·실온·끓는 물 투입 조건에서 각 단계의 노른자 상태가 나오는 <strong>경험적 표준 시간</strong>입니다.
          </p>
          <ul className="g-list">
            <li><strong style={{ color: 'var(--text)' }}>흰자 응고 시작: 62°C</strong> — 투명한 액체 → 불투명 흰색</li>
            <li><strong style={{ color: 'var(--text)' }}>흰자 완전 응고: 80°C</strong> — 단단한 흰자</li>
            <li><strong style={{ color: 'var(--text)' }}>노른자 응고 시작: 65°C</strong> — 점도 ↑</li>
            <li><strong style={{ color: 'var(--text)' }}>노른자 잼 농도: 70°C</strong> — 라멘 아지타마</li>
            <li><strong style={{ color: 'var(--text)' }}>노른자 완전 응고: 78°C</strong> — 단단한 완숙</li>
          </ul>
          <p className="g-p">
            계란 내부는 외부보다 천천히 데워지므로(특히 노른자는 중심에 있음), 같은 끓는 물이라도 시간에 따라 노른자 중심 온도가 65~78°C 사이를 통과합니다. 30초 차이가 큰 이유 — 임계 온도 구간이 좁아 30초만 더 익혀도 잼이 굳어지기 시작.
          </p>
        </section>

        {/* 6. 관련 도구 — 2열 카드 그리드 */}
        <section>
          <h2 className="g-h2">함께 쓰면 좋은 도구</h2>
          <div className={styles.relatedGrid}>
            {[
              { href: '/tools/cooking/microwave',     icon: '🔥', name: '전자레인지 출력 환산기', desc: '600~1200W 양방향 변환·식품 프리셋' },
              { href: '/tools/cooking/ramen',         icon: '🍜', name: '라면 물양 계산기',       desc: '라면별 권장 물양·조리 시간' },
              { href: '/tools/cooking/frying',        icon: '🍳', name: '튀김 시간 계산기',       desc: '재료별 기름 온도·튀김 시간' },
              { href: '/tools/cooking/thawing',       icon: '🧊', name: '해동 시간 계산기',       desc: '식품·두께·전자레인지별 해동' },
              { href: '/tools/cooking/baker-percent', icon: '🥖', name: '베이커 퍼센트 계산기',   desc: '제빵 배합비·수분율·르방' },
              { href: '/tools/cooking/serving',       icon: '🍽️', name: '1인분 분량 계산기',     desc: '재료별 인분 분량·장보기 리스트' },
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
        </section>

      </div>
    </ToolPage>
  )
}
