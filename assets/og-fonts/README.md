# 공유 미리보기 이미지 글꼴

도구별 공유 이미지(`app/og/tools/[cat]/[slug]`, 그림은 `lib/toolOgCard.ts`)를 빌드 때 그리는 데만 쓴다. 사이트 화면 글꼴은 Google Fonts(`app/layout.tsx`)이고, 이 폴더는 배포 화면에 나가지 않는다.

| 파일 | 출처 | 라이선스 |
| --- | --- | --- |
| `IBMPlexSansKR-Medium.woff`, `IBMPlexSansKR-Bold.woff` | npm `@ibm/plex-sans-kr` 1.1.0 `fonts/complete/woff/hinted` (고치지 않은 원본) | SIL OFL 1.1 — `OFL-IBMPlexSansKR.txt` |
| `DMMono-latin-500.woff` | npm `@fontsource/dm-mono` 5.3.0 `files/dm-mono-latin-500-normal.woff` | SIL OFL 1.1 — `OFL-DMMono.txt` |
| `NotoSansKR-fallback-*.ttf` | Google Fonts Noto Sans KR — Plex에 없는 글자만 담은 부분 글꼴(`scripts/build-og-fonts.mts`가 만든다) | SIL OFL 1.1 — `OFL-NotoSansKR.txt` |

이미지 생성기(Satori)는 TTF·OTF·WOFF만 읽는다(WOFF2 불가). 도구 이름·설명에 Plex에 없는 글자가 새로 들어가면 `tests/og-tool-images.test.mts`가 실패한다 → `npx tsx scripts/build-og-fonts.mts`.
