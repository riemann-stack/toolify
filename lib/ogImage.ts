/* lib/ogImage.ts — 공유 미리보기 이미지(app/opengraph-image.png)의 주소·크기·설명.
   scripts/build-og-image.mts 가 이미지와 함께 만든다(손으로 고치지 않기). ?v= 는 이미지 내용 해시 앞 10자 —
   그림이 바뀔 때만 주소가 바뀌어 카카오톡·페이스북 등이 예전 이미지를 계속 보여 주지 않게 한다. */
export const OG_IMAGE = {
  url: '/opengraph-image.png?v=9d06f3e967',
  width: 1200,
  height: 630,
  alt: 'Youtil — 모든 계산, 한 곳에서. 평수·BMI·더치페이 결과가 적힌 계산 영수증',
} as const
