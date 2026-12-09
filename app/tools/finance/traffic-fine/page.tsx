import TrafficFineClient from './TrafficFineClient'
import {
  CRIME_100, CRIME_100X3, CRIME_80, COURT_COUNT_TEXT, COURT_TEXT, EXPIRE_TEXT, PLEDGE_EXCEPT_TEXT, PLEDGE_TEXT, REVOKE_TEXT,
  ZONE_FINE_CAP_TEXT, ZONE_HOURS_TEXT,
  ZONE_POINTS_TEXT, amountText, manCell, permilleText, pointsCell, repeatRuleText, speedGuideRows, triText, violationGuideRows,
  zoneGuideRows,
} from './trafficFineUtils'
import {
  COURT_NEGLECT, CREDITS, DAYS_PER_POINT, EDU_RELIEF, FINE_PAYMENT, MODEL_DRIVER_DIVISOR, PARKING_LONG_HOURS, PASSENGER_BELT_PENALTY,
  PENALTY_PAYMENT, POINTS_WINDOW_YEARS, REVOKE_THRESHOLDS, SPEED_BANDS, SPEED_CRIMES, SUSPEND_FROM, penaltyStages, quoteViolation,
  speedBandText, type SpeedBand, type ViolationId, type ZoneId,
} from '@/lib/krTrafficFines'
import { todayStr } from '@/lib/date'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from '@/components/ToolSection'
import Faq from '@/components/Faq'
import Callout from '@/components/Callout'
import DataFigure from '@/components/DataFigure'
import Disclaimer from '@/components/Disclaimer'
import RelatedTools from '@/components/RelatedTools'
import UpdatedMeta from '@/components/UpdatedMeta'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'

export const metadata = buildMetadata({
  path: '/tools/finance/traffic-fine',
  title: '교통 과태료·범칙금·벌점 계산기 — 과속·신호위반·주정차, 카메라와 현장 단속 비교',
  description: '위반 항목·차종·장소를 고르면 경찰 현장 단속의 범칙금과 벌점, 무인 카메라 과태료를 나란히 보여 줍니다. 어린이보호구역 가중, 납부 기한을 넘겼을 때의 가산금, 누적 벌점에 따른 면허 정지·취소 기준까지 도로교통법 시행령·시행규칙 별표로 계산합니다.',
  keywords: [
    '과태료 계산기', '범칙금 계산기', '벌점 계산기', '속도위반 과태료', '신호위반 범칙금', '과태료 범칙금 차이',
    '어린이보호구역 과태료', '주정차 과태료', '면허정지 벌점', '면허취소 벌점', '벌점 소멸',
  ],
})

/* ── 빌드 때 계산 — 문장 속 숫자도 계산기와 같은 lib 함수에서 ── */
const F = FINE_PAYMENT
const P = PENALTY_PAYMENT
const ex = (id: ViolationId, band: SpeedBand = 'to40', zone: ZoneId = 'none') =>
  quoteViolation({ id, vehicle: 'car', zone, zoneHours: true, band, long: false })
const SIG = ex('signal')
const SIG_Z = ex('signal', 'to40', 'child')
const LE20 = ex('speed', 'le20')
const TO40 = ex('speed', 'to40')
const TO80 = ex('speed', 'to80')
const CENTER = ex('center')
const PARK = ex('parking')
const PARK_LONG = quoteViolation({ id: 'parking', vehicle: 'car', zone: 'none', zoneHours: true, band: 'to40', long: true })
const PARK_CHILD = ex('parking', 'to40', 'child')
const PARK_SENIOR = ex('parking', 'to40', 'senior')
const LE20_HI = SPEED_BANDS[0].hi ?? 0
const CROSS_Z = ex('crosswalk', 'to40', 'child')
const SIG_STAGE = penaltyStages(SIG.penalty ?? 0, false)
const LE20_STAGE = penaltyStages(LE20.penalty ?? 0, true)
const SIG_FINE_LATE = (SIG.fine ?? 0) * (100 + F.latePct) / 100
const SIG_FINE_COURT = (SIG.fine ?? 0) * (100 + F.courtPct) / 100
const TOP_BAND_LO = SPEED_BANDS.find(b => b.id === 'to80')?.lo ?? 0
const SPEED_ROWS = speedGuideRows('none')
const ZONE_ROWS = zoneGuideRows('car')
const ALL_ROWS = violationGuideRows('car')
const [R1] = REVOKE_THRESHOLDS
const won = (n: number | null) => (n === null ? '—' : amountText(n))

