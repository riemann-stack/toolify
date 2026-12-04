/* components/Figure.tsx (server) — 해설의 그림(2026-12): '그림 N.' 캡션 + 그림 + 자료 줄. 표(DataFigure)와 같은 틀.
   ─ BarFigure: 한 계열 가로 막대(연도 막대 등) — 막대 끝 옆 칸에 값 한 개, 범례 없음(제목이 무엇인지 말한다)
   ─ StackFigure: 하나를 여러 몫으로 나눈 띠(28px, 몫 사이 2px) + 범례(몫 이름·금액). 몫이 좁아 띠 안에 비율을 못 쓰면 범례에 쓴다
   ─ CurveFigure: 평균·표준편차로 그린 정규분포 곡선(두 계열까지) + 기준선 하나 — 모델임을 캡션·자료 줄에 밝힌다
   규칙(dataviz): 막대 두께 14px·끝만 4px 둥글게·바닥선은 가는 선, 글자는 글자 토큰(계열 색을 입히지 않음),
   두 계열 이상이면 범례. 색은 --data-1(코발트)·--data-5(호박)·--data-6(자홍) — 코발트와의 색약 구분을 검증한 조합.
   값은 페이지가 도구 계산 함수로 만들어 넘긴다(손으로 친 숫자 금지). 화면에는 숫자가 모두 글자로 있어 호버 없이 읽힌다. */
import type { CSSProperties, ReactNode } from 'react'
import styles from './Figure.module.css'

const v = (o: Record<string, string | number>) => o as CSSProperties

interface FrameProps { n: number; title: string; unit?: string; source?: ReactNode; label: string; children: ReactNode }
function Frame({ n, title, unit, source, label, children }: FrameProps) {
  return (
    <figure className={styles.fg}>
      <figcaption className={styles.fgCap}>
        <span className={styles.fgCapT}><b>그림 {n}.</b>{title}</span>
        {unit && <span className={styles.fgCapU}>{unit}</span>}
      </figcaption>
      <div className={styles.fgBody} role="group" aria-label={`그림 ${n}. ${label}`}>{children}</div>
      {source && <p className={styles.fgSrc}>{source}</p>}
    </figure>
  )
}

/** 글자 폭 어림(em) — 숫자·기호 0.62, 그 밖(한글 등) 1 */
const emOf = (s: string) => [...s].reduce((w, ch) => w + (/[0-9.,:%~+\-−×·() a-zA-Z]/.test(ch) ? 0.62 : 1), 0)

/* ── 가로 막대 ─────────────────────────────── */
export interface BarDatum {
  label: string
  value: number
  /** 막대 옆에 쓰는 값 — '459,808원' */
  text: string
}
export function BarFigure({ n, title, unit, source, data }: Omit<FrameProps, 'label' | 'children'> & { data: BarDatum[] }) {
  const max = Math.max(...data.map(d => d.value), 0)
  const lw = Math.max(...data.map(d => emOf(d.label))) + 0.2
  const vw = Math.max(...data.map(d => emOf(d.text))) + 0.2
  return (
    <Frame n={n} title={title} unit={unit} source={source} label={title}>
      <ul className={styles.bars} style={v({ '--lw': `${lw.toFixed(1)}em`, '--vw': `${vw.toFixed(1)}em` })}>
        {data.map(d => (
          <li key={d.label} className={styles.bar}>
            <span className={styles.barL}>{d.label}</span>
            <span className={styles.barT} aria-hidden="true">
              <span className={styles.barF} style={v({ '--w': `${max > 0 ? ((d.value / max) * 100).toFixed(2) : 0}%` })} />
            </span>
            <span className={styles.barV}>{d.text}</span>
          </li>
        ))}
      </ul>
    </Frame>
  )
}

