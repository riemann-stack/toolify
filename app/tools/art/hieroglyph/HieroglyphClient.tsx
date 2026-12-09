'use client'
/* 이집트 상형문자 이름 변환기 — 입력 · 결과(카르투슈) · 복사 · 공유 · 기호 풀이.
   규칙·기호 표·배치·공유 값은 hieroglyphData(해설 표·결과 미리보기·테스트와 같은 원천).
   ─ 웹 글꼴: Noto Sans Egyptian Hieroglyphs(+ 옮겨 적기 글자 ꜣ·ḥ 등을 그리는 Noto Sans)를 이 도구가 쓰는 글자만 담은 부분 글꼴
     (Google Fonts css2 text=, 몇 KB)로 이 페이지에서만 받는다 — app/tools/dev/layout.tsx와 같은 비차단 로더
     (렌더 중 preconnect·preload 힌트 + effect가 넣는 stylesheet). 받기 전·못 받으면 기기 글꼴(있으면) 또는 □로 보인다.
     글꼴을 받은 뒤 공유 이미지를 다시 그린다(ShareResult key — lib/shareCard가 그 글꼴로 그린다).
   ─ 입력은 저장하지 않는다(이름은 개인 정보 — localStorage 없음). 링크(?n=&d=&c=&o=)로 열면 그 값으로(useUrlParams).
   ─ 빈 칸이면 예시(홍길동)를 보인다 — 공유 줄은 내 이름을 넣었을 때만.
   ─ 주 결과(role="status")의 [data-result-value]는 숫자가 없는 상형문자 줄 — 레일 미니 결과·'결과 보기' 띠는 숫자가 든 결과만
     읽으므로 이 도구에서는 뜨지 않는다(숫자 '기호 12개'만 따로 떠 보이지 않게). 보관함 저장은 공유 카드 값(상형문자 글자)을 쓴다. */
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { preconnect, preload } from 'react-dom'
import RollingNumber from '@/components/RollingNumber'
import ResultBand from '@/components/ResultBand'
import ShareResult from '@/components/ShareResult'
import UiIcon from '@/components/UiIcon'
import { useUrlParams } from '@/components/useUrlParams'
import {
  DET_LABEL, DET_SIGN, EXAMPLES, EXAMPLE_NAME, HIERO_FAMILY, HIERO_FONT_CSS_URL, HIERO_GLYPHS, NAME_MAX, RING_STROKE, SIGNS, TIE_STROKE,
  convertName, glyphText, hieroglyphShare, hieroglyphShareInput, layoutCartouche, legendRows, nameSigns,
  type CartoucheLayout, type Det, type SignId,
} from './hieroglyphData'
import s from './hieroglyph.module.css'

/** 상형문자 웹 글꼴 — 받아서 쓸 수 있게 되면 true */
function useHieroFont(): boolean {
  preconnect('https://fonts.googleapis.com')
  preconnect('https://fonts.gstatic.com', { crossOrigin: 'anonymous' })
  preload(HIERO_FONT_CSS_URL, { as: 'style' })
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let alive = true
    const onSheet = () => {
      const fonts = document.fonts
      if (!fonts) return
      fonts.load(`400 1em "${HIERO_FAMILY}"`, HIERO_GLYPHS).then(
        faces => { if (alive && faces.length > 0) setReady(true) },
        () => { /* 글꼴을 못 받으면 기기 글꼴로 그린다 */ },
      )
    }
    let link = document.querySelector<HTMLLinkElement>(`link[rel="stylesheet"][href="${HIERO_FONT_CSS_URL}"]`)
    if (link?.sheet) onSheet()
    else {
      if (!link) {
        link = document.createElement('link')
        link.rel = 'stylesheet'
        link.href = HIERO_FONT_CSS_URL
        document.head.appendChild(link)
      }
      link.addEventListener('load', onSheet, { once: true })
    }
    return () => { alive = false; link?.removeEventListener('load', onSheet) }
  }, [])
  return ready
}

/** 고르기 한 줄(누름 버튼 묶음) */
function Seg<T extends string>({ id, label, hint, value, options, onChange }: {
  id: string; label: string; hint?: string; value: T; options: [T, ReactNode][]; onChange: (v: T) => void
}) {
  return (
    <div className={s.optRow}>
      <p className={s.optL} id={id}>{label}{hint && <span className={s.optHint}>{hint}</span>}</p>
      <div className={s.seg} role="group" aria-labelledby={id}>
        {options.map(([v, l]) => (
          <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>
        ))}
      </div>
    </div>
  )
}

