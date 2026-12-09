# 공유 미리보기 이미지 글꼴

도구별 공유 이미지(`app/og/tools/[cat]/[slug]`, 그림은 `lib/toolOgCard.ts`)를 빌드 때 그리고, 결과 미리보기 그림(`app/og/r/[cat]/[slug]`, 그림은 `lib/resultOgCard.ts`)을 요청 때 그리는 데 쓴다 — 결과 그림 함수에는 `next.config.ts` `outputFileTracingIncludes`로 이 폴더를 싣는다. 사이트 화면 글꼴은 Google Fonts(`app/layout.tsx`)이고, 이 폴더는 배포 화면에 나가지 않는다.

| 파일 | 출처 | 라이선스 |
| --- | --- | --- |
| `IBMPlexSansKR-Medium.woff`, `IBMPlexSansKR-Bold.woff` | npm `@ibm/plex-sans-kr` 1.1.0 `fonts/complete/woff/hinted` (고치지 않은 원본) | SIL OFL 1.1 — `OFL-IBMPlexSansKR.txt` |
| `DMMono-latin-500.woff` | npm `@fontsource/dm-mono` 5.3.0 `files/dm-mono-latin-500-normal.woff` | SIL OFL 1.1 — `OFL-DMMono.txt` |
| `NotoSansKR-fallback-*.ttf` | Google Fonts Noto Sans KR — Plex에 없는 글자만 담은 부분 글꼴(`scripts/build-og-fonts.mts`가 만든다) | SIL OFL 1.1 — `OFL-NotoSansKR.txt` |
| `NotoSansEgyptianHieroglyphs-subset.ttf` | Google Fonts Noto Sans Egyptian Hieroglyphs(2.002) — 상형문자 이름 변환기가 그리는 기호(`HIERO_GLYPHS`)만 담은 부분 글꼴(`scripts/build-og-fonts.mts`가 만든다). 결과 카드의 큰 값에만 쓴다 | SIL OFL 1.1 — `OFL-NotoSansEgyptianHieroglyphs.txt` |

이미지 생성기(Satori)는 TTF·OTF·WOFF만 읽는다(WOFF2 불가). 도구 이름·설명에 Plex에 없는 글자가 새로 들어가면 `tests/og-tool-images.test.mts`가, 결과 카드에 들어가면 `tests/share-preview.test.mts`가 실패한다 → (결과 카드 글자는 스크립트의 보충 글자에 더한 뒤) `npx tsx scripts/build-og-fonts.mts`. 상형문자 이름 변환기의 기호를 바꾸면 `tests/hieroglyph.test.mts`가 실패한다 → 같은 스크립트로 부분 글꼴을 다시 만든다.