/* ── 몫 나누기 띠 ─────────────────────────────── */
export interface StackPart {
  label: string
  value: number
  /** 범례에 쓰는 금액 — '3,506,176원' */
  text: string
  /** 범례 둘째 줄(세부 항목) */
  detail?: string
}
const STACK_COLORS = ['var(--data-1)', 'var(--data-5)', 'var(--data-6)']
/** 띠 안에 비율을 쓰는 최소 몫(%) — 좁은 휴대폰(본문 폭 약 260px)에서 '84.1%'가 들어가는 폭 */
const STACK_INLINE_MIN = 20
export function StackFigure({ n, title, unit, source, parts }: Omit<FrameProps, 'label' | 'children'> & { parts: StackPart[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0)
  const pct = (x: number) => (total > 0 ? (x / total) * 100 : 0)
  const pctText = (x: number) => `${pct(x).toFixed(1)}%`
  const label = `${title} — ${parts.map(p => `${p.label} ${p.text}(${pctText(p.value)})`).join(', ')}`
  return (
    <Frame n={n} title={title} unit={unit} source={source} label={label}>
      <div className={styles.stk} aria-hidden="true">
        {parts.map((p, i) => (
          <span key={p.label} className={styles.stkP} style={v({ '--c': STACK_COLORS[i % STACK_COLORS.length], flexGrow: Math.max(pct(p.value), 0.0001) })}>
            {pct(p.value) >= STACK_INLINE_MIN ? pctText(p.value) : null}
          </span>
        ))}
      </div>
      <ul className={styles.lg}>
        {parts.map((p, i) => (
          <li key={p.label} className={styles.lgI} style={v({ '--c': STACK_COLORS[i % STACK_COLORS.length] })}>
            <span><span className={styles.lgN}>{p.label}</span> <span className={styles.lgV}>{p.text}</span>{pct(p.value) < STACK_INLINE_MIN && <span className={styles.lgP}> · {pctText(p.value)}</span>}</span>
            {p.detail && <span className={styles.lgD}>{p.detail}</span>}
          </li>
        ))}
      </ul>
    </Frame>
  )
}

/* ── 정규분포 곡선 ─────────────────────────────── */
export interface CurveSeries { label: string; mean: number; sd: number }
export interface CurveMark {
  x: number
  /** 기준선 옆 글자 두 줄 — ['180cm', '상위 17.6%'] */
  lines: [string, string]
  /** 기준선 오른쪽(꼬리)을 칠할 계열 번호 */
  shade?: number
}
const CURVE_COLORS = ['var(--data-1)', 'var(--data-5)']
const VB_W = 600
const VB_H = 150
export function CurveFigure({ n, title, unit, source, series, domain, ticks, tickUnit, mark, summary }: Omit<FrameProps, 'label' | 'children'> & {
  series: CurveSeries[]
  domain: [number, number]
  ticks: number[]
  tickUnit: string
  mark?: CurveMark
  /** 그림을 말로 — 화면 읽기 프로그램용 */
  summary: string
}) {
  const [x0, x1] = domain
  const pdf = (x: number, s: CurveSeries) => Math.exp(-0.5 * ((x - s.mean) / s.sd) ** 2) / s.sd
  const peak = Math.max(...series.map(s => pdf(s.mean, s)))
  const X = (x: number) => ((x - x0) / (x1 - x0)) * VB_W
  const Y = (y: number) => VB_H - (y / peak) * (VB_H - 8)
  const STEPS = 120
  const path = (s: CurveSeries, from = x0, to = x1) => {
    const pts: string[] = []
    for (let i = 0; i <= STEPS; i++) {
      const x = from + ((to - from) * i) / STEPS
      pts.push(`${X(x).toFixed(1)},${Y(pdf(x, s)).toFixed(1)}`)
    }
    return pts
  }
  const pctX = (x: number) => `${(((x - x0) / (x1 - x0)) * 100).toFixed(2)}%`
  const shadeS = mark?.shade !== undefined ? series[mark.shade] : undefined
  return (
    <Frame n={n} title={title} unit={unit} source={source} label={summary}>
      {series.length > 1 && (
        <ul className={styles.cvLg}>
          {series.map((s, i) => <li key={s.label} style={v({ '--c': CURVE_COLORS[i % CURVE_COLORS.length] })}>{s.label}</li>)}
        </ul>
      )}
      <div className={styles.cvPlot} aria-hidden="true">
        <svg viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="none" focusable="false">
          {mark && shadeS && (
            <path
              d={`M${X(mark.x).toFixed(1)},${VB_H} L${path(shadeS, mark.x, x1).join(' L')} L${VB_W},${VB_H} Z`}
              style={{ fill: CURVE_COLORS[mark.shade ?? 0], fillOpacity: 0.14 }}
            />
          )}
          {series.map((s, i) => (
            <polyline key={s.label} points={path(s).join(' ')} vectorEffect="non-scaling-stroke"
              style={{ fill: 'none', stroke: CURVE_COLORS[i % CURVE_COLORS.length], strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' }} />
          ))}
        </svg>
        {mark && (
          <>
            <span className={styles.cvMark} style={v({ '--x': pctX(mark.x) })} />
            <span className={styles.cvMarkL} style={v({ '--x': pctX(mark.x) })}><b>{mark.lines[0]}</b>{mark.lines[1]}</span>
          </>
        )}
      </div>
      <div className={styles.cvAxis} aria-hidden="true">
        {ticks.map(t => <span key={t} className={styles.cvTick} style={v({ left: pctX(t) })}>{t}</span>)}
        <span className={styles.cvUnit}>{tickUnit}</span>
      </div>
    </Frame>
  )
}
