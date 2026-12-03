/* eslint-disable react-hooks/set-state-in-effect */
'use client'

import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import AddToHomeGuide from '@/components/AddToHomeGuide'
import { useUrlParams } from '@/components/useUrlParams'
import { useEffect, useMemo, useState } from 'react'
import s from './dday.module.css'
import {
  calcDday, calcProgress, calcWeekdays, calcBusinessDays, calcWeekendCount,
  holidaysBetween, calcYMDDiff, addDays, calcPace, effectiveTargetStr,
  loadDdays, saveDdays, newId, fmtDate, fmtDateKo, parseYmd, isYmd, ADD_DAYS_MAX,
  exportDdays, importDdays,
  type DdayItem, type AddDaysMode,
} from './ddayUtils'
import {
  DDAY_CATEGORIES, RECURRENCE_OPTIONS, isHoliday,
  isHolidayDataCovered, HOLIDAY_YEAR_MIN, HOLIDAY_YEAR_MAX,
  type RecurrenceId,
} from './koreanHolidays'
import ResultBand from '@/components/ResultBand'

type Tab = 'list' | 'quick' | 'pace' | 'diff' | 'biz'

/** 목록 밖(주소로 연 D-day 카드)에서 저장소를 고쳤을 때 목록 탭이 다시 읽게 하는 이벤트 */
const DDAY_RELOAD = 'youtil:dday-reload'

/** 홈 화면·공유용 주소 — 이름과 날짜만 담는다(?t=이름&d=YYYY-MM-DD) */
function focusUrl(title: string, date: string): string {
  return `/tools/date/dday?t=${encodeURIComponent(title)}&d=${date}`
}

/** from~to 연도 중 공휴일 데이터가 없는 해가 있으면 고지 — 그 구간은 영업일이 평일과 같아진다 */
function HolidayCoverageNote({ from, to }: { from: number; to: number }) {
  const lo = Math.min(from, to)
  const hi = Math.max(from, to)
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi - lo > 500) return null
  const uncovered: number[] = []
  for (let y = lo; y <= hi; y++) if (!isHolidayDataCovered(y)) uncovered.push(y)
  if (uncovered.length === 0) return null
  const listed = uncovered.length <= 4
    ? uncovered.join('·')
    : `${uncovered[0]}~${uncovered[uncovered.length - 1]}`
  return (
    <p className={s.coverageNote}>
      공휴일 데이터는 {HOLIDAY_YEAR_MIN}~{HOLIDAY_YEAR_MAX}년만 보유합니다.
      {' '}{listed}년은 공휴일이 반영되지 않아 <strong>영업일이 평일과 같게</strong> 계산됩니다.
    </p>
  )
}

/* ═════════════════════════════════════════ Main ═════════════════════════════════════════ */
export default function DdayClient() {
  const [tab, setTab] = useState<Tab>('list')
  const [now, setNow] = useState(() => new Date())
  // 주소로 연 D-day(?t=이름&d=YYYY-MM-DD) — 홈 화면 아이콘·보관함·공유 링크가 이 모양으로 연다. 마운트 뒤 1회, 허용 값만
  const [focus, setFocus] = useState<{ title: string; date: string } | null>(null)
  useUrlParams((p) => {
    const d = p.get('d') ?? ''
    const t = (p.get('t') ?? '').trim().slice(0, 40)
    if (isYmd(d) && t) setFocus({ title: t, date: d })
  })

  // 1초마다 갱신 — 라이브 카운트다운
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className={s.wrap}>
      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/date/age', label: '나이 계산기' },
          { href: '/tools/date/holiday-bridge', label: '징검다리 연휴' },
          { href: '/tools/date/jet-lag', label: '시차 계산기' }
        ]}
      >
        D-day 데이터는 이 브라우저의 localStorage에 저장됩니다.
      </Disclaimer>

      {focus && <FocusCard title={focus.title} date={focus.date} now={now} />}

      <div className={s.tabs} role="tablist" aria-label="D-day 계산기 보기 전환">
        {([
          ['list',  '내 D-day'],
          ['quick', '바로 계산'],
          ['pace',  '하루 목표 계산'],
          ['diff',  '두 날짜 차이'],
          ['biz',   '영업일·N일 후'],
        ] as [Tab, string][]).map(([key, label]) => {
          const cls =
            tab !== key ? '' :
            key === 'quick' ? s.tabActiveQuick :
            key === 'pace'  ? s.tabActivePace :
            key === 'diff'  ? s.tabActiveDiff :
            key === 'biz'   ? s.tabActiveBiz : s.tabActive
          return (
            <button key={key} type="button" role="tab" aria-selected={tab === key}
              className={`${s.tabBtn} ${cls}`} onClick={() => setTab(key)}>
              {label}
            </button>
          )
        })}
      </div>

      {tab === 'list'  && <ListTab now={now} />}
      {tab === 'quick' && <QuickTab now={now} />}
      {tab === 'pace'  && <PaceTab now={now} />}
      {tab === 'diff'  && <DiffTab />}
      {tab === 'biz'   && <BizTab now={now} />}
    </div>
  )
}