const FAQ_LD = [
  {
    q: '과태료를 내면 벌점이 없나요?',
    a: `네. 무인 카메라에 찍혀 차 주인(고용주등)에게 나오는 과태료(도로교통법 제160조제3항)는 운전자를 따지지 않으므로 <strong>벌점이 매겨지지 않습니다</strong>. 다만 과태료 사전통지를 받고 의견을 내거나 이의를 제기해 실제 운전자가 밝혀지면 과태료를 부과하지 않고(같은 조 제4항제3호) 그 운전자에게 범칙금과 벌점이 갑니다. 예를 들어 승용차 신호위반이면 과태료 ${won(SIG.penalty)} 대신 범칙금 ${won(SIG.fine)}과 벌점 ${SIG.points}점입니다.`,
  },
  {
    q: '범칙금과 과태료 중 어느 쪽이 유리한가요?',
    a: `금액만 보면 대부분 범칙금이 조금 적지만 벌점이 붙습니다. 승용차 기준 신호위반은 범칙금 ${won(SIG.fine)}·벌점 ${SIG.points}점과 과태료 ${won(SIG.penalty)}, 중앙선 침범은 범칙금 ${won(CENTER.fine)}·벌점 ${CENTER.points}점과 과태료 ${won(CENTER.penalty)}입니다. 벌점은 ${POINTS_WINDOW_YEARS}년 동안 쌓여 ${SUSPEND_FROM}점부터 면허 정지, ${R1.years}년 ${R1.points}점이면 취소로 이어지므로 이미 벌점이 쌓여 있다면 벌점이 붙지 않는 과태료 쪽이 면허 처분 기준에서 멀어집니다. 운전자를 밝힐지는 본인이 정하는 일이고, 이 계산기는 두 길의 금액과 벌점을 나란히 보여 줄 뿐입니다.`,
  },
  {
    q: '범칙금을 기한 안에 못 내면 어떻게 되나요?',
    a: `범칙금은 통고서를 받은 날부터 <strong>${F.dueDays}일 안</strong>에 내야 하고(도로교통법 제164조제1항), 넘기면 그다음 ${F.lateDays}일 안에 ${F.latePct}%를 더해 냅니다(같은 조 제2항). 그래도 안 내면 즉결심판이 청구되는데, 청구 전이나 선고 전까지 ${F.courtPct}%를 더한 금액을 내면 즉결심판을 받지 않습니다(제165조). 승용차 신호위반 ${won(SIG.fine)}이면 ${won(SIG_FINE_LATE)}, ${won(SIG_FINE_COURT)}으로 늘어납니다. ${COURT_TEXT}(시행규칙 별표 28). 범칙금은 나눠 낼 수 없습니다(시행령 제96조제2항).`,
  },
  {
    q: '어린이보호구역 가중은 밤에도 적용되나요?',
    a: `아니요. 어린이보호구역과 노인·장애인보호구역의 무거운 과태료·범칙금·벌점은 <strong>${ZONE_HOURS_TEXT}</strong>에 신호·속도·보행자 보호·주정차 등을 위반했을 때 적용됩니다(시행령 제88조제4항 단서·제93조제2항, 시행규칙 별표 28 주4). 그 밖의 시간에는 일반 도로와 같은 금액·벌점으로 계산합니다.`,
  },
  {
    q: '벌점은 언제 사라지나요?',
    a: `${EXPIRE_TEXT}(시행규칙 별표 28 1.나.(2)). 처분벌점이 ${SUSPEND_FROM}점 이상이 되어 정지처분을 받았다면 집행된 벌점은 처분벌점에서 빠지지만, 면허 취소 기준(${REVOKE_TEXT})을 볼 때는 지난 ${POINTS_WINDOW_YEARS}년의 누산점수로 셉니다. 남은 벌점은 경찰청 교통민원24(efine.go.kr)의 운전면허정보조회에서 확인할 수 있습니다.`,
  },
  {
    q: `과태료를 미리 내면 모두 ${P.reducePct}% 깎아 주나요?`,
    a: `아니요. 의견 제출 기한 안에 스스로 내면 감경할 수 있다는 규정(질서위반행위규제법 제18조)이 있지만, 도로교통법 과태료는 <strong>시행규칙 별표 39에 적힌 위반만</strong> ${P.reducePct}% 감경하고 그 밖의 위반은 감경하지 않습니다(별표 39 주1). 주정차 위반, 제한속도를 ${speedBandText('le20')}로 넘긴 속도위반, 동승자 안전띠 미착용 등이 대상이라 승용차 ${speedBandText('le20')} 속도위반 과태료 ${won(LE20.penalty)}은 ${won(LE20_STAGE.early)}이 되지만, 신호위반 과태료 ${won(SIG.penalty)}은 그대로입니다.`,
  },
  {
    q: `시속 ${SPEED_CRIMES.over80.overKmh}km를 넘게 과속하면 범칙금이 얼마인가요?`,
    a: `최고속도보다 ${SPEED_CRIMES.over80.overKmh}km/h를 넘긴 과속은 범칙금(통고처분) 대상이 아니라 형사처벌 조항이 적용됩니다. ${SPEED_CRIMES.over80.overKmh}km/h 초과는 ${CRIME_80}(${SPEED_CRIMES.over80.ref}), ${SPEED_CRIMES.over100.overKmh}km/h 초과는 ${CRIME_100}(${SPEED_CRIMES.over100.ref}), ${SPEED_CRIMES.over100.overKmh}km/h 초과를 ${SPEED_CRIMES.over100x3.times}회 이상 하면 ${CRIME_100X3}(${SPEED_CRIMES.over100x3.ref})이고 면허가 취소됩니다. 벌점은 ${speedBandText('to100')}가 ${ex('speed', 'to100').points}점, ${speedBandText('over100')}가 ${ex('speed', 'over100').points}점입니다. 음주운전 처벌은 <a href="/tools/health/blood-alcohol">혈중알코올농도 계산기</a>에서 볼 수 있어요.`,
  },
]