/** 가로쓰기 기호 크기의 하한(px, 1em) — 이름이 길어 칸 폭에 맞추면 이보다 작아질 때는 줄이지 않고 옆으로 밀어 보게 한다 */
const MIN_EM = 20

/** 1em = 100 단위로 그린 카르투슈(SVG). 가로쓰기는 칸 폭에 맞춰 줄고(MIN_EM까지), 세로쓰기는 높이가 480px 안팎이 되게 글자 크기를 고른다 */
function Cartouche({ L, vertical, label }: { L: CartoucheLayout; vertical: boolean; label: string }) {
  const u = (n: number) => Math.round(n * 1000) / 10
  const em = vertical ? Math.max(28, Math.min(56, 480 / Math.max(L.h, 0.01))) : 60
  const box = { aspectRatio: `${u(L.w)} / ${u(L.h)}`, maxWidth: Math.round(L.w * em), minWidth: vertical ? undefined : Math.round(L.w * MIN_EM) }
  return (
    <svg
      className={vertical ? `${s.svg} ${s.svgV}` : s.svg}
      viewBox={`0 0 ${u(L.w)} ${u(L.h)}`}
      style={vertical ? { ...box, width: Math.round(L.w * em) } : box}
      role="img"
      aria-label={label}
    >
      {L.ring && (
        <rect className={s.ring} x={u(L.ring.x)} y={u(L.ring.y)} width={u(L.ring.w)} height={u(L.ring.h)} rx={u(L.ring.r)} strokeWidth={u(RING_STROKE)} />
      )}
      {L.tie && <line className={s.tie} x1={u(L.tie.x1)} y1={u(L.tie.y1)} x2={u(L.tie.x2)} y2={u(L.tie.y2)} strokeWidth={u(TIE_STROKE)} />}
      {L.signs.map((p, i) => (
        <text key={i} className={s.svgGlyph} x={u(p.x)} y={u(p.y)} fontSize={u(p.s)}>{SIGNS[p.id].ch}</text>
      ))}
    </svg>
  )
}

/** 소리 'ga·na·da' — 가운뎃점 뒤에서 줄을 바꿀 수 있게(긴 이름) */
function SoundText({ text }: { text: string }) {
  return <>{text.split('·').map((p, i) => <Fragment key={i}>{i > 0 && <>·<wbr /></>}{p}</Fragment>)}</>
}

/** 옮겨 적기 + 읽는 소리 — 'ꜣ' + '(a)'. 옮겨 적기 글자는 사이트 글꼴에 없어 Noto Sans로 */
function SignSound({ id }: { id: SignId }) {
  const g = SIGNS[id]
  if (!g.tr) return <>읽지 않음</>
  return <><span className={s.tr}>{g.tr}</span>{g.say && g.say !== g.tr ? `(${g.say})` : ''}</>
}

const DET_OPTIONS: [Det, ReactNode][] = [
  ['none', '없음'],
  ['man', <>남자 <span className={s.glyph} aria-hidden="true">{SIGNS.A1.ch}</span></>],
  ['woman', <>여자 <span className={s.glyph} aria-hidden="true">{SIGNS.B1.ch}</span></>],
]