/* ═════════════════════════════════════════ 탭 1 — 내 D-day 목록 ═════════════════════════════════════════ */
function ListTab({ now }: { now: Date }) {
  const [items, setItems] = useState<DdayItem[]>([])
  const [loaded, setLoaded] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  // 초기 로드 (한 번만) + 주소로 연 D-day 카드가 목록에 넣었을 때 다시 읽기
  useEffect(() => {
    const stored = loadDdays()
    setItems(stored)
    setLoaded(true)
    const reload = () => setItems(loadDdays())
    window.addEventListener(DDAY_RELOAD, reload)
    return () => window.removeEventListener(DDAY_RELOAD, reload)
  }, [])

  // 변경 시 저장
  useEffect(() => {
    if (loaded) saveDdays(items)
  }, [items, loaded])

  /* CRUD */
  const upsertItem = (item: DdayItem) => {
    setItems(prev => {
      const exists = prev.some(p => p.id === item.id)
      return exists ? prev.map(p => p.id === item.id ? item : p) : [...prev, item]
    })
    setShowForm(false)
    setEditingId(null)
  }
  const deleteItem = (id: string) => {
    if (!confirm('이 D-day를 삭제하시겠습니까?')) return
    setItems(prev => prev.filter(p => p.id !== id))
  }
  const togglePin = (id: string) => {
    setItems(prev => prev.map(p => p.id === id ? { ...p, isPinned: !p.isPinned } : p))
  }
  const toggleComplete = (id: string) => {
    setItems(prev => prev.map(p => p.id === id ? { ...p, isCompleted: !p.isCompleted } : p))
  }

  /* 백업 다운로드 — 현재 D-day를 JSON 파일로 저장 */
  const handleExport = () => {
    const blob = new Blob([exportDdays(items)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `youtil-ddays-${fmtDate(new Date())}.json`
    a.click()
    URL.revokeObjectURL(url)
  }
  /* 복원 — JSON 파일을 읽어 기존 목록에 병합 (id 중복은 파일 값으로 대체) */
  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // 같은 파일 재선택 허용
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const parsed = importDdays(String(reader.result))
      if (!parsed || parsed.length === 0) { alert('유효한 백업 파일이 아니거나 D-day가 없습니다.'); return }
      setItems(prev => {
        const map = new Map(prev.map(p => [p.id, p]))
        parsed.forEach(it => map.set(it.id, it))
        return Array.from(map.values())
      })
      alert(`${parsed.length}개의 D-day를 불러왔습니다.`)
    }
    reader.readAsText(file)
  }

  /* 정렬 — 핀 우선 + 가까운 순 (고정). 반복 D-day는 카드와 같은 '다음 발생일' 기준 */
  const sorted = useMemo(() => {
    const xs = items.slice()
    xs.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
      if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1
      const ad = calcDday(effectiveTargetStr(a, now), now)
      const bd = calcDday(effectiveTargetStr(b, now), now)
      if (ad.isPast !== bd.isPast) return ad.isPast ? 1 : -1
      return ad.days - bd.days
    })
    return xs
  }, [items, now])

  return (
    <>
      {!showForm && !editingId && (
        <button type="button" className={s.bigCta} onClick={() => setShowForm(true)}>
          + 새 D-day 추가
        </button>
      )}

      {(showForm || editingId) && (
        <DdayEditForm
          editing={editingId ? items.find(it => it.id === editingId) ?? null : null}
          onSave={upsertItem}
          onCancel={() => { setShowForm(false); setEditingId(null) }}
        />
      )}

      {items.length === 0 && loaded && (
        <div className={s.empty}>
          <div className={s.emptyTitle}>아직 저장된 D-day가 없어요</div>
          <p>[+ 새 D-day 추가] 로 첫 일정을 등록해 보세요.</p>
        </div>
      )}

      {sorted.length > 0 && (
        <div className={s.ddayGrid}>
          {sorted.map(it => (
            <DdayCard key={it.id} item={it} now={now}
              onPin={() => togglePin(it.id)}
              onEdit={() => setEditingId(it.id)}
              onDelete={() => deleteItem(it.id)}
              onComplete={() => toggleComplete(it.id)}
            />
          ))}
        </div>
      )}

      {/* 홈 고정·홈 화면에 추가(2026-12) — 고정한 D-day는 youtil 홈 맨 위와 보관함에도 보인다 */}
      {sorted.length > 0 && (
        <>
          <p className={s.homeHint}>고정한 D-day는 youtil 홈 맨 위와 <a href="/my">보관함</a>에도 남은 날이 보여요.</p>
          <AddToHomeGuide
            title="D-day를 홈 화면에 추가하기"
            lead={`맨 위 D-day(${sorted[0].title})를 주소에 담은 뒤 홈 화면에 추가하면, 아이콘을 눌렀을 때 그 D-day가 바로 열려요.`}
            prepare={() => {
              const top = sorted[0]
              try { window.history.replaceState(window.history.state, '', focusUrl(top.title, effectiveTargetStr(top, new Date()))); return true } catch { return false }
            }}
            prepareLabel={`'${sorted[0].title}'를 주소에 담기`}
          />
        </>
      )}

      {/* 백업/복원 — 다른 기기·브라우저로 이전 (localStorage는 기기별 격리) */}
      {loaded && (
        <div className={s.backupRow}>
          {items.length > 0 && (
            <button type="button" className={s.backupBtn} onClick={handleExport}>
              백업 다운로드
            </button>
          )}
          <label className={s.backupBtn}>
            백업 복원
            <input type="file" accept="application/json,.json" onChange={handleImport}
              style={{ display: 'none' }} aria-label="백업 JSON 파일 선택" />
          </label>
        </div>
      )}
    </>
  )
}

/* ─── 주소로 연 D-day — 큰 카운트다운 + 목록에 넣고 홈에 고정 ─── */
function FocusCard({ title, date, now }: { title: string; date: string; now: Date }) {
  const c = calcDday(date, now)
  const [added, setAdded] = useState(false)
  const add = () => {
    const items = loadDdays()
    const same = items.find((it) => it.title === title && it.targetDate === date)
    const next: DdayItem[] = same
      ? items.map((it) => (it === same ? { ...it, isPinned: true } : it))
      : [...items, { id: newId(), title, emoji: '', category: 'other', targetDate: date, recurrence: 'none', isPinned: true, isCompleted: false, createdAt: new Date().toISOString() }]
    saveDdays(next)
    window.dispatchEvent(new Event(DDAY_RELOAD))
    setAdded(true)
  }
  return (
    <ResultBand>
      <div className={`${s.focusCard} ui-receipt`} role="status">
        <p className={s.focusTitle}>{title}{c.isPast ? '부터' : '까지'}</p>
        <p className={s.focusNum}><RollingNumber value={c.label === 'D-day' ? 'D-DAY' : c.label} /></p>
        <p className={s.focusDate}>{fmtDateKo(parseYmd(date))}</p>
        <button type="button" className={s.focusBtn} onClick={add} disabled={added}>
          {added ? '✓ 내 D-day 목록에 넣고 홈에 고정했어요' : '내 D-day 목록에 넣고 홈에 고정'}
        </button>
      </div>
    </ResultBand>
  )
}