export default function TrafficFinePage() {
  return (
    <ToolPage width={760} slug="/tools/finance/traffic-fine">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/finance/traffic-fine" />교통 과태료·범칙금·벌점 계산기
      </h1>
      <p className="tp-lead">
        위반 항목·차종·장소를 고르면 경찰 현장 단속의 <strong style={{ color: 'var(--text)' }}>범칙금과 벌점</strong>, 무인 카메라에 찍혔을 때의 <strong style={{ color: 'var(--text)' }}>과태료</strong>를 나란히 보여 드려요. 누적 벌점 탭에서는 면허 정지·취소 기준과 견줘 봅니다.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis="도로교통법 시행령 별표 6·7(과태료)·별표 8·10(범칙금), 시행규칙 별표 28(벌점·면허 정지·취소)·별표 39(과태료 감경), 도로교통법 제160조·제164조·제165조, 질서위반행위규제법 제16조·제18조·제24조 — 2026년 12월 3일 시행 법령 원문 기준"
        sources={[
          { label: '도로교통법 시행령 [별표 8] 범칙행위 및 범칙금액(운전자)', href: 'https://www.law.go.kr/lsBylInfoPLinkR.do?bylCls=BE&lsNm=%EB%8F%84%EB%A1%9C%EA%B5%90%ED%86%B5%EB%B2%95+%EC%8B%9C%ED%96%89%EB%A0%B9&bylNo=0008&bylBrNo=00' },
          { label: '도로교통법 시행령 [별표 6] 과태료의 부과기준', href: 'https://www.law.go.kr/lsBylInfoPLinkR.do?bylCls=BE&lsNm=%EB%8F%84%EB%A1%9C%EA%B5%90%ED%86%B5%EB%B2%95+%EC%8B%9C%ED%96%89%EB%A0%B9&bylNo=0006&bylBrNo=00' },
          { label: '도로교통법 시행령 [별표 7] 보호구역 과태료 부과기준', href: 'https://www.law.go.kr/lsBylInfoPLinkR.do?bylCls=BE&lsNm=%EB%8F%84%EB%A1%9C%EA%B5%90%ED%86%B5%EB%B2%95+%EC%8B%9C%ED%96%89%EB%A0%B9&bylNo=0007&bylBrNo=00' },
          { label: '도로교통법 시행령 [별표 10] 보호구역 범칙행위 및 범칙금액', href: 'https://www.law.go.kr/lsBylInfoPLinkR.do?bylCls=BE&lsNm=%EB%8F%84%EB%A1%9C%EA%B5%90%ED%86%B5%EB%B2%95+%EC%8B%9C%ED%96%89%EB%A0%B9&bylNo=0010&bylBrNo=00' },
          { label: '도로교통법 시행규칙 [별표 28] 운전면허 취소·정지처분 기준', href: 'https://www.law.go.kr/lsBylInfoPLinkR.do?bylCls=BE&lsNm=%EB%8F%84%EB%A1%9C%EA%B5%90%ED%86%B5%EB%B2%95+%EC%8B%9C%ED%96%89%EA%B7%9C%EC%B9%99&bylNo=0028&bylBrNo=00' },
          { label: '도로교통법 시행규칙 [별표 39] 과태료의 감경기준', href: 'https://www.law.go.kr/lsBylInfoPLinkR.do?bylCls=BE&lsNm=%EB%8F%84%EB%A1%9C%EA%B5%90%ED%86%B5%EB%B2%95+%EC%8B%9C%ED%96%89%EA%B7%9C%EC%B9%99&bylNo=0039&bylBrNo=00' },
          { label: '국가법령정보센터 — 도로교통법', href: 'https://www.law.go.kr/법령/도로교통법' },
          { label: '국가법령정보센터 — 질서위반행위규제법', href: 'https://www.law.go.kr/법령/질서위반행위규제법' },
        ]}
      />

      <TrafficFineClient buildDate={todayStr()} />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* 1. 범칙금과 과태료 */}
        <section>
          <h2 className="g-h2">범칙금과 과태료, 무엇이 다른가요</h2>
          <p className="g-p">
            같은 신호위반이라도 누가 단속했느냐에 따라 처리가 갈립니다. 경찰이 현장에서 차를 세우면 운전한 사람에게 <strong>범칙금</strong>{' '}납부통고서를 주고(도로교통법 제163조), 통고서에 벌점이 함께 적혀 운전면허 기록에 남습니다.
            무인 카메라나 영상으로 찍히면 누가 운전했는지 바로 알 수 없으니 차의 주인이나 사용자(법에서는 &lsquo;고용주등&rsquo;)에게 <strong>과태료</strong>를 매깁니다(제160조제3항). 과태료는 사람이 아니라 차에 매기는 셈이라 벌점이 없고, 금액은 대개 범칙금보다 조금 많습니다.
          </p>
          <p className="g-p">
            승용차가 신호를 어기면 현장 단속은 범칙금 {won(SIG.fine)}과 벌점 {SIG.points}점, 무인 카메라는 과태료 {won(SIG.penalty)}입니다. 과태료 사전통지를 받은 뒤 의견을 내 실제 운전자가 밝혀지면 과태료는 부과하지 않고(제160조제4항제3호) 그 사람에게 범칙금과 벌점이 갑니다.
            렌터카·리스 회사가 차만 빌려준 것이 분명하면 회사에도 과태료를 부과하지 않습니다(같은 항 제4호).
          </p>
          <DataFigure n={1} title="범칙금과 과태료 비교" source={<>자료: 도로교통법 제160조·제163조~제165조, 시행령 제88조·별표 6~10, 시행규칙 별표 28·39, 질서위반행위규제법 제16조·제18조·제24조</>}>
            <table>
              <thead>
                <tr><th scope="col">구분</th><th scope="col">범칙금(현장 단속)</th><th scope="col">과태료(무인 단속)</th></tr>
              </thead>
              <tbody>
                <tr><th scope="row">내는 사람</th><td>운전한 사람</td><td>차 주인·사용자(고용주등)</td></tr>
                <tr><th scope="row">금액 표</th><td>시행령 별표 8·10</td><td>시행령 별표 6·7</td></tr>
                <tr><th scope="row">벌점</th><td>있음(시행규칙 별표 28)</td><td>없음</td></tr>
                <tr><th scope="row">납부 기한</th><td>통고서 받고 {F.dueDays}일</td><td>고지서 받고 {P.dueDays}일</td></tr>
                <tr><th scope="row">기한을 넘기면</th><td>{F.lateDays}일 안 +{F.latePct}%, 그 뒤 즉결심판(+{F.courtPct}%까지 내면 면제)</td><td>가산금 {P.latePct}%, 매달 {permilleText(P.monthlyPermille)}씩 최대 {P.monthlyMaxMonths}개월</td></tr>
                <tr><th scope="row">미리 내면</th><td>감경 없음</td><td>의견 제출 기한 안 {P.reducePct}% 감경(별표 39 대상만)</td></tr>
              </tbody>
            </table>
          </DataFigure>
        </section>

        {/* 2. 속도위반 */}
        <section>
          <h2 className="g-h2">속도위반 구간별 금액과 벌점</h2>
          <p className="g-p">
            속도위반은 제한속도를 얼마나 넘었는지에 따라 구간이 나뉩니다. 범칙금·과태료 표는 {TOP_BAND_LO}km/h 초과를 한 칸으로 묶지만 벌점은 더 잘게 올라가서, {speedBandText('to80')}는 {TO80.points}점으로 그 자체로 면허 정지 기준({SUSPEND_FROM}점)을 넘습니다.
            {SPEED_CRIMES.over80.overKmh}km/h를 넘기면 범칙금으로 끝나지 않고 형사처벌 조항이 적용됩니다. 승용차가 {speedBandText('to40')}로 과속하면 현장 단속은 범칙금 {won(TO40.fine)}·벌점 {TO40.points}점, 카메라는 과태료 {won(TO40.penalty)}입니다.
          </p>
          <DataFigure n={2} title="속도위반 범칙금·과태료·벌점(일반 도로)" unit="승합·승용·이륜, 원" source={<>자료: 도로교통법 시행령 별표 8(범칙금)·별표 6 제4호(과태료), 시행규칙 별표 28(벌점), 도로교통법 제153조·제154조</>}>
            <table>
              <thead>
                <tr><th scope="col">초과 속도</th><th scope="col">범칙금</th><th scope="col">과태료</th><th scope="col">벌점</th></tr>
              </thead>
              <tbody>
                {SPEED_ROWS.map(r => (
                  <tr key={r.band}>
                    <th scope="row">{r.label}</th>
                    <td className="r">{r.fine ? triText(r.fine) : '형사처벌'}</td>
                    <td className="r">{triText(r.penalty)}</td>
                    <td className="r">{pointsCell(r.points)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <p className="g-p">
            구간의 경계는 &lsquo;초과&rsquo;와 &lsquo;이하&rsquo;로 정해져 있어서, 제한속도보다 꼭 {LE20_HI}km/h 더 빨랐다면 &lsquo;{speedBandText('le20')}&rsquo; 구간입니다. 계산기는 고지서에 적힌 초과 속도가 어느 구간에 드는지로만 계산합니다.
            {SPEED_CRIMES.over100.overKmh}km/h를 넘긴 과속은 {CRIME_100}, 그런 과속을 {SPEED_CRIMES.over100x3.times}회 이상 하면 {CRIME_100X3}이고 면허가 취소됩니다.
          </p>
        </section>

        {/* 3. 보호구역 */}
        <section>
          <h2 className="g-h2">어린이·노인 보호구역에서는 얼마나 무거워지나요</h2>
          <p className="g-p">
            어린이보호구역과 노인·장애인보호구역에서 {ZONE_HOURS_TEXT}에 신호·속도·보행자 보호·주정차 규정을 어기면 따로 정한 무거운 표가 적용됩니다. 범칙금은 시행령 별표 10, 과태료는 별표 7이고, 벌점은 시행규칙 별표 28 (주)4에 따라 {speedBandText('to80')}와 그 위 과속은 {ZONE_POINTS_TEXT.fixed}, 신호위반·{speedBandText('to60')}·{speedBandText('to40')}·보행자 보호 위반은 {ZONE_POINTS_TEXT.multiplier}가 됩니다.
            승용차 신호위반이면 범칙금이 {won(SIG.fine)}에서 {won(SIG_Z.fine)}으로, 벌점이 {SIG.points}점에서 {SIG_Z.points}점으로 올라갑니다.
          </p>
          <DataFigure n={3} title="보호구역에서 달라지는 금액·벌점(승용자동차등)" unit="일반 → 어린이보호구역" source={<>자료: 도로교통법 시행령 별표 7·10, 시행규칙 별표 28 (주)4·제15호의2 — {ZONE_HOURS_TEXT} 기준</>}>
            <table>
              <thead>
                <tr><th scope="col">위반</th><th scope="col">범칙금</th><th scope="col">과태료</th><th scope="col">벌점</th></tr>
              </thead>
              <tbody>
                {ZONE_ROWS.map(r => (
                  <tr key={r.label}>
                    <th scope="row">{r.label}</th>
                    <td className="r">{manCell(r.base.fine)} → {manCell(r.child.fine)}</td>
                    <td className="r">{manCell(r.base.penalty)} → {manCell(r.child.penalty)}</td>
                    <td className="r">{pointsCell(r.base.points)} → {pointsCell(r.child.points)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <p className="g-p">
            노인·장애인보호구역도 대부분 같은 금액이지만 두 가지가 다릅니다. 주정차 범칙금·과태료는 어린이보호구역보다 낮게 정해져 있고(승용차 주정차 과태료가 어린이보호구역 {won(PARK_CHILD.penalty)}, 노인·장애인보호구역 {won(PARK_SENIOR.penalty)}), {speedBandText('le20')} 과속에 벌점을 매기는 규정(별표 28 제15호의2)은 어린이보호구역에만 있습니다.
            보호구역의 횡단보도 보행자 보호 위반은 범칙금과 벌점만 무거워지고, 무인 단속 과태료는 일반 도로 금액 그대로입니다 — 그래서 이 경우에는 범칙금({won(CROSS_Z.fine)})이 과태료({won(CROSS_Z.penalty)})보다 많습니다.
            보호구역 {TOP_BAND_LO}km/h 초과 과속 범칙금은 늦게 내 가산금이 붙어도 {ZONE_FINE_CAP_TEXT}을 넘지 않습니다(별표 10 비고 5).
          </p>
        </section>

        {/* 4. 위반별 한눈에 */}
        <section>
          <h2 className="g-h2">위반별 범칙금·벌점·과태료 한눈에</h2>
          <p className="g-p">
            가장 흔히 찾는 위반을 승용자동차등 기준으로 모았습니다. 벌점이 &lsquo;없음&rsquo;인 위반(불법 유턴·끼어들기·방향지시등·안전띠·주정차 등)은 범칙금을 내도 면허 기록에 점수가 쌓이지 않고, 과태료가 &lsquo;없음&rsquo;인 위반은 사진으로 차 주인에게 과태료를 매기는 조항에 없어 경찰의 현장 단속으로만 처리됩니다.
            승합자동차등(승합차·대형 화물차 등)은 대개 조금 더 많고 이륜자동차등은 적으니, 정확한 금액은 위 계산기에서 차종을 바꿔 보세요.
          </p>
          <DataFigure n={4} title="위반별 범칙금·벌점·과태료(승용자동차등, 일반 도로)" unit="원" fold source={<>자료: 도로교통법 시행령 별표 6·8, 시행규칙 별표 28</>}>
            <table>
              <thead>
                <tr><th scope="col">위반</th><th scope="col">범칙금</th><th scope="col">벌점</th><th scope="col">과태료</th></tr>
              </thead>
              <tbody>
                {ALL_ROWS.map(r => (
                  <tr key={r.id}>
                    <th scope="row">{r.label}</th>
                    <td className="r">{manCell(r.fine)}</td>
                    <td className="r">{pointsCell(r.points)}</td>
                    <td className="r">{r.penalty === null ? '없음' : manCell(r.penalty)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <p className="g-p">
            주정차 위반은 같은 곳에 {PARKING_LONG_HOURS}시간 이상 세워 두면 과태료가 한 단계 올라가고(승용차 {won(PARK.penalty)} → {won(PARK_LONG.penalty)}), 소방시설 주변 주정차는 더 무거운 별도 기준이라 이 표와 계산기에 넣지 않았습니다.
            동승자가 안전띠를 매지 않으면 운전자에게 과태료가 나오는데, 동승자 나이가 {PASSENGER_BELT_PENALTY.ageCut}세 미만이면 {won(PASSENGER_BELT_PENALTY.under13)}, 그 이상이면 {won(PASSENGER_BELT_PENALTY.from13)}입니다.
          </p>
        </section>

        {/* 5. 벌점 누적 */}
        <section>
          <h2 className="g-h2">벌점이 쌓이면 — 면허 정지와 취소 기준</h2>
          <p className="g-p">
            벌점은 위반한 날을 기준으로 지난 {POINTS_WINDOW_YEARS}년 동안의 것을 모두 더해 관리합니다(시행규칙 별표 28 1.나.(1)). 이렇게 더한 점수를 <strong>누산점수</strong>, 그중 아직 정지처분으로 치르지 않은 점수를 <strong>처분벌점</strong>이라고 합니다.
            처분벌점이 {SUSPEND_FROM}점 이상이 되면 면허가 정지되고, 정지 기간은 원칙적으로 벌점 1점을 {DAYS_PER_POINT}일로 셉니다. 누산점수가 기간별 기준에 닿으면 면허가 취소됩니다.
          </p>
          <DataFigure n={5} title="누산 벌점에 따른 면허 처분" source={<>자료: 도로교통법 시행규칙 별표 28 1. 일반기준 다목</>}>
            <table>
              <thead>
                <tr><th scope="col">기준</th><th scope="col">점수</th><th scope="col">처분</th></tr>
              </thead>
              <tbody>
                {REVOKE_THRESHOLDS.map(t => (
                  <tr key={t.years}><th scope="row">{t.years}년 누산점수</th><td className="r">{t.points}점 이상</td><td>면허 취소</td></tr>
                ))}
                <tr><th scope="row">처분벌점</th><td className="r">{SUSPEND_FROM}점 이상</td><td>면허 정지(1점 = {DAYS_PER_POINT}일)</td></tr>
              </tbody>
            </table>
          </DataFigure>
          <p className="g-p">
            벌점을 줄이는 길도 별표에 정해져 있습니다. 처분벌점이 {SUSPEND_FROM}점 미만일 때 벌점감경교육을 마치면 처분벌점에서 {EDU_RELIEF.points}점을 빼고, 정지처분을 받게 된 사람이 법규준수교육을 마치면 정지 기간에서 {EDU_RELIEF.days}일, 이어서 현장참여교육까지 마치면 {EDU_RELIEF.fieldExtraDays}일을 더 줄입니다.
            모범운전자는 정지 기간을 {MODEL_DRIVER_DIVISOR}분의 1로 줄이되 교통사고로 받은 벌점이 섞이면 줄이지 않습니다. {PLEDGE_TEXT} — 다만 {PLEDGE_EXCEPT_TEXT}. 인명 피해가 난 뺑소니 차량을 검거하거나 신고해 검거하게 하면 그때마다 {CREDITS.hitAndRunReport}점의 특혜점수를 받아 정지·취소 처분을 받게 될 때 누산점수에서 뺍니다.
          </p>
          <Callout tone="warn" title="범칙금을 안 내고 버티면 벌점이 붙습니다">
            {COURT_TEXT}. 이때도 통고받은 범칙금에 {F.courtPct}%를 더한 금액을 내고 증빙을 내면 정지처분을 하지 않거나 남은 기간을 면제합니다(별표 28 주2). {COURT_COUNT_TEXT}({COURT_NEGLECT.countRef}).
          </Callout>
        </section>

        {/* 6. 납부 기한과 감경 */}
        <section>
          <h2 className="g-h2">납부 기한과 감경 — 늦으면 얼마나 붙나요</h2>
          <p className="g-p">
            범칙금은 통고서를 받은 날부터 {F.dueDays}일 안에 내야 합니다. 그 기간을 넘기면 다음 날부터 {F.lateDays}일 안에 {F.latePct}%를 더해 내고, 그래도 안 내면 경찰서장이 즉결심판을 청구합니다. 청구되기 전이나 선고 전까지 범칙금에 {F.courtPct}%를 더해 내면 즉결심판을 받지 않습니다.
            승용차 신호위반 범칙금 {won(SIG.fine)}은 이렇게 {won(SIG_FINE_LATE)}, {won(SIG_FINE_COURT)}으로 늘어납니다.
          </p>
          <p className="g-p">
            과태료는 부과 전에 사전통지가 오고, {P.opinionMinDays}일 이상의 의견 제출 기간이 주어집니다(질서위반행위규제법 제16조). 이 기간 안에 스스로 내면 감경할 수 있는데, 도로교통법 과태료는 시행규칙 별표 39에 적힌 위반(주정차 위반, {speedBandText('le20')} 속도위반, 동승자 안전띠 미착용 등)만 {P.reducePct}% 감경합니다.
            납부고지서를 받은 날부터 {P.dueDays}일 안에 내지 않으면 가산금 {P.latePct}%가 붙고, 그 뒤 한 달마다 {permilleText(P.monthlyPermille)}씩 최대 {P.monthlyMaxMonths}개월까지 더해집니다(제24조). 승용차 신호위반 과태료 {won(SIG.penalty)}이면 기한 뒤 {won(SIG_STAGE.late)}, 그 뒤 달마다 {won(SIG_STAGE.perMonth)}씩 늘어납니다.
          </p>
        </section>

        {/* 7. 바뀌는 제도 */}
        <section>
          <h2 className="g-h2">무인 단속에 자주 걸리면 과태료가 무거워집니다</h2>
          <p className="g-p">
            {repeatRuleText(todayStr())} 지금 계산기의 과태료는 위반 한 번의 금액이고, 같은 위반을 여러 번 하면 한 번마다 따로 부과됩니다.
            가중 금액이 정해지면 이 계산기에도 반영할 예정입니다. 법이 바뀌어 금액이 달라질 수 있으니 고지서의 금액과 기한을 먼저 확인하세요.
          </p>
        </section>

        <section>
          <Faq items={FAQ_LD} />
        </section>

        <section>
          {/* 조회 경로: 교통민원24 운전면허정보조회에서 본인 벌점 현황(공동인증서 필요) — 찾기쉬운 생활법령정보
              https://www.easylaw.go.kr/CSA/template/hwp/csm/668/4-1-1-11/parsed/content.view.html (2026-12-09 확인) */}
          <Disclaimer
            variant="legal"
            sources={[
              { label: '국가법령정보센터 — 도로교통법 시행령(별표 6~10)', href: 'https://www.law.go.kr/법령/도로교통법시행령' },
              { label: '국가법령정보센터 — 도로교통법 시행규칙(별표 28·39)', href: 'https://www.law.go.kr/법령/도로교통법시행규칙' },
              { label: '경찰청 교통민원24 — 운전면허 벌점 조회', href: 'https://www.efine.go.kr' },
            ]}
          >
            법령 표의 금액과 벌점을 옮겨 계산한 참고 자료입니다. 실제 금액과 납부 기한은 받은 통고서·고지서로, 남은 벌점은 경찰청 교통민원24(efine.go.kr)에서 확인하세요. 교통사고가 난 경우의 벌점(사고 결과·조치 불이행)과 음주운전·무면허 운전, 자전거·개인형 이동장치는 다루지 않습니다.
          </Disclaimer>
        </section>

        <RelatedTools items={[
          { href: '/tools/health/blood-alcohol', desc: '음주운전 처벌 기준과 술 깨는 시간' },
          { href: '/tools/finance/car-cost', desc: '보험·세금·기름값을 더한 자동차 연간 유지비' },
          { href: '/tools/finance/car-tax', desc: '자동차세·취득세 등 차에 붙는 세금' },
          { href: '/tools/unit/fuel-economy', desc: '연비와 주행 거리별 기름값' },
        ]} />
      </div>
    </ToolPage>
  )
}
