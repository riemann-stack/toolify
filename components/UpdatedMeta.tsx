/* components/UpdatedMeta.tsx — 도구 머리의 기준·출처 칩 (2026-12 리디자인 1단계: 첫 화면을 입력칸에 내준다)
   ─ props 호환: date · basis · sources (192페이지 호출 그대로). byline·check는 <ToolPage>가 cloneElement로 넣는다.
   ─ 접힌 줄 = '2026년 9월 기준 · 출처 5 · 검산 9건 ⌄' 한 줄. 누르면 적용 기준 전문·출처 링크·작성자가 펼쳐진다(<details>).
     전문은 접혀 있어도 DOM(SSR HTML)에 그대로 있다 — 검색·스크린리더 모두 읽는다. 데스크톱 레일(≥1200)의 BasisCard에도 같은 값.
   ─ date는 사람이 적은 점검 시점('2026년 7월') — lib/toolMeta의 reviewed도 이 값에서 생성된다(scripts/build-tool-meta.mjs가 props를 읽음). */
import type { ReactNode } from 'react'
import styles from './UpdatedMeta.module.css'
import UiIcon from './UiIcon'

export interface MetaSource {
  label: string
  href: string
}

interface Props {
  /** 최종 검토 시점. 예: "2026년 5월" */
  date: string
  /** 기준 근거. 예: "2026년 종합소득세율 기준" */
  basis?: string
  /** 공식 출처 링크 */
  sources?: MetaSource[]
  /** (ToolPage 전용) 펼친 칸 끝에 붙는 작성자·검산 표기 */
  byline?: ReactNode
  /** (ToolPage 전용) 접힌 줄에 보일 검산 표기 — '검산 9건'. 골든 테스트가 통과한 도구만 */
  check?: string
}

export default function UpdatedMeta({ date, basis, sources, byline, check }: Props) {
  const n = sources?.length ?? 0
  return (
    <details className={styles.um}>
      <summary className={styles.umSum}>
        <span className={styles.umDate}><UiIcon name="clock" size={16} />{date} 기준</span>
        {n > 0 && <span className={styles.umItem}>출처 {n}</span>}
        {check && <span className={styles.umCheck}><UiIcon name="shield" size={16} />{check}</span>}
        <span className={styles.umMore}><span className="srOnly">기준과 출처 자세히</span><UiIcon name="chev-d" size={16} /></span>
      </summary>
      <div className={styles.umBody}>
        {basis && <p className={styles.umBasis}>{basis}</p>}
        {n > 0 && (
          <p className={styles.umSrc}>
            <b>출처</b>{' '}
            {sources!.map((s, i) => (
              <span key={s.href}>
                <a href={s.href} target="_blank" rel="noopener noreferrer">{s.label}<span className="srOnly">(새 창)</span></a>
                {i < n - 1 && ' · '}
              </span>
            ))}
          </p>
        )}
        {byline && <p className={styles.umBy}>{byline}</p>}
      </div>
    </details>
  )
}