/* ─── D-day 카드 ─── */
function DdayCard({ item, now, onPin, onEdit, onDelete, onComplete }: {
  item: DdayItem; now: Date
  onPin: () => void; onEdit: () => void; onDelete: () => void; onComplete: () => void
}) {
  // 반복 D-day는 다음 발생일 기준
  const effectiveTarget = effectiveTargetStr(item, now)
  const dday = calcDday(effectiveTarget, now)
  const cat = DDAY_CATEGORIES.find(c => c.id === item.category) ?? DDAY_CATEGORIES[10]
  const progress = item.startDate ? calcProgress(item.startDate, effectiveTarget, now) : null
  const pace = item.goal ? calcPace(effectiveTarget, item.startDate ?? item.createdAt, item.goal.totalAmount, item.goal.completedAmount, now) : null

  const cardClass = [
    s.ddayCard,
    item.isPinned ? s.ddayPinned : '',
    dday.urgency === 'urgent' || dday.urgency === 'today' ? s.ddayUrgent :
    dday.urgency === 'soon' ? s.ddaySoon : '',
    dday.isPast || item.isCompleted ? s.ddayPast : '',
  ].filter(Boolean).join(' ')

  const heroClass = [
    s.ddayHero,
    dday.urgency === 'urgent' || dday.urgency === 'today' ? s.ddayHeroUrgent :
    dday.urgency === 'soon' ? s.ddayHeroSoon :
    dday.isPast ? s.ddayHeroPast : '',
  ].filter(Boolean).join(' ')

  const badgeClass =
    dday.urgency === 'urgent' || dday.urgency === 'today' ? s.badgeUrgent :
    dday.urgency === 'soon' ? s.badgeSoon :
    dday.isPast ? s.badgePast : s.badgeOk

  const badgeText =
    dday.urgency === 'today' ? '오늘' :
    dday.urgency === 'urgent' ? '임박' :
    dday.urgency === 'soon' ? '준비 단계' :
    dday.isPast ? '지남' : '여유'

  return (
    <div className={cardClass} style={{ borderLeftColor: cat.color }}>
      <div className={s.ddayHeader}>
        <span className={s.ddayCategory}>
          {/* 사용자가 직접 고른 이모지만 보인다(예전 기본값 📌은 숨김) — 사이트가 붙이던 분야 이모지는 걷어냈다(2026-12) */}
          {item.emoji && item.emoji !== '📌' && <span style={{ fontSize: 15 }} aria-hidden="true">{item.emoji}</span>}
          {cat.name}
          {item.recurrence !== 'none' && <span style={{ fontSize: 13, marginLeft: 4, color: 'var(--muted-strong)' }}>· 반복</span>}
        </span>
        <div className={s.ddayActions}>
          <button type="button" className={s.ddayPinBtn} onClick={onPin} title="홈 고정" aria-label={item.isPinned ? '홈 고정 해제' : '홈에 고정'} aria-pressed={item.isPinned}>{item.isPinned ? '고정됨' : '고정'}</button>
          <button type="button" className={s.ddayMenuBtn} onClick={onEdit} title="편집" aria-label="편집">편집</button>
          <button type="button" className={s.ddayMenuBtn} onClick={onComplete} title="완료" aria-label={item.isCompleted ? '완료 취소' : '완료 표시'}>{item.isCompleted ? '↩' : '✓'}</button>
          <button type="button" className={s.ddayMenuBtn} onClick={onDelete} title="삭제" aria-label="삭제">✕</button>
        </div>
      </div>

      <div className={s.ddayTitle}>{item.title}</div>
      <div className={heroClass}>{dday.label}</div>
      <div className={s.ddayDate}>{fmtDateKo(effectiveTarget)}</div>
      <div style={{ textAlign: 'center', marginBottom: 6 }}>
        <span className={`${s.ddayBadge} ${badgeClass}`}>{badgeText}</span>
      </div>

      {progress && (
        <>
          <div className={s.ddayProgress}>
            <div className={s.ddayProgressBar} style={{ width: `${progress.percent}%`, background: `linear-gradient(90deg, var(--accent), ${cat.color})` }} />
          </div>
          <div className={s.ddayMeta}>
            <span>진행률 <span className={s.ddayProgressLabel}>{progress.percent.toFixed(0)}%</span></span>
            <span>{progress.elapsedDays} / {progress.totalDays}일</span>
          </div>
        </>
      )}

      {pace && pace.remainingDays > 0 && (
        <div className={s.ddayPace}>
          <span>일일 목표</span>
          <strong>{pace.dailyTarget} {item.goal?.unit ?? ''}{pace.isOnTrack === null ? '' : pace.isOnTrack ? ' ✓' : ' · 뒤처짐'}</strong>
        </div>
      )}

      {!progress && !pace && (
        <div className={s.ddayMeta}>
          <span>{dday.weeks}주 {dday.weekDays}일</span>
          <span>{dday.hours.toLocaleString()}시간</span>
        </div>
      )}
    </div>
  )
}