export default function HieroglyphClient() {
  const fontReady = useHieroFont()
  const [name, setName] = useState('')
  const [det, setDet] = useState<Det>('none')
  const [cartouche, setCartouche] = useState(true)
  const [vertical, setVertical] = useState(false)
  const [optsOpen, setOptsOpen] = useState(false)
  const [msg, setMsg] = useState('')
  const timer = useRef<number | undefined>(undefined)

  // 공유 링크로 열면 그 이름·쓰는 방식으로(기본값과 다르면 세부 옵션을 펼친 채로)
  useUrlParams(p => {
    const i = hieroglyphShareInput(p)
    if (!i) return
    setName(i.name)
    setDet(i.det)
    setCartouche(i.cartouche)
    setVertical(i.vertical)
    if (i.det !== 'none' || !i.cartouche || i.vertical) setOptsOpen(true)
  })
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const example = name.trim() === ''
  const conv = useMemo(() => convertName(example ? EXAMPLE_NAME : name), [example, name])
  const empty = conv.signs.length === 0
  const ids = useMemo(() => nameSigns(conv.signs, det), [conv, det])
  const layout = useMemo(() => layoutCartouche(ids, { vertical, cartouche }), [ids, vertical, cartouche])
  const legend = useMemo(() => legendRows(conv.units), [conv])
  const text = glyphText(ids, cartouche)
  const share = useMemo(
    () => (example || empty ? null : hieroglyphShare({ name: conv.name, det, cartouche, vertical })),
    [example, empty, conv.name, det, cartouche, vertical],
  )
  // 공유 이미지 한 줄에 못 담는 긴 이름 — 끝 기호·카르투슈를 빼면 담기는지 알려 준다
  const shareFix = useMemo(() => {
    if (example || empty || share) return ''
    const n = conv.name
    if (det !== 'none' && hieroglyphShare({ name: n, det: 'none', cartouche, vertical })) return '끝 기호를 빼면 공유할 수 있어요'
    if (cartouche && hieroglyphShare({ name: n, det, cartouche: false, vertical })) return '카르투슈를 빼면 공유할 수 있어요'
    if (det !== 'none' && cartouche && hieroglyphShare({ name: n, det: 'none', cartouche: false, vertical })) return '끝 기호와 카르투슈를 빼면 공유할 수 있어요'
    return '글자 복사를 쓰거나 이름을 줄여 보세요'
  }, [example, empty, share, conv.name, det, cartouche, vertical])
  // 가로쓰기 카르투슈가 칸보다 넓은지(긴 이름 — 옆으로 민다) — 마운트 뒤에만 재므로 서버 그림과 어긋나지 않는다
  const papyrusRef = useRef<HTMLDivElement>(null)
  const [scrolls, setScrolls] = useState(false)
  useEffect(() => {
    const el = papyrusRef.current
    if (!el || typeof ResizeObserver === 'undefined') { setScrolls(false); return }
    const check = () => setScrolls(el.scrollWidth > el.clientWidth + 1)
    check()
    const ro = new ResizeObserver(check)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => ro.disconnect()
  }, [layout, empty])
  const svgLabel = `상형문자 ${ids.length}개로 쓴 ‘${conv.name}’${cartouche ? '(카르투슈 안)' : ''}: ${ids.map(id => SIGNS[id].ko).join(', ')}`

  const flash = (m: string) => {
    setMsg(m)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(''), 1500)
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      flash('복사했어요')
    } catch {
      flash('복사하지 못했어요 — 위 상형문자 줄을 길게 눌러 복사하세요')
    }
  }

  return (
    <div className={s.wrap}>
      <div className={`ui-card ${s.card}`}>
        <label className="ui-label" htmlFor="hg-name">
          이름 <span className="ui-hint">한글·영문 {NAME_MAX}자까지</span>
        </label>
        <div className="ui-input ui-text">
          <input
            id="hg-name"
            type="text"
            value={name}
            maxLength={NAME_MAX}
            placeholder={`예: ${EXAMPLE_NAME}, Cleopatra`}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="done"
            onChange={e => setName(e.target.value)}
          />
          {name && (
            <button type="button" className={s.clear} aria-label="이름 지우기" onClick={() => setName('')}>
              <UiIcon name="x" size={18} />
            </button>
          )}
        </div>
        <div className={`ui-chips ${s.examples}`} role="group" aria-label="예시 이름">
          {EXAMPLES.map(e => (
            <button key={e} type="button" className="ui-chip" aria-pressed={name === e} onClick={() => setName(e)}>{e}</button>
          ))}
        </div>

        <details className={`ui-opts ${s.opts}`} open={optsOpen} onToggle={e => setOptsOpen(e.currentTarget.open)}>
          <summary>
            <span className="ui-optsL">쓰는 방식</span>
            <span className="ui-optsV">
              <b>{vertical ? '세로' : '가로'}</b> · 카르투슈 <b>{cartouche ? '있음' : '없음'}</b> · 끝 기호 <b>{DET_LABEL[det]}</b>
            </span>
            <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
          </summary>
          <div className="ui-optsBody">
            <Seg id="hg-dir" label="쓰는 방향" value={vertical ? 'v' : 'h'}
              options={[['h', '가로쓰기'], ['v', '세로쓰기']]} onChange={v => setVertical(v === 'v')} />
            <Seg id="hg-cart" label="카르투슈(이름을 두르는 테)" value={cartouche ? 'y' : 'n'}
              options={[['y', '두르기'], ['n', '빼기']]} onChange={v => setCartouche(v === 'y')} />
            <Seg id="hg-det" label="끝 기호(한정사)" hint="읽지 않고 뜻만 알리는 그림 — 이름 맨 끝에" value={det}
              options={DET_OPTIONS} onChange={setDet} />
          </div>
        </details>
      </div>

      <ResultBand>
        <div className={`ui-receipt ${s.receipt}`} role="status">
          <p className={s.rcHead}>
            {example && <span className={s.badge}>예시</span>}
            {empty
              ? <span className={s.rcLabel}>상형문자로 옮길 글자가 없어요</span>
              : <span className={s.rcLabel}>이집트 상형문자로 쓴 <b>‘{conv.name}’</b></span>}
          </p>
          {empty ? (
            <p className={s.emptyMsg}>한글이나 영문으로 이름을 넣어 주세요. 숫자·기호·한자는 소리를 정할 수 없어 옮기지 않아요.</p>
          ) : (
            <>
              <div className={s.papyrus} ref={papyrusRef}>
                <Cartouche L={layout} vertical={vertical} label={svgLabel} />
              </div>
              {scrolls && <p className={s.scrollHint}>이름이 길어 옆으로 밀면 끝까지 보여요 — 세로쓰기로 바꾸면 한눈에 보여요.</p>}
              <p className={s.meta}>
                <span className={`${s.metaItem} ${s.metaSound}`}>소리 <b className={s.sound}><SoundText text={conv.sound} /></b></span>
                <span className={s.metaItem}>기호 <b className={s.num}><RollingNumber value={String(ids.length)} /></b>개</span>
              </p>
              <p className={s.plain} data-result-value="" aria-hidden="true">{text}</p>
            </>
          )}
        </div>
      </ResultBand>

      {!empty && (
        <div className={s.copyBox}>
          <div className={s.copyRow}>
            <button type="button" className={s.copyBtn} onClick={copy}>
              <UiIcon name="copy" size={18} />상형문자 글자 복사
            </button>
            <span className={s.copyMsg} aria-live="polite">{msg}</span>
          </div>
          <p className={s.copyNote}>
            복사한 글자는 받는 사람 기기에 상형문자 글꼴이 없으면 □로 보여요. 확실하게 보내려면 <b>결과 이미지 공유</b>를 쓰세요.
            {cartouche && (
              <> 글자로 복사하면 카르투슈는 시작 <span className={s.glyph}>{SIGNS.V11A.ch}</span>·끝 <span className={s.glyph}>{SIGNS.V11B.ch}</span> 기호로 감싸 한 줄로 들어가요.</>
            )}
          </p>
        </div>
      )}

      {share && <ShareResult key={fontReady ? 'font' : 'system'} {...share} path="/tools/art/hieroglyph" fileName="youtil-hieroglyph" />}
      {!example && !empty && !share && (
        <p className={s.note}>이름이 길어 공유 이미지 한 줄에 다 담기지 않아요 — {shareFix}.</p>
      )}

      {!empty && (
        <section className={`ui-card ${s.legend}`} aria-labelledby="hg-legend-h">
          <h2 className={s.legendH} id="hg-legend-h">기호 풀이</h2>
          <p className={s.legendLead}>소리 하나에 기호 하나 — 모음은 이집트 글자의 약한 자음 기호로, 받침은 대표음 7개로 적었어요.</p>
          <ul className={s.lgList}>
            {legend.map(r => (
              <li key={r.id} className={s.lgRow}>
                <span className={s.lgFrom}>{r.from.map((f, i) => <Fragment key={f}>{i > 0 && '\u00a0· '}<span>{f}</span></Fragment>)}</span>
                <span className={s.lgArrow} aria-hidden="true">→</span>
                <span className={`${s.glyph} ${s.lgGlyph}`} aria-hidden="true">{SIGNS[r.id].ch}</span>
                <span className={s.lgBody}>
                  <span className={s.lgName}>{SIGNS[r.id].ko}</span>
                  <span className={s.lgMeta}><SignSound id={r.id} /> · 가디너 {r.id}</span>
                </span>
              </li>
            ))}
            {det !== 'none' && (
              <li className={s.lgRow}>
                <span className={s.lgFrom}><span>끝 기호</span></span>
                <span className={s.lgArrow} aria-hidden="true">→</span>
                <span className={`${s.glyph} ${s.lgGlyph}`} aria-hidden="true">{SIGNS[DET_SIGN[det]].ch}</span>
                <span className={s.lgBody}>
                  <span className={s.lgName}>{SIGNS[DET_SIGN[det]].ko}</span>
                  <span className={s.lgMeta}>읽지 않음(한정사) · 가디너 {DET_SIGN[det]}</span>
                </span>
              </li>
            )}
          </ul>
          {conv.skipped.length > 0 && (
            <p className={s.skipped}>
              건너뛴 글자 <b>{conv.skipped.join(' ')}</b> — 숫자·기호·한자처럼 소리를 정할 수 없는 글자는 옮기지 않았어요.
            </p>
          )}
        </section>
      )}
    </div>
  )
}
