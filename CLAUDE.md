# youtil.kr (toolify) — 개발 컨벤션

한국어 계산기·도구 모음 (Next.js App Router SSG + TS strict + CSS Modules). 도구 197개(레지스트리 `lib/tools.ts`, 2026-12 기준), 모바일 우선.

## 아키텍처 원칙
- 도구 1개 = `app/tools/<cat>/<slug>/` 디렉터리: `page.tsx`(서버 — metadata·가이드·FAQ·관련도구) + `*Client.tsx`(인터랙션 전용) + `*Utils.ts` + `*.module.css`. 정적 콘텐츠를 Client에 넣지 말 것.
- 도구 간 복붙은 의도된 구조 — 무리한 공용화 금지. 단 **법정·공식 수치(세율·요율·최저시급·상하한·기준표)는 반드시 `lib/` 단일 소스** 사용. 페이지 문구의 법정 숫자도 lib 값을 보간한다(손으로 치지 않기):
  - 소득세 누진세율·지방소득세 비율·근로소득 비과세 한도·간이세액표 자녀 나이·인적용역 원천징수(지급일 기준 — 2027.1.1 지급분부터 2%): `lib/krIncomeTax.ts` · 연말정산: `lib/krYearEndTax.ts`(월세 한도·청년 공제율은 지급연도 키 `rentLimitFor`·`rentCreditRate({ payYear, youth })`, 부양가족 소득요건 `dependentIncomeRuleFor`, 2027 귀속부터 바뀌는 카드·전세대출 `CARD_REFORM`·`HOUSING_RENT_LOAN`)
  - 4대보험 요율·최저시급·월 209시간: `lib/krInsuranceRates.ts` (연도 키 + `minHourlyWageFor(year)`, 국민연금 기준소득월액은 7월 기준 기간 `pensionBaseAt()`, 연금 보험료율 연도 스케줄)
  - 그 밖: 취득세 `krAcquisitionTax` · 이자·배당 원천징수·ISA·연금 수령·고배당 분리과세 `krFinancialIncomeTax` · 중개보수 `krBrokerageFee` · 연차 `krLabor` · 주휴·가산수당 `krHourlyPay` · 구직급여(상한 기간표·이직 연도별 하한) `krUnemployment` · 국민연금 `krNationalPension` · 보유세 `krPropertyTax`(2027년분부터 바뀌는 종부세 `COMP_REFORM`·연도별 세율표 `compRatesFor`) · 주택 양도세(비과세 12억·장기보유→장기거주 공제·기본공제·고령 감면·다주택 중과 완화, 양도일 키) `krCapitalGainsTax` · 상속·증여 `krInheritanceTax` · 전기요금 `krElectricityRates` · 유가 `krFuelPrices` · 자동차세 `krVehicleTax` · 관세 `krCustoms` · 경비율 `krExpenseRates` · 대출 규칙(LTV·DSR·스트레스 DSR·부채산정 〈표 3〉·법정 최고금리·카드 할부 항변권) `krLoanRules` · 음주운전 `krDrunkDriving` · 노란우산공제 한도 `krYellowUmbrella` · TPMS 경고 기준 `krTpms` · 창유리 투과율 하한 `krWindowTint` · 계란 중량규격 `krEggGrades` · 러닝 계수 `running`
  - 시점에 따라 바뀌는 값은 '연도/기간 키 + 조회 함수'로 둔다(하드코딩된 `[2026]` 인덱스 대신). 기준일·조문을 주석에 적는다.
  - 페이지·Client가 같이 쓰는 법정 숫자 문구 조각('3억 이하 43%, …')은 도구 `*Utils.ts`에서 lib 값으로 만든다(`propertyHoldingTaxUtils`·`yearEndTaxUtils`·`dsrUtils`). 주택 보유세(2027년분 종부세 포함)·배당·연봉·연말정산·전월세 월세 공제·프리랜서/알바 원천징수·양도세·DSR·카드 할부는 `tests/tax-legal-text`·`tests/loan-legal-text`가 손으로 다시 친 숫자를 막는다 — 금지 문구도 lib 값으로 만들므로 새 법정 숫자 문구를 넣으면 목록에 더한다(2026-12).
  - lib만 고친 커밋은 `[skip-lastmod]`로 따로 뗀다 — build-tool-meta는 lib/kr*.ts를 건드린 커밋을 그 lib를 쓰는 모든 도구의 '최종 업데이트'로 센다. 문구 정정은 그 도구 파일만 담은 커밋으로. 브랜치를 merge로 합치면 그 merge 커밋도 경로 검색에 잡혀 '내용 변경'으로 세어질 수 있다 — [skip-lastmod] 커밋만 합쳐 왔으면 해시를 `.lastmod-ignore`에 올린다. `<UpdatedMeta basis>`를 템플릿 문자열로 보간하면 toolMeta.data.json의 basis에는 보간 자리가 빠진 채 저장되지만, 화면(레일·참고 자료)은 ToolPage가 렌더된 basis로 덮어써 괜찮다.
  - 오늘 날짜 문자열: `lib/date.ts` `todayStr()` — `toISOString().slice(0,10)` 금지 (KST 00~09시 어제 버그). 날짜가 결과에 영향을 주면 SSG·하이드레이션 불일치가 없게 `buildDate={todayStr()}` prop + 클라이언트 보정(4-insurance·unemployment-benefit 패턴).