/* ─── D-day 편집 폼 ─── */
function DdayEditForm({ editing, onSave, onCancel }: {
  editing: DdayItem | null
  onSave: (item: DdayItem) => void
  onCancel: () => void
}) {
  const isNew = !editing
  const [title, setTitle] = useState(editing?.title ?? '')
  const [emoji, setEmoji] = useState(editing?.emoji ?? '')
  const [targetDate, setTargetDate] = useState(editing?.targetDate ?? '')
  const [recurrence, setRecurrence] = useState<RecurrenceId>(editing?.recurrence ?? 'none')
  const [category, setCategory] = useState(editing?.category ?? 'other')
  const [startDate, setStartDate] = useState(editing?.startDate ?? '')
  const [goalTotal, setGoalTotal] = useState(editing?.goal ? String(editing.goal.totalAmount) : '')
  const [goalDone, setGoalDone] = useState(editing?.goal ? String(editing.goal.completedAmount) : '')
  const [goalUnit, setGoalUnit] = useState(editing?.goal?.unit ?? '')

  const handleSave = () => {
    if (!title.trim()) { alert('제목을 입력해 주세요'); return }
    if (!targetDate) { alert('목표 날짜를 선택해 주세요'); return }
    if (startDate && startDate >= targetDate) { alert('시작일은 목표 날짜보다 앞서야 합니다'); return }

    // 목표량이 있어야 카드에 페이스(일일 목표)가 표시된다 — 없으면 goal 자체를 저장하지 않음
    const totalN = Math.max(0, Number(goalTotal) || 0)
    const doneN = Math.max(0, Number(goalDone) || 0)
    const goal = totalN > 0
      ? { totalAmount: totalN, completedAmount: doneN, unit: goalUnit.trim() || '개' }
      : undefined

    onSave({
      id: editing?.id ?? newId(),
      title: title.trim(),
      emoji: emoji.trim(),
      category,
      targetDate,
      startDate: startDate || undefined,
      recurrence,
      isPinned: editing?.isPinned ?? false,
      isCompleted: editing?.isCompleted ?? false,
      goal,
      notes: editing?.notes,
      createdAt: editing?.createdAt ?? new Date().toISOString(),
    })
  }

  return (
    <div className={s.editForm}>
      <div className={s.editFormTitle}>{isNew ? '+ 새 D-day' : 'D-day 편집'}</div>

      <div>
        <span className={s.inlineLabel}>제목 *</span>
        <input className={s.textInput} type="text" placeholder="예: 한국사능력검정시험" aria-label="D-day 제목"
          value={title} onChange={e => setTitle(e.target.value)} maxLength={50} />
      </div>

      <div className={s.fieldRow}>
        <div>
          <span className={s.inlineLabel}>목표 날짜 *</span>
          <input className={s.dateInput} type="date" aria-label="목표 날짜" value={targetDate} onChange={e => setTargetDate(e.target.value)} />
        </div>
        <div>
          <span className={s.inlineLabel}>이모지 (선택)</span>
          <input className={s.textInput} type="text" placeholder="📚" maxLength={2} aria-label="이모지"
            value={emoji} onChange={e => setEmoji(e.target.value)} />
        </div>
      </div>

      <div>
        <span className={s.inlineLabel}>카테고리</span>
        <div className={s.catGrid}>
          {DDAY_CATEGORIES.map(c => (
            <button key={c.id} type="button" aria-pressed={category === c.id}
              className={`${s.catBtn} ${category === c.id ? s.catActive : ''}`}
              onClick={() => setCategory(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className={s.inlineLabel}>반복</span>
        <div className={s.recurRow}>
          {RECURRENCE_OPTIONS.map(r => (
            <button key={r.id} type="button" aria-pressed={recurrence === r.id}
              className={`${s.recurBtn} ${recurrence === r.id ? s.recurActive : ''}`}
              onClick={() => setRecurrence(r.id)}>
              {r.name}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className={s.inlineLabel}>진행률·페이스 (선택)</span>
        <div className={s.fieldRow}>
          <div>
            <span className={s.subLabel}>시작일 — 넣으면 카드에 진행률 막대</span>
            <input className={s.dateInput} type="date" aria-label="시작일 (진행률 계산용)"
              value={startDate} onChange={e => setStartDate(e.target.value)} />
          </div>
        </div>
        <div className={s.fieldRow3} style={{ marginTop: 8 }}>
          <div>
            <span className={s.subLabel}>전체 목표량</span>
            <input className={s.numInput} type="number" inputMode="numeric" min={0} placeholder="예: 600"
              aria-label="전체 목표량" value={goalTotal} onChange={e => setGoalTotal(e.target.value)} />
          </div>
          <div>
            <span className={s.subLabel}>완료</span>
            <input className={s.numInput} type="number" inputMode="numeric" min={0} placeholder="예: 200"
              aria-label="현재까지 완료" value={goalDone} onChange={e => setGoalDone(e.target.value)} />
          </div>
          <div>
            <span className={s.subLabel}>단위</span>
            <input className={s.textInput} type="text" placeholder="페이지" maxLength={10}
              aria-label="목표량 단위" value={goalUnit} onChange={e => setGoalUnit(e.target.value)} />
          </div>
        </div>
        <p className={s.formHint}>
          전체 목표량을 넣으면 카드에 <strong>일일 목표</strong>가 표시됩니다. 비워 두면 남은 기간만 표시됩니다.
        </p>
      </div>

      <div className={s.btnRow}>
        <button type="button" className={s.actionBtn} onClick={handleSave}>
          {isNew ? '저장' : '수정 완료'}
        </button>
        <button type="button" className={s.miniBtn} onClick={onCancel}>취소</button>
      </div>
    </div>
  )
}

/* ═════════════════════════════════════════ 탭 2 — 빠른 계산기 ═════════════════════════════════════════ */
function QuickTab({ now }: { now: Date }) {
  const [title, setTitle] = useState('')
  const [target, setTarget] = useState('')

  if (!target) {
    return (
      <>
        <div className={s.card}>
          <label className={s.cardLabel}>바로 계산</label>
          <div className={`${s.fieldRow} ${s.fieldInline}`}>
            <div>
              <span className={s.inlineLabel}>제목 (선택)</span>
              <input className={s.textInput} type="text" aria-label="제목" placeholder="예: 프로젝트 마감"
                value={title} onChange={e => setTitle(e.target.value)} />
            </div>
            <div>
              <span className={s.inlineLabel}>목표 날짜 *</span>
              <input className={s.dateInput} type="date" aria-label="목표 날짜" value={target} onChange={e => setTarget(e.target.value)} />
            </div>
          </div>
        </div>
        <div className={s.empty}>목표 날짜를 선택하면 결과가 표시됩니다</div>
      </>
    )
  }

  const dday = calcDday(target, now)
  const targetDate = parseYmd(target)
  // 카운트다운 기준을 D-day(자정 기준 정수일)와 일치시킨다.
  //  - 미래: 목표일 00:00까지 남은 시간 (D-1이면 24시간 미만이므로 '0일 N시간'이 정상)
  //  - 오늘(D-day): 목표일이 이미 시작됐으므로 자정까지 남은 시간
  // 과거를 Math.abs로 양수화하면 '경과 시간'이 카운트다운처럼 보이므로 쓰지 않는다.
  const targetMs = targetDate.getTime()
  const endOfTodayMs = new Date(now).setHours(24, 0, 0, 0)
  const liveMs = Math.max(0, (dday.isToday ? endOfTodayMs : targetMs) - now.getTime())
  const liveDays  = Math.floor(liveMs / (1000 * 60 * 60 * 24))
  const liveHours = Math.floor((liveMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  const liveMins  = Math.floor((liveMs % (1000 * 60 * 60)) / (1000 * 60))
  const liveSecs  = Math.floor((liveMs % (1000 * 60)) / 1000)

  const todayStr = fmtDate(now)
  const weekdays  = !dday.isPast ? calcWeekdays(todayStr, target) : 0
  const businessDays = !dday.isPast ? calcBusinessDays(todayStr, target) : 0
  const weekendCount = !dday.isPast ? calcWeekendCount(todayStr, target) : 0
  const holidayList  = !dday.isPast ? holidaysBetween(todayStr, target) : []

  const heroClass = [
    s.heroNum,
    dday.urgency === 'urgent' || dday.urgency === 'today' ? s.heroNumUrgent :
    dday.urgency === 'soon' ? s.heroNumSoon : '',
  ].filter(Boolean).join(' ')

  const status =
    dday.urgency === 'urgent' || dday.urgency === 'today' ? '임박! 마무리 점검' :
    dday.urgency === 'soon' ? '준비 단계' :
    dday.isPast ? '지난 일정' :
    dday.diff <= 100 ? '충분한 시간' : '장기 계획'

  return (
    <>
      <div className={s.card}>
        <label className={s.cardLabel}>바로 계산 입력</label>
        <div className={`${s.fieldRow} ${s.fieldInline}`}>
          <div>
            <span className={s.inlineLabel}>제목 (선택)</span>
            <input className={s.textInput} type="text" aria-label="제목" placeholder="예: 프로젝트 마감"
              value={title} onChange={e => setTitle(e.target.value)} />
          </div>
          <div>
            <span className={s.inlineLabel}>목표 날짜 *</span>
            <input className={s.dateInput} type="date" aria-label="목표 날짜" value={target} onChange={e => setTarget(e.target.value)} />
          </div>
        </div>
      </div>

      <ResultBand>
        <div className={`${s.heroBig} ui-receipt`} role="status">
          <div className={s.heroLabel}>{title || '카운트다운'}</div>
          <div className={heroClass}><RollingNumber value={dday.label} /></div>
          <div className={s.heroSub}>{fmtDateKo(targetDate)} · {status}</div>
  
          {!dday.isPast && (
            <>
              <div className={s.countdown4}>
                <div className={s.box}><div className={s.num}>{liveDays}</div><div className={s.lbl}>일</div></div>
                <div className={s.box}><div className={s.num}>{String(liveHours).padStart(2,'0')}</div><div className={s.lbl}>시간</div></div>
                <div className={s.box}><div className={s.num}>{String(liveMins).padStart(2,'0')}</div><div className={s.lbl}>분</div></div>
                <div className={s.box}><div className={s.num}>{String(liveSecs).padStart(2,'0')}</div><div className={s.lbl}>초</div></div>
              </div>
              <p className={s.countdownNote}>
                {dday.isToday
                  ? '오늘이 목표일입니다 — 오늘 자정까지 남은 시간'
                  : '목표일 00:00까지 남은 시간 (D-day는 자정 기준 날짜 수)'}
              </p>
            </>
          )}
        </div>
      </ResultBand>

      <div className={s.statsGrid}>
        <div className={s.statBox}>
          <div className={s.statNum}>{dday.days.toLocaleString()}</div>
          <div className={s.statLabel}>{dday.isPast ? '지난 일수' : '남은 일수'}</div>
          <div className={s.statSub}>{dday.weeks}주 {dday.weekDays}일</div>
        </div>
        <div className={s.statBox}>
          <div className={s.statNum}>{dday.hours.toLocaleString()}</div>
          <div className={s.statLabel}>시간</div>
          <div className={s.statSub}>{(dday.hours * 60).toLocaleString()}분</div>
        </div>
        {!dday.isPast && (
          <>
            <div className={s.statBox}>
              <div className={s.statNum}>{weekdays}</div>
              <div className={s.statLabel}>평일</div>
              <div className={s.statSub}>월~금 · 오늘·목표일 포함</div>
            </div>
            <div className={s.statBox}>
              <div className={s.statNum}>{businessDays}</div>
              <div className={s.statLabel}>영업일</div>
              <div className={s.statSub}>공휴일 {holidayList.length}개 제외 · 양 끝 포함</div>
            </div>
            <div className={s.statBox}>
              <div className={s.statNum}>{weekendCount}</div>
              <div className={s.statLabel}>주말</div>
              <div className={s.statSub}>일요일 카운트</div>
            </div>
          </>
        )}
      </div>

      {!dday.isPast && (
        <>
          <p className={s.basisNote}>
            <strong>남은 일수</strong>는 오늘과 목표일의 <strong>차이</strong>(오늘 제외)이고,
            <strong> 평일·영업일</strong>은 오늘과 목표일을 <strong>모두 포함</strong>해 센 값입니다.
            그래서 목표일이 내일이면 남은 일수는 1일, 평일은 2일이 될 수 있습니다.
          </p>
          <HolidayCoverageNote from={now.getFullYear()} to={targetDate.getFullYear()} />
        </>
      )}

      {holidayList.length > 0 && (
        <div className={s.card}>
          <label className={s.cardLabel}>포함된 한국 공휴일</label>
          <p className={s.holidayList}>
            {holidayList.map(h => `${h.date} ${h.name}`).join(' · ')}
          </p>
        </div>
      )}
    </>
  )
}

/* ═════════════════════════════════════════ 탭 3 — 페이스 ═════════════════════════════════════════ */
function PaceTab({ now }: { now: Date }) {
  const [target, setTarget] = useState('')
  const [start, setStart] = useState('')
  const [unit, setUnit] = useState('페이지')
  const [total, setTotal] = useState('600')
  const [done, setDone] = useState('200')

  // 음수 목표량·완료량은 의미가 없으므로 0으로 클램프 (calcPace도 동일하게 방어)
  const totalN = Math.max(0, Number(total) || 0)
  const doneN  = Math.max(0, Number(done) || 0)
  // 시작일이 비었으면 현재 페이스를 알 수 없음 — calcPace가 currentPace=null로 돌려주고 비교 UI를 숨긴다
  const pace = (target && totalN > 0)
    ? calcPace(target, start, totalN, doneN, now)
    : null

  return (
    <>
      <div className={s.card}>
        <label className={s.cardLabel}>
          목표 입력
          <span className={s.cardLabelHint}>목표 날짜까지 하루에 얼마씩</span>
        </label>
        <div className={`${s.fieldRow} ${s.fieldInline}`}>
          <div>
            <span className={s.inlineLabel}>시작일 (선택)</span>
            <input className={s.dateInput} type="date" aria-label="시작일" value={start} onChange={e => setStart(e.target.value)} />
          </div>
          <div>
            <span className={s.inlineLabel}>목표 날짜 *</span>
            <input className={s.dateInput} type="date" aria-label="목표 날짜" value={target} onChange={e => setTarget(e.target.value)} />
          </div>
        </div>
        <div className={`${s.fieldRow3} ${s.fieldInline}`} style={{ marginTop: 10 }}>
          <div>
            <span className={s.inlineLabel}>전체 목표량</span>
            <input className={s.numInput} type="number" inputMode="numeric" min={0} aria-label="전체 목표량" placeholder="예: 600"
              value={total} onChange={e => setTotal(e.target.value)} />
          </div>
          <div>
            <span className={s.inlineLabel}>현재까지 완료</span>
            <input className={s.numInput} type="number" inputMode="numeric" min={0} aria-label="현재까지 완료" placeholder="예: 200"
              value={done} onChange={e => setDone(e.target.value)} />
          </div>
          <div>
            <span className={s.inlineLabel}>단위</span>
            <input className={s.textInput} type="text" aria-label="단위" placeholder="페이지·km·만원"
              value={unit} onChange={e => setUnit(e.target.value)} maxLength={10} />
          </div>
        </div>
        <p className={s.holidayList} style={{ marginTop: 8 }}>
          예) 책 600페이지 중 200페이지를 읽었고 목표 날짜까지 남았다면 → 전체 목표량 600, 현재까지 완료 200, 단위 「페이지」.
        </p>
      </div>

      {!pace && <div className={s.empty}>목표 날짜와 전체 목표량을 입력하면 하루 목표가 계산됩니다</div>}

      {pace && pace.remainingDays === 0 && (
        <div className={s.empty} role="status">
          {pace.remainingAmount > 0
            ? <>오늘이 목표 날짜입니다. 오늘 안에 남은 <strong>{pace.remainingAmount.toLocaleString()} {unit}</strong>까지 마쳐야 합니다.</>
            : <>오늘이 목표 날짜이고, 목표량을 모두 채웠습니다.</>}
        </div>
      )}

      {pace && pace.remainingDays < 0 && (
        <div className={s.empty}>이미 목표 날짜가 지났습니다. 새로운 목표 날짜를 선택해 보세요.</div>
      )}

      {pace && pace.remainingDays > 0 && (
        <>
          <ResultBand>
            <div className={`${s.paceHero} ui-receipt`} role="status">
              <div className={s.heroLabel}>일일 목표</div>
              <div className={s.paceHeroNum}><RollingNumber value={pace.dailyTarget.toLocaleString()} /> {unit}</div>
              <div className={s.paceHeroSub}>
                남은 {pace.remainingDays}일 동안 매일 / 주간 {pace.weeklyTarget} {unit}
              </div>
            </div>
          </ResultBand>

          <div className={s.card}>
            <label className={s.cardLabel}>상세 분석</label>
            <div className={s.paceTable}>
              <div className={s.paceRow}><span>남은 일수</span><span>{pace.remainingDays}일</span></div>
              <div className={s.paceRow}><span>남은 분량</span><span>{pace.remainingAmount.toLocaleString()} {unit}</span></div>
              <div className={s.paceRow}><span>일일 목표</span><span>{pace.dailyTarget.toLocaleString()} {unit}</span></div>
              <div className={s.paceRow}><span>주간 목표</span><span>{pace.weeklyTarget.toLocaleString()} {unit}</span></div>
              {pace.currentPace !== null && pace.expectedFinish !== null && (
                <>
                  <div className={s.paceRow}>
                    <span>현재 페이스</span>
                    <span className={pace.isOnTrack ? s.paceOk : s.paceWarn}>
                      {pace.currentPace.toLocaleString()} {unit}/일
                    </span>
                  </div>
                  <div className={s.paceRow}>
                    <span>예상 완료량</span>
                    <span className={pace.isOnTrack ? s.paceOk : s.paceWarn}>
                      {pace.expectedFinish.toLocaleString()} {unit}
                    </span>
                  </div>
                </>
              )}
              {pace.isOnTrack === false && (
                <>
                  <div className={s.paceRow}><span>부족분</span><span className={s.paceWarn}>{pace.deficit.toLocaleString()} {unit}</span></div>
                  <div className={s.paceRow}><span>추가 일일 목표</span><span className={s.paceWarn}>+{pace.additionalDailyNeeded.toLocaleString()} {unit}</span></div>
                </>
              )}
              <div className={s.paceRow}><span>현재 진행률</span><span>{pace.percent.toFixed(0)}%</span></div>
            </div>

            <div className={s.paceBars}>
              <div className={s.paceBarRow}>
                <span className={s.paceBarLabel}>이상적 100%</span>
                <span className={s.paceBarTrack}><span className={s.paceBarFill} style={{ width: '100%', background: 'var(--accent)' }} /></span>
                <span className={s.paceBarValue}>{totalN.toLocaleString()}</span>
              </div>
              {pace.expectedFinish !== null && (
                <div className={s.paceBarRow}>
                  <span className={s.paceBarLabel}>현재 페이스</span>
                  <span className={s.paceBarTrack}>
                    <span className={s.paceBarFill}
                      style={{
                        width: `${Math.min(100, totalN > 0 ? (pace.expectedFinish / totalN) * 100 : 0)}%`,
                        background: pace.isOnTrack ? 'var(--success)' : 'var(--danger)',
                      }} />
                  </span>
                  <span className={s.paceBarValue}>{pace.expectedFinish.toLocaleString()}</span>
                </div>
              )}
              <div className={s.paceBarRow}>
                <span className={s.paceBarLabel}>완료한 양</span>
                <span className={s.paceBarTrack}>
                  <span className={s.paceBarFill} style={{ width: `${pace.percent}%`, background: 'var(--cyan-600)' }} />
                </span>
                <span className={s.paceBarValue}>{doneN.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {pace.currentPace === null ? (
            <div className={s.paceVerdict}>
              {start
                ? <>시작일이 오늘이거나 아직 오지 않아 현재 페이스를 비교할 수 없습니다. 남은 <strong>{pace.remainingDays}일 동안 매일 {pace.dailyTarget} {unit}</strong>씩 진행하면 목표를 채웁니다.</>
                : <>남은 <strong>{pace.remainingDays}일 동안 매일 {pace.dailyTarget} {unit}</strong>씩 진행하면 목표를 채웁니다. <strong>시작일</strong>을 넣으면 지금까지의 페이스로 달성 가능성도 비교해 드립니다.</>}
            </div>
          ) : (
          <div className={`${s.paceVerdict} ${!pace.isOnTrack ? s.paceVerdictWarn : ''}`}>
            {pace.isOnTrack ? (
              <>현재 페이스(<strong>{pace.currentPace} {unit}/일</strong>)로 목표 달성 가능합니다 ✓ 이대로 유지하면 예상 <strong>{(pace.expectedFinish ?? 0).toLocaleString()} {unit}</strong> 완료, 목표({totalN.toLocaleString()} {unit}) 달성!</>
            ) : (
              <>현재 페이스(<strong>{pace.currentPace} {unit}/일</strong>)로는 목표 달성이 어렵습니다. 남은 <strong>{pace.remainingDays}일 동안 매일 {pace.dailyTarget} {unit}</strong>씩(추가 +{pace.additionalDailyNeeded} {unit}) 진행해야 목표({totalN.toLocaleString()} {unit})를 채울 수 있습니다.</>
            )}
          </div>
          )}
        </>
      )}
    </>
  )
}

/* ═════════════════════════════════════════ 탭 4 — 두 날짜 사이 ═════════════════════════════════════════ */
function DiffTab() {
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')

  if (!start || !end) {
    return (
      <>
        <div className={s.card}>
          <label className={s.cardLabel}>두 날짜 입력</label>
          <div className={`${s.fieldRow} ${s.fieldInline}`}>
            <div>
              <span className={s.inlineLabel}>시작 날짜</span>
              <input className={s.dateInput} type="date" aria-label="시작일" value={start} onChange={e => setStart(e.target.value)} />
            </div>
            <div>
              <span className={s.inlineLabel}>종료 날짜</span>
              <input className={s.dateInput} type="date" aria-label="종료 날짜" value={end} onChange={e => setEnd(e.target.value)} />
            </div>
          </div>
        </div>
        <div className={s.empty}>두 날짜를 선택하면 차이가 계산됩니다</div>
      </>
    )
  }

  const startD = parseYmd(start)
  const endD = parseYmd(end)
  const swapped = endD < startD
  const a = swapped ? end : start
  const b = swapped ? start : end
  const aD = parseYmd(a)
  const bD = parseYmd(b)

  const totalDays = Math.abs(Math.round((bD.getTime() - aD.getTime()) / (1000 * 60 * 60 * 24)))
  const ymd = calcYMDDiff(a, b)
  const weekdays = calcWeekdays(a, b)
  const businessDays = calcBusinessDays(a, b)
  const weekends = calcWeekendCount(a, b)
  const holidays = holidaysBetween(a, b)

  return (
    <>
      <div className={s.card}>
        <label className={s.cardLabel}>두 날짜 입력</label>
        <div className={`${s.fieldRow} ${s.fieldInline}`}>
          <div>
            <span className={s.inlineLabel}>시작 날짜</span>
            <input className={s.dateInput} type="date" aria-label="시작일" value={start} onChange={e => setStart(e.target.value)} />
          </div>
          <div>
            <span className={s.inlineLabel}>종료 날짜</span>
            <input className={s.dateInput} type="date" aria-label="종료 날짜" value={end} onChange={e => setEnd(e.target.value)} />
          </div>
        </div>
      </div>

      <ResultBand>
        <div className={`${s.diffHero} ui-receipt`} role="status">
          <div className={s.heroLabel}>두 날짜 차이</div>
          <div className={s.diffHeroNum}><RollingNumber value={totalDays.toLocaleString()} />일</div>
          <div className={s.heroSub}>
            {fmtDateKo(aD, false)} → {fmtDateKo(bD, false)}{swapped && ' (반대 입력 자동 보정)'}
            {' · '}양 끝 포함 {(totalDays + 1).toLocaleString()}일
          </div>
        </div>
      </ResultBand>

      <div className={s.card}>
        <label className={s.cardLabel}>상세 분석</label>
        <div className={s.diffTable}>
          <div className={s.diffRow}><span>일수 (차이)</span><span>{totalDays.toLocaleString()}일</span></div>
          <div className={s.diffRow}><span>일수 (양 끝 포함)</span><span>{(totalDays + 1).toLocaleString()}일</span></div>
          <div className={s.diffRow}><span>주</span><span>{Math.floor(totalDays / 7)}주 {totalDays % 7}일</span></div>
          <div className={s.diffRow}><span>시간</span><span>{(totalDays * 24).toLocaleString()}시간</span></div>
          <div className={s.diffRow}><span>분</span><span>{(totalDays * 24 * 60).toLocaleString()}분</span></div>
          <div className={s.diffRow}><span>평일 (양 끝 포함)</span><span>{weekdays}일</span></div>
          <div className={s.diffRow}><span>영업일 (양 끝 포함)</span><span>{businessDays}일</span></div>
          <div className={s.diffRow}><span>주말 횟수</span><span>{weekends}번</span></div>
          <div className={s.diffRow}><span>한국 공휴일</span><span>{holidays.length}개</span></div>
          <div className={s.diffRow}><span>차이 (년·월·일)</span><span>{ymd.years}년 {ymd.months}월 {ymd.days}일</span></div>
        </div>
        <p className={s.basisNote}>
          <strong>차이</strong>는 두 날짜를 뺀 값(시작일 제외)이고, <strong>양 끝 포함</strong>은 시작일과 종료일을
          모두 센 값입니다. 같은 날을 고르면 차이는 0일, 양 끝 포함은 1일입니다.
          평일·영업일·주말·공휴일은 모두 양 끝 포함 기준입니다.
        </p>
        <HolidayCoverageNote from={aD.getFullYear()} to={bD.getFullYear()} />
        {holidays.length > 0 && (
          <p className={s.holidayList}>
            <strong style={{ color: 'var(--text)' }}>포함 공휴일:</strong> {holidays.map(h => h.name).join(' · ')}
          </p>
        )}
      </div>
    </>
  )
}

/* ═════════════════════════════════════════ 탭 5 — 영업일·N일 후 ═════════════════════════════════════════ */
function BizTab({ now }: { now: Date }) {
  const todayStr = fmtDate(now)
  const [startDate, setStartDate] = useState(todayStr)
  const [n, setN] = useState('30')
  const [mode, setMode] = useState<AddDaysMode>('calendar')

  // 정수로 절삭 + ±100년 클램프 — 큰 값은 평일·영업일 루프가 UI를 멈추고, 1.5 같은 소수는 모드별로 해석이 달라진다
  const nNum = Math.max(-ADD_DAYS_MAX, Math.min(ADD_DAYS_MAX, Math.trunc(Number(n)) || 0))
  const nClamped = Math.abs(Math.trunc(Number(n)) || 0) > ADD_DAYS_MAX
  // 1초 틱마다 재계산하지 않도록 메모 (영업일 모드는 N에 비례해 루프)
  const result = useMemo(
    () => (isYmd(startDate) && nNum !== 0 ? addDays(startDate, nNum, mode) : null),
    [startDate, nNum, mode],
  )

  return (
    <>
      <div className={s.card}>
        <label className={s.cardLabel}>N일 후 계산</label>
        <div className={`${s.fieldRow} ${s.fieldInline}`}>
          <div>
            <span className={s.inlineLabel}>시작 날짜</span>
            <input className={s.dateInput} type="date" aria-label="시작 날짜" value={startDate} onChange={e => setStartDate(e.target.value)} />
          </div>
          <div>
            <span className={s.inlineLabel}>N일 (음수 가능)</span>
            <input className={s.numInput} type="number" inputMode="decimal" step={1} min={-ADD_DAYS_MAX} max={ADD_DAYS_MAX} aria-label="N일 (음수 가능)" placeholder="30"
              value={n} onChange={e => setN(e.target.value)} />
          </div>
        </div>
        {nClamped && (
          <p style={{ fontSize: 14, color: 'var(--warning)', marginTop: 6 }}>N은 ±{ADD_DAYS_MAX.toLocaleString()}일(약 100년)까지 계산합니다.</p>
        )}

        <div style={{ marginTop: 12 }}>
          <span className={s.inlineLabel}>계산 모드</span>
          <div className={s.modeRow}>
            {([
              ['calendar', '달력일'],
              ['weekday',  '평일'],
              ['business', '영업일'],
            ] as [AddDaysMode, string][]).map(([k, l]) => (
              <button key={k} type="button" aria-pressed={mode === k} className={`${s.modeBtn} ${mode === k ? s.modeActive : ''}`}
                onClick={() => setMode(k)}>{l}</button>
            ))}
          </div>
          <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 6, lineHeight: 1.6 }}>
            <strong style={{ color: 'var(--text)' }}>달력일</strong>: 모든 날짜 / <strong style={{ color: 'var(--text)' }}>평일</strong>: 월~금 / <strong style={{ color: 'var(--text)' }}>영업일</strong>: 평일 + 한국 공휴일 제외
          </p>
          {mode === 'business' && result && (
            <HolidayCoverageNote from={parseYmd(startDate).getFullYear()} to={result.getFullYear()} />
          )}
        </div>
      </div>

      {result && (
        <>
          <ResultBand>
            <div className={`${s.heroBig} ui-receipt`} role="status">
              <div className={s.heroLabel}>
                {nNum > 0 ? `${nNum} ` : `${Math.abs(nNum)}일 전 `}
                {mode === 'calendar' ? '달력일' : mode === 'weekday' ? '평일' : '영업일'}
                {nNum > 0 ? ' 후' : ''}
              </div>
              <div className={s.heroNum} style={{ fontSize: 'clamp(36px, 8vw, 56px)' }}>
                {fmtDate(result)}
              </div>
              <div className={s.heroSub}>{fmtDateKo(result)}</div>
            </div>
          </ResultBand>

          <div className={s.statsGrid}>
            <div className={s.statBox}>
              <div className={s.statNum}>{['일', '월', '화', '수', '목', '금', '토'][result.getDay()]}</div>
              <div className={s.statLabel}>요일</div>
              <div className={s.statSub}>
                {result.getDay() === 0 || result.getDay() === 6 ? '주말' : '평일'}
              </div>
            </div>
            <div className={s.statBox}>
              <div className={s.statNum}>{isHoliday(result) ? '✓' : '—'}</div>
              <div className={s.statLabel}>한국 공휴일</div>
              <div className={s.statSub}>{isHoliday(result)?.name ?? '아님'}</div>
            </div>
            <div className={s.statBox}>
              <div className={s.statNum}>
                {Math.abs(Math.round((result.getTime() - parseYmd(startDate).getTime()) / (1000 * 60 * 60 * 24)))}
              </div>
              <div className={s.statLabel}>달력일</div>
              <div className={s.statSub}>시작일~결과</div>
            </div>
          </div>
        </>
      )}

      <div className={s.card}>
        <label className={s.cardLabel}>빠른 예시 — 오늘 기준</label>
        <div className={s.fieldRow}>
          <div>
            <span className={s.inlineLabel}>14일 후</span>
            <div style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 'var(--radius-s)', padding: '10px 12px', fontFamily: 'var(--font-mono)', fontSize: 15, color: 'var(--text)' }}>
              {fmtDate(addDays(todayStr, 14, mode))}
            </div>
          </div>
          <div>
            <span className={s.inlineLabel}>30일 후</span>
            <div style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 'var(--radius-s)', padding: '10px 12px', fontFamily: 'var(--font-mono)', fontSize: 15, color: 'var(--text)' }}>
              {fmtDate(addDays(todayStr, 30, mode))}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
