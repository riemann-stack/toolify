/* components/resultProbe.ts — 도구 영역의 주 결과 읽기(레일 미니 결과·보관함 저장 바가 같이 쓴다)
   ─ 우선순위 ① [data-result-label](ResultHero) ② 도구 영역의 보이는 [role="status"] 중 숫자가 있는 첫 요소.
     레거시 결과 카드는 status 안에 라벨·보조 줄이 섞여 있으므로 '글자가 가장 큰 숫자 요소'를 히어로 숫자로 고른다.
   ─ 숫자 굴리기(components/RollingNumber, data-rn=값)는 안의 0~9 띠 대신 그 값을 글자로 센다.
   ─ 브라우저에서만 부른다(DOM). 원래 RailClient 안에 있던 함수를 그대로 옮겼다(2026-12). */

export interface Mirror { num: string; unit: string; label?: string }
/** 한 번 고른 결과 요소 — 글자만 바뀌는 변경(characterData)은 이 캐시에서 텍스트만 다시 읽는다 */
export interface Pick { target: HTMLElement; best: Element; label?: string }

export const DIGIT = /\d/
export const MAX_SCAN = 400

/** 숫자 굴리기(components/RollingNumber, data-rn=값)는 안의 0~9 띠 대신 그 값을 글자로 센다 */
export const RN = 'data-rn'
export function ownText(el: Element): string {
  let t = ''
  el.childNodes.forEach(n => {
    if (n.nodeType === 3) t += n.textContent ?? ''
    else if (n.nodeType === 1 && (n as Element).hasAttribute(RN)) t += (n as Element).getAttribute(RN) ?? ''
  })
  return t.replace(/\s+/g, ' ').trim()
}
/** 읽을 글자 — textContent와 같되 숫자 굴리기는 값 하나로 */
export function readText(node: Node): string {
  if (node.nodeType === 3) return node.textContent ?? ''
  if (node.nodeType !== 1) return ''
  const rn = (node as Element).getAttribute(RN)
  if (rn != null) return rn
  let t = ''
  node.childNodes.forEach(n => { t += readText(n) })
  return t
}
export function visible(el: Element): boolean {
  return el.getClientRects().length > 0
}
/** 결과 요소 고르기 — ① data-result-label ② 도구 영역의 보이는 status 중 숫자가 든 첫 요소 */
export function findTarget(region: Element): HTMLElement | null {
  const labeled = region.querySelector<HTMLElement>('[data-result-label]')
  if (labeled && visible(labeled)) return labeled
  for (const el of Array.from(region.querySelectorAll<HTMLElement>('[role="status"]'))) {
    if (visible(el) && DIGIT.test(readText(el))) return el
  }
  return null
}
/** 히어로 숫자 요소 고르기(비용 큼 — getComputedStyle) — 숫자를 직접 가진 요소 중 글자 크기가 가장 큰 것(레거시 결과 카드 대응).
 *  [data-result-value]가 있으면 그 요소를 그대로 쓴다 — 범위 값처럼 숫자가 여러 칸(span)으로 나뉜 결과('450~600g', '3분 ~ 4분 30초')를
 *  가장 큰 칸 하나('600')만 읽지 않게(2026-12, 인분·튀김 계산기).
 *  라벨: 히어로 앞(문서 순서)에 있는 짧은 글자(2~16자, 숫자 없음) 요소 — 예: 'BMI 체질량지수'·'레시피 배율' */
export function pick(target: HTMLElement): Pick {
  let best: Element = target
  let bestSize = -1
  const all = [target, ...Array.from(target.querySelectorAll('*')).slice(0, MAX_SCAN)]
  const marked = all.find(el => el.hasAttribute('data-result-value') && visible(el))
  if (marked) best = marked
  else for (const el of all) {
    if (el.parentElement?.closest(`[${RN}]`) || !DIGIT.test(ownText(el)) || !visible(el)) continue
    const size = parseFloat(getComputedStyle(el).fontSize) || 0
    if (size > bestSize) { best = el; bestSize = size }
  }
  let label: string | undefined
  for (const el of all) {
    if (el === best || best.contains(el) || el.contains(best)) { if (el === best) break; continue }
    if (el.compareDocumentPosition(best) & Node.DOCUMENT_POSITION_PRECEDING) break // 히어로보다 뒤
    const t = ownText(el)
    if (t.length >= 2 && t.length <= 16 && !DIGIT.test(t) && /[가-힣A-Za-z]/.test(t) && visible(el)) { label = t; break }
  }
  return { target, best, label }
}
/** 고른 요소에서 숫자·단위 읽기(비용 작음 — 텍스트만) */
export function read(p: Pick): Mirror | null {
  let text = readText(p.best).replace(/\s+/g, ' ').trim()
  if (text.length > 28) text = ownText(p.best)
  if (!text || !DIGIT.test(text)) return null
  if (text.length > 28) text = text.slice(0, 27) + '…'
  const m = text.match(/^(.*\d[\d,.]*)\s*([^\d\s][^\d]{0,5})$/)
  return m ? { num: m[1], unit: m[2], label: p.label } : { num: text, unit: '', label: p.label }
}


/** 저장 순간의 결과 한 장 — 도구 영역에서 주 결과를 찾아 라벨·값을 읽는다(없으면 null) */
export function snapshotResult(region: Element): { label?: string; value: string } | null {
  const target = findTarget(region)
  if (!target) return null
  const p = pick(target)
  const m = read(p)
  if (!m) return null
  const value = `${m.num}${m.unit ? (/^[%원번째세분초회개명배점]/.test(m.unit) ? '' : ' ') + m.unit : ''}`.trim()
  const attr = target.getAttribute('data-result-label') || target.getAttribute('aria-label') || undefined
  const label = attr && attr.length <= 40 ? attr : m.label
  return { ...(label ? { label } : {}), value }
}