- 날짜 파싱: `new Date('YYYY-MM-DD')` 직접 금지 (UTC 해석) — `new Date(y, m-1, d)` 분해 파싱 또는 `'T00:00:00'` 접미.
- 렌더 중 `performance.now()`·`Date.now()`·`Math.random()` 값을 화면에 그리지 말 것(하이드레이션 불일치 React #418) — 마운트 뒤에만 표시.

## 도구 페이지 구조 (새 도구는 app/tools/finance/salary/page.tsx 모양을 따른다)
```
<ToolPage width={760|880} slug="/tools/<cat>/<slug>">
  <h1 className="tp-h1"><ToolIconBadge href="/tools/<cat>/<slug>" />도구명</h1>   ← 그 도구의 선 아이콘(tests/tool-icons.test.mts가 href를 확인)
  <p className="tp-lead">무엇을 넣으면 무엇이 나오는지 1~2문장</p>
  <UpdatedMeta date="2026년 9월" basis="…" sources={[{ label, href }]} />   ← toolMeta(기준일·출처)의 데이터 원천
  <XxxClient />
  <GuideDivider />
  가이드: <h2 className="g-h2">, <p className="g-p">, 표는 <DataFigure> 또는 <div className="tableScroll">, 팁·주의는 <Callout tone>
  <Faq items={FAQ_LD} />  <Disclaimer variant sources />  <RelatedTools items={[…]} />
</ToolPage>
```
- ToolPage가 breadcrumb(즐겨찾기·공유)·도구 영역(`data-tool-region`)·가이드 시트(바이라인·목차·참고 자료)·레일(≥1200px, 기본 폭은 840~1199에 좁은 레일 — 아래 '레일')을 자동 구성한다. 분야 아이브로우 `<p>`는 넣지 않는다(breadcrumb가 대신).
- 첫 화면은 입력칸에(2026-12 리디자인 1단계): `<UpdatedMeta>`는 '2026년 9월 기준 · 출처 N · 검산 N건 ⌄' 한 줄 칩으로 접혀 있고 누르면 기준 전문·출처·작성자가 펼쳐진다. 도구 영역 안의 `<Disclaimer>`는 접힌 동안 박스 없는 한 줄. 모바일 390×664에서 첫 입력칸이 첫 화면 안에 있어야 한다.
- 휴대폰 입력 줄이기(2026-12, 전 도구 정리): 입력은 카드 한 장(여러 장으로 나누지 않음) · 고르기는 한 줄 버튼·이름 칩(설명 카드를 세로로 쌓지 않음) · 자주 안 쓰는 세부 옵션·긴 설명은 `ui-opts`로 접고 요약 줄에 현재값을 보인다(저장·링크 값이 기본값과 다르면 열린 채로) · 결과는 입력 바로 아래(입력보다 위에 두지 않음 — [결과 보기]가 돕지 못한다). 390×664에서 결과 띠까지의 거리를 줄이는 것이 목표(광고①도 그만큼 일찍 보인다). 계산·기본값·저장 키·URL 값은 바꾸지 않는다.
- ToolPage는 도구 영역 바로 뒤에 `<NextTools>`('이어서 해 볼 계산' 3개 — 페이지의 관련 도구 목록 → 레거시 '함께 쓰면 좋은 도구' 링크 → 레지스트리 기본값 순)와 광고① 자리(`AdSlot position="result-below"`, slot ID는 `lib/ads.ts` `AD_SLOTS`)를 자동으로 붙인다. 관련 도구 목록의 앞쪽 3개가 결과 바로 아래에 보이므로 가장 이어질 만한 도구를 앞에 둔다.
- 레일(2026-12): 기본 폭(760) 페이지는 ≥1200에서 레일 300(기준 카드·미니 결과·목차·광고 300×250), 840~1199에서 좁은 레일 260(미니 결과·목차만, 광고 없음 — 아이폰 듀오 펼친 화면 867px·태블릿 가로에서 입력하는 동안 결과가 옆에 보이게, 본문 인라인 목차는 숨김). 와이드(880)는 ≥1320에서만. 폭의 원천은 `components/railMedia.ts`(RailResult·RailToc·레일 광고의 `media`) — CSS 미디어 쿼리를 바꾸면 같이 고친다(`tests/rail-media.test.mts`). 미니 결과는 `resultProbe`가 주 결과를 읽으므로 새 도구도 주 결과를 `ResultHero`/`role="status"`로 두면 따라온다.
- 광고 자리(2026-12-02~, AdSense 자동 광고 형식은 콘솔에서 모두 끔 — 인페이지 배너·멀티플렉스, 앵커·사이드 레일·전면): 도구 페이지 = 결과 아래(디스플레이)·해설 세 번째 h2 앞(인아티클)·해설 끝(멀티플렉스)·레일(300×250), 계산 해설 글 = 세 번째·여섯 번째 h2 앞(인아티클)·관련 계산기 앞(멀티플렉스). 휴대폰 한 페이지 최대 3개(/ads-policy 약속). 광고 단위 형식이 자리와 맞아야 한다(AdSlot이 자리별 코드를 그림). 채워지지 않은 자리는 globals.css `.adSlot`이 접는다. 휴대폰(≤640)에서 결과 아래·인아티클 자리는 감싼 칸의 좌우 여백(`--bleed-x`: 도구 페이지 16px, 해설 종이 20px) 밖으로 나가 화면 폭 그대로 서고, 광고가 스스로 넓어지는 계산(`data-full-width-responsive`)은 끈다 — 그 계산이 어긋나면 오른쪽 밖으로 넘쳐 잘린다(아이폰 듀오 접은 화면). 새 감싸는 칸이 생기면 `--bleed-x`를 정한다. 페이지에 `<AdSlot>`을 새로 넣지 말고 자리를 바꾸면 /ads-policy 표·변경 이력·/updates를 같이 고친다.
- 탭 딥링크: `?tab=` 은 `components/useInitialTab.ts`(마운트 후 허용 목록 검증)로만 읽는다 — 서버 `searchParams` 금지(SSG가 동적 렌더로 바뀜).
- 도구 삭제·병합 시 `next.config.ts`에 영구 301 + 체인 없이 최종 목적지로(`tests/redirects.test.mts`가 검증), 레지스트리·검색 별칭(`lib/search.ts` + `scripts/search-regression.mts`)·컬렉션·분야 가이드·내부 링크(`node scripts/check-internal-links.mjs`)를 함께 정리. `/updates`에 이용자용 기록.

## 콘텐츠 원칙 (애드센스 '가치가 별로 없는 콘텐츠' 거절 대응)
- 도구 페이지 최소선: 리드 1 · 가이드 H2 ≥3 · 데이터 표 ≥1 · FAQ ≥4 · 공식·1차 출처 ≥1(`UpdatedMeta sources`) · 가이드 본문 ≥1,200자 — `node scripts/check-content-slots.mjs`.
- 숫자를 채우려고 쓰는 글은 금지: 형식적 FAQ('무료인가요?' 류), 부풀린 문단, 도구 간 복제 문단, **지어낸 통계·연구·인용·1인칭 경험**. 운영자 실제 경험 노트(GV70 공기압·연비·엔진오일, 밀양·고양 하프, 만세력 원고)는 지우지 않는다.
- 예시 숫자·표는 가능하면 도구와 같은 util/lib로 빌드 시 계산해 계산기 결과와 항상 일치시킨다. 시간에 따라 뒤집히는 결론(예: 유가에 따른 순위)은 문장도 계산 결과로 분기.
- 계산 해설(`/guides`, `lib/guides.ts`): 여러 도구를 잇는 흐름 글. 도구 페이지 가이드를 복붙하지 않는다. 작성자 표기는 필명 '리만'. 글을 추가·삭제하면 `lib/ads.ts` `AD_GUIDE_PATHS`도 고친다(해설 글은 광고 허용, `tests/ads.test.mts`가 확인).
- 홈(2026-12): 검색(다시 온 사람은 그 아래 `components/HomeVault` — 내 카운트다운·최근 저장 결과, 저장한 것이 있을 때만) → 요즘 많이 찾는 계산기(GA 실측 순위 그대로, 놀이형 포함) → 나는 상위 몇 %?(`app/page.tsx` PERCENTILE_SERIES — 키·자산·연봉·몸무게·체력·결혼 나이·출퇴근 시간) → 이달에 필요한 계산(`lib/seasonal.ts`, 달마다 3~4개, hook에 바뀌는 숫자·날짜 금지, `tests/seasonal.test.mts`) → 분야 → 편집 추천 → 기준 숫자 → 해설 → 상황별 가이드 → 신뢰 4요소·운영 원칙 → FAQ.

## 디자인 토큰 (app/globals.css · app/styles/ui.css)
- 색은 토큰만(2026-12 종이·잉크): 바탕 `--bg`(#F5F1E9 종이) · 카드 `--bg2`(#FFFDF8) · 글자 `--text`(#19202E 잉크) · `var(--accent)`(#2347C6 코발트 잉크, 텍스트엔 `--accent-ink`), 카테고리 `var(--cat-*)`, 시맨틱 `--success/--warning/--danger`(+`-soft`, 종이·카드·bg3 위 텍스트 AA). 신규 hex 추가 금지 — 공유 이미지(`lib/shareCard.ts`)도 토큰을 그 자리에서 읽는다. `--red-600`·`--cyan-600` 등 원시 색은 레거시 호환용 — 새 코드는 시맨틱·`--data-*` 토큰. 옅은 색은 `color-mix(in srgb, ${color} 10%, transparent)` — 색 문자열 뒤에 16진 알파를 붙이지 않는다(`${color}1A`는 토큰 색이면 'var(--x)1A'라 선언이 통째로 버려져 바탕·테두리가 안 그려진다 — 2026-12 전 도구에서 고침, `tests/color-alpha.test.mts`가 막는다).
  - 같은 색의 옅은 바탕 위 같은 색 글자는 4.5:1이 안 나온다(예: `--cyan-600` 글자 + 14% 청록 바탕 = 종이 위 3.96:1). 경고·팁·판정 배지·상자는 `-soft` 바탕 + `--success/--warning/--danger` 글자, 색으로 구분하는 선택 상태·안내 상자 제목은 바탕을 두고 글자만 `color-mix(in srgb, X 75%, var(--text))`(18% 바탕·bg3 위에서도 4.5:1 이상, 2026-12 정리). 브랜드 색처럼 밝은 색은 60%.
- **토큰 정의 파일(`app/globals.css`, `app/styles/`)은 색 치환 코드모드 대상에서 제외**(`--x: var(--x)` 순환 = 사이트 전체 색 무효 사고, 78ecd9a).
- 서체(2026-12~): `var(--font-sans)`(IBM Plex Sans KR 400·500·600·700) · `var(--font-num)`(DM Mono 400·500 — 결과 큰 숫자·D-day·영수증 숫자, 굵기는 500까지만) · `var(--font-mono)`(JetBrains Mono는 /tools/dev에서만 로드). 인라인 fontFamily 실명 금지. 둘 다 Google Fonts(layout `<head>`의 비차단 `<link>`).
- radius: `--radius-xs(6)/s(8)/m(12)/card(16)/lg(20)/pill(999px)`. 간격은 짝수 px. 글자 크기는 정수 px(하프픽셀 금지) — 캡션·보조 하한 13(2026-12: 가이드 인라인 11·12px를 모두 13으로, SVG 차트 눈금만 예외), 본문 16(가이드), 도구 H1 `clamp(28px, 6vw, 36px)`.
  - 계산기 영역(2026-12~): 입력 라벨·칩·탭 14~15px, 도움말 13px 이상, 11px는 쓰지 않는다. 전 도구(193개)를 이 기준으로 올렸다(인기 30곳 + 나머지 163곳은 코드모드, 11→13·12→14·13→15·14→15, SVG 글자는 그대로, 공용 `app/tools/dev/dev.module.css` 포함) — 새 도구도 이 기준, 360px에서 칩·탭이 한 줄에 들어가는지 확인.
- 본문 폭 2종: 760px 기본 / 880px 와이드(표·에디터형). 결과 히어로 숫자: `clamp(44px, 11vw, 72px)` + 단위 0.36em (`ResultHero`).
- 움직임(2026-12~, 주주트립과 같은 값): 토큰 `--motion-press`(100ms)·`--motion-press-scale`(0.97, 마우스 화면 0.98)·`--motion-ease-out`·`--motion-spring-small-*`·`--motion-number`(450ms). 움직이는 것은 transform·scale·opacity뿐. 누름 반응은 globals.css가 도구 영역(`[data-tool-region]`)의 button·role=button·role=tab에 자동으로 건다(특이도 0, `scale` 속성) — 모듈이 transition을 정해 두었으면 그 목록에 scale을 넣어야 부드럽게 움직이고, 빼려면 `scale: none`. '동작 줄이기'면 크기 대신 옅어진다.
- 솔리드 버튼 배경은 `--accent-strong` + 흰 글자. UI 키트는 전역 `ui-` 클래스(`app/styles/ui.css`). 접는 상세 조건 `ui-opts`의 요약 줄은 화면 폭이 아니라 요약 줄 자체 폭으로 배치를 바꾼다(컨테이너 쿼리 `ui-opts`, 600px 이하면 현재값이 이름·버튼 아래 줄 — 펼친 듀오 두 칸·반 폭 칸에서도 맞게).
- 하단 고정 UI(토스트·스티키 바)는 모바일 하단 탭바 높이만큼 띄운다: `bottom: calc(var(--bottom-nav-h, 0px) + Npx)`.
- 헤더·안전 영역(2026-12, 아이폰 듀오 카메라): `viewportFit: 'cover'`라 화면이 상태 표시줄·카메라 아래까지 들어간다. 헤더는 `--safe-top`만큼 내려 그리고(`--header-h` = 막대 `--header-bar` + 안전 영역), 본문·푸터·하단 탭은 `--safe-left/right`만큼 들인다. 휴대폰(≤900px)에서는 내리면 헤더가 숨고 올리면 나타난다(`components/useHideOnScroll` → `<html data-nav-hidden>`, 메뉴·검색이 열려 있거나 맨 위 120px 안이면 숨기지 않음). 헤더 아래 붙는 sticky 바는 `top: var(--sticky-top)`(헤더가 숨으면 안전 영역 높이로 바뀐다) — `top: 0`·`var(--header-h)`를 직접 쓰지 않는다.

## 공용 컴포넌트
- FAQ: `<Faq items={FAQ_LD} />` (JSON-LD+화면 동시 렌더). 면책: `<Disclaimer variant sources open>` — 계산기 위(도구 영역)에서는 `open` 쓰지 않기(모바일 첫 화면에서 입력칸이 밀림). 구분선: `<GuideDivider />`. 시간 민감 수치: `<UpdatedMeta>` (기준일+공식 출처 필수).
- 표는 `.tableScroll` 래퍼 또는 `<DataFigure>` (가로 스크롤+섀도 힌트). html/body가 `overflow-x: clip`이라 넘친 요소는 스크롤되지 않고 잘린다 — 360px에서 확인.
- `ResultHero`(주 결과, `role="status"` 포함) · `Callout` · `RelatedTools` · `SourceNotes`(ToolPage가 자동 삽입).
- 도구 아이콘(2026-12): 도구마다 다른 선 아이콘 — 레지스트리 `lib/tools.ts`의 `lineIcon`(Tabler Icons outline 이름, MIT) 하나가 원천이고 경로는 `lib/toolIconPaths.ts`(라이선스 전문 포함). 서버 컴포넌트는 `components/ToolIcon`(`ToolIconTile href size="sm|md|lg"` — 분야 색 칩), 클라이언트 컴포넌트는 스프라이트 `public/icons/tools.svg`를 `components/ToolIconUse`로 쓴다(경로 표를 클라이언트 번들에 넣지 않는다). 새 도구는 아직 안 쓴 아이콘을 골라 표에 경로를 더하고 `npx tsx scripts/build-tool-icons.mts` — `tests/tool-icons.test.mts`가 누락·중복·스프라이트 동기화·'use client' import를 확인한다. 분야 아이콘(`CatIcon`)은 분야 자체(분야 카드·분야 머리)에만.
- 분야 목록 카드(`components/CategoryView`): 도구 아이콘 + 이름 + 설명 2줄. 메타 줄은 카드마다 다른 것만(검산 표시·최근 30일 안 업데이트) — 모든 카드에 같은 문구('기준 점검' 등)를 넣지 않는다.
- 앱 아이콘(2026-12): 홈 화면·설치 아이콘(`public/icon-192·512·512-maskable.png`, `app/apple-icon.png`)과 탭 아이콘(`app/favicon.ico`·`app/icon.svg` = 헤더 로고)은 `scripts/build-app-icons.mts`가 토큰으로 그린다(코발트 잉크 바탕 + 종이 영수증). 손으로 바꾸지 말고 스크립트를 고쳐 다시 만든다 — `tests/app-icons.test.mts`가 크기·불투명을 확인.
- 영수증 결과(2026-12): 주 결과 컨테이너에 전역 클래스 `ui-receipt`(아래 끝 톱니 + 절취선, 모듈의 배경·테두리를 덮어 한 모양으로) + 큰 숫자는 `<RollingNumber value="3,506,176" />`(값 문자열, 바뀌면 자릿수가 굴러간다. 첫 그림은 평범한 글자 → 하이드레이션 뒤 띠로, 띠의 0~9는 CSS content라 textContent·색인에 안 섞임, `data-rn`을 레일 미니 결과가 읽는다). 단위는 RollingNumber 밖 형제 span(숫자 안에서는 줄을 바꾸지 않고 끝의 단어 잇기 문자가 단위를 붙여 둔다. 숫자만 한 줄인 결과 카드는 `wrap`). 결과 큰 숫자 클래스는 `var(--font-num)` 500, 글자 그림자(text-shadow) 금지(자릿수 칸이 네모로 자른다). 화면에 도장은 찍지 않는다(공유 이미지에만). 전 도구에 붙였다(2026-12) — 결과가 한 장으로 모이지 않는 도구(단위 변환 목록·편집기·인코더·타이머·게임·실시간 시계·체크리스트·참고표·시뮬레이터)는 붙이지 않는다. 상태 색 배경은 영수증이 덮으므로 상태는 숫자 색·배지·제목으로 보인다. 새 도구도 주 결과에 `ui-receipt` + `RollingNumber` + 숫자 클래스 `var(--font-num)` 500.
- 결과 띠(2026-12, 3번 시안 A): 주 결과(영수증 + `role="status"`)를 `<ResultBand>`(`components/ResultBand`, 스타일은 ui.css `.ui-result-band`)로 감싼다 — 옅은 코발트 바탕 + 머리 '● 계산 결과 · 입력을 바꾸면 바로 바뀝니다'. 휴대폰(≤640)은 화면 폭 그대로(`--bleed-x`), 넓은 화면은 좌우 16px 밖으로 나간 둥근 판이라 영수증 폭은 그대로다. 안의 영수증 바깥 여백은 0(띠가 대신). 버튼을 눌러야 바뀌는 결과(테스트·측정)는 `live={false}`(+ `title="테스트 결과"` 등) — 사실과 다른 '바로 바뀝니다'를 쓰지 않는다. `ResultHero`는 안에서 감싸므로 따로 감싸지 않는다. 탭마다 주 결과가 있으면 탭마다 감싸되 한 화면에 띠는 1개. 상시 라이브 래퍼(`<div role="status">{조건 && <영수증>}</div>`)면 띠를 래퍼 안, 영수증 바로 바깥에 둔다(결과가 없을 때 빈 띠가 보이지 않게). 결과가 카드 여러 장인 도구(재료별 카드·종목별 카드·옵션 비교 카드 — 전월세·방 면적·그립·레시피·세제·튀김·인분·단가 비교, 2026-12-03)도 카드 묶음을 띠 하나로 감싸고, 입력 카드 안에 결과가 있으면 밖으로 꺼내 입력 카드 바로 아래에 둔다(띠가 카드 여백 밖으로 삐져나오지 않게). 띠 안 카드의 옅은 색 바탕은 종이 위에 깐다(`linear-gradient(…), var(--bg2)` — 투명 바탕이면 띠 색에 묻힌다). 주 결과 숫자가 범위처럼 여러 칸(span)으로 나뉘면 그 묶음에 `data-result-value`를 달아 레일·결과 보기·보관함이 '450~600g' 전체를 읽게 한다(`resultProbe.pick`, 없으면 가장 큰 칸 하나만 읽는다). 새 도구도 같다.
- 휴대폰 '결과 보기' 띠(2026-12, 3번 시안 B, `components/ResultPeek` — ToolPage가 자동): 레일 미니 결과가 없는 폭(기본 폭 <840, 와이드 <1320)에서 도구 영역을 한 번이라도 만진 뒤(또는 입력값이 담긴 링크로 연 경우) 주 결과가 화면 아래 밖이면 하단 탭 위에 지금 결과 값 + [결과 보기]를 띄우고, 누르면 결과 띠로 내려간다. 결과가 화면에 들어오거나 지나가면·키보드가 열리면 숨는다. 결과 읽기는 레일 미니 결과와 같은 `components/useResultMirror`(→ `resultProbe`). 도구가 자기 sticky·고정 미니 결과 바를 따로 만들지 않는다(연봉 계산기의 것은 걷어냈다).
- 공유 미리보기 이미지(2026-12, 카카오톡·페이스북·X의 og:image): `app/opengraph-image.png`(1200×630, + `.alt.txt`)는 `scripts/build-og-image.mts`가 토큰·사이트 글꼴(Google Fonts 부분 글꼴)로 그린다 — 로고 + '모든 계산, 한 곳에서.' + 종이 영수증. 영수증 숫자는 도구 util로 계산하고, 세율·도구 수처럼 시간이 지나면 틀리는 값은 넣지 않는다. 손으로 바꾸지 말고 스크립트를 고쳐 `npx tsx scripts/build-og-image.mts`(Playwright 필요). 주소는 `lib/ogImage.ts` `OG_IMAGE.url`(?v=내용 해시 — 그림이 바뀌면 주소가 바뀌어 카톡 캐시를 피함)만 쓴다(`lib/seo.ts`·해설 JSON-LD, `tests/og-image.test.mts`가 해시·크기·하드코딩을 확인). 카카오톡은 페이지별로 미리보기를 캐시하므로 바로 바꾸려면 카카오 개발자 사이트의 공유 디버거에서 초기화.
  - 도구 페이지는 도구별 그림(2026-12, 영수증형): `app/og/tools/[cat]/[slug]/route.ts`가 빌드 때 레지스트리의 도구마다 한 장씩 그린다(`lib/toolOgCard.ts` — 분야 옅은 색 바탕 + 종이 영수증에 분야 아이콘·분야 이름·Youtil / 도구 이름 / 설명 두 줄 / '로그인 없이 바로 계산'·youtil.kr, PNG는 저장소에 두지 않음). 주소(`/og/tools/<분야>/<slug>?v=`)·대체 텍스트는 `lib/toolOgImage.ts` — `buildMetadata`가 도구 경로면 자동으로 쓰고, WebApplication JSON-LD `image`도 같다. ?v=는 그림에 들어가는 값(이름·설명·분야·아이콘·토큰 색)의 해시, 모양을 바꾸면 `TOOL_OG_REV`를 올린다. 글꼴은 `assets/og-fonts`(IBM Plex Sans KR WOFF 원본 + DM Mono + Plex에 없는 글자만 담은 Noto Sans KR 보충, 빌드에 네트워크 불필요) — 이름·설명에 Plex에 없는 글자가 새로 들어가면 `tests/og-tool-images.test.mts`가 알려 주고 `npx tsx scripts/build-og-fonts.mts`. 줄은 글꼴의 글자 폭으로 직접 나눈다(이미지 생성기의 keep-all은 마침표를 혼자 다음 줄로 보낸다).
- 홈 화면 추가(2026-12): `<AddToHomeGuide title lead prepare? prepareLabel?>` — 기기별 방법(아이폰 사파리 공유 → 홈 화면에 추가 / 안드로이드 ⋮ / 설치 창이 오면 [앱으로 설치]). `prepare`는 지금 주소에 입력값을 담는 함수(history.replaceState) — 아이폰 홈 화면 아이콘은 지금 주소로 열릴 수 있고, 홈 화면 앱은 사파리와 저장 공간이 따로라(WebKit 181849) 날짜를 주소에 담아 두는 편이 안전하다. 전역일(`?e=&s=`)·D-day(`?t=이름&d=YYYY-MM-DD`)·보관함에 붙어 있다.
- 결과 공유(2026-12): `<ShareResult card path params text fileName note?>` — 결과 아래 [결과 이미지 공유][링크 공유][링크 복사]. 이미지는 `lib/shareCard.ts`가 사이트 토큰으로 그리는 1080×1350 영수증 카드(결과가 바뀌면 미리 그려 두고 누르는 순간 공유 시트로 — 사파리 제한). 링크 쿼리는 도구가 `useUrlParams`(`components/useUrlParams.ts`, 마운트 뒤 1회·허용 값만, localStorage 복원 effect보다 뒤에 선언)로 읽는다. 개인 금액(자산·연봉 등)·몸무게는 card·params에 넣지 않고 note로 알린다. 지금 붙은 도구: 키·몸무게·체력·결혼 나이·출퇴근 시간 백분위·자산 순위·화폐가치·전역일.

## localStorage
- 키: `youtil:<도구slug>:<용도>-v<n>`. 호출은 `typeof window` 가드 + try/catch 필수. `JSON.parse` 결과는 Array.isArray/enum 검증 후 사용 (무검증 `as T` 금지). 기존 키 개명 금지(데이터 유실 — 병합으로 옮긴 도구도 원래 키 유지). 즐겨찾기·최근은 `lib/userNav.ts`(`youtil:nav:v1`).
- 결과 보관함(2026-12): `lib/vault.ts` — 키 `youtil:vault:v1`(저장한 결과 kind 'result' 최대 60 + 고정 카운트다운 kind 'countdown' 최대 10). 모든 도구 결과 아래 `components/SaveResultBar`(ToolPage가 자동, toolMeta.hasResult 도구만)가 `components/resultProbe`(레일 미니 결과와 같은 추출)로 결과를 읽고, `ShareResult`가 있는 도구는 그 카드 값·입력값 링크(`data-share-*`)를 쓴다. 보관함 화면 `/my`(noindex, 사이트맵·광고 없음) · 하단 탭 '보관함' · 홈 `HomeVault`. 카운트다운은 값이 아니라 목표일을 저장해 볼 때마다 다시 센다(`components/useCountdowns` — 보관함 + D-day 계산기의 고정 D-day `youtil-ddays-v1` isPinned를 그대로 읽음).

## 입력·접근성
- 숫자 입력: 금액은 `type="text" + inputMode="numeric"` + 실시간 콤마(dsr 패턴), 소수는 `inputMode="decimal"`. 파싱은 parseFloat 기반(소수점 자릿수 흡수 버그 주의) + 상한 클램프.
  - 콤마는 공용 `lib/numInput.ts`: `value={commaDisplay(v)}` + `onChange={e => setV(stripComma(e.target.value))}`(소수 칸은 `stripComma(v, true)`). 상태에는 지금처럼 콤마 없는 숫자 글자를 두어 계산·기본값·저장 키·링크 값이 바뀌지 않는다. 금액 칸에 `type="number"`를 쓰지 않는다(자릿수를 세기 어렵고 아이폰에서 콤마를 못 넣는다, 2026-12-03 19개 계산기 64칸 정리 — `tests/num-input.test.mts`).
- 슬라이더(`input type="range"`) 손잡이를 꾸미면 손가락 화면 블록도 같이 둔다(2026-12-03, 40개 계산기): 아이폰 사파리는 손잡이 상자 안에서 누르기 시작해야 끌리므로(트랙을 눌러도 안 움직임) `@media (pointer: coarse)`에서 손잡이 상자를 44px로 — 투명 테두리로 상자만 키우고, 테두리·고리는 inset 그림자, 바탕은 `background-clip`(고리 안쪽만), 흐린 그림자는 `filter: drop-shadow`(흐림은 box-shadow의 절반), 트랙에 `margin-inline` 음수(늘린 만큼)를 주어 손잡이가 움직이는 폭을, 손잡이 위아래 음수 여백으로 줄 높이를 그대로 둔다. 높이·바탕을 그린 트랙은 좌우로 넓히면 모양이 바뀌므로 세로만 키운다. 보이는 모양은 그대로여야 한다 — `tests/slider-thumb.test.mts`.
- label↔input은 htmlFor/id 연결 (`scripts/add-input-labels.mjs --dry`로 잔여 확인). 주 결과 히어로엔 `role="status"` 1개(탭이 여럿이면 보이는 탭에 1개). 클릭 가능한 비버튼은 role+tabIndex+onKeyDown (CarCostClient.tsx:349 패턴).
- SVG gradient/filter id는 인스턴스별 고유화: `useId().replace(/[^a-zA-Z0-9_-]/g, '')` 접미사.
- 복사 버튼 토스트 리셋은 1500ms.

## 검증·배포
- 계산 로직 변경 시 node 검산(.mts) 필수 — 전후 비교, 경계값 포함. 법정 계산은 `tests/golden/*.test.mts`(손계산 기대값 + 근거 주석)에 고정하고 `scripts/build-tool-meta.mjs`의 `GOLDEN` 표에 연결(도구 페이지 '검산' 표시).
- 커밋 전 `npx tsc --noEmit && npm test && npm run build`. CI(`.github/workflows/ci.yml`)도 tsc·test·build를 돈다.
- 기계적 일괄 변경(코드모드 등) 커밋은 제목에 `[skip-lastmod]` — 안 붙이면 전 도구의 '최종 업데이트'·dateModified·sitemap lastmod가 그날로 바뀐다. 내용 변경과 섞지 말 것. 그 뒤 `node scripts/build-tool-meta.mjs --write`·`npm run gen:lastmod`.
- main 푸시 = Vercel 자동 배포(~2-5분). 라이브 검증: HTML이 한 줄이므로 `grep -o | wc -l` 사용(`grep -c` 금지), React 주석 마커(`<!-- -->`)가 동적 텍스트를 쪼갬, RSC 페이로드로 콘텐츠 2회+ 출현.
- 폰트는 layout `<head>` `<link>`(Google Fonts: IBM Plex Sans KR + DM Mono) — next/font 전환 금지.
