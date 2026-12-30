# test2

개발 테스트: 반복해서 주사위를 돌리는 웹사이트 (Vite + TypeScript)

- 주사위 1~3개를 한 번에 돌리거나 멈추면 0.6초 뒤 다시 돌리는 반복 모드
- 회색 판 위에서 주사위가 굴러가는 2.5D 모션 (기기에서 '동작 줄이기'를 켜면 모션 없이 결과만 표시)
- 주사위를 추가할 때마다 임의의 색과 대비되는 눈금 색 적용
- 최근 10개 기록 표시, 엑셀(.xlsx)로 내보내기 (새로고침하면 기록은 초기화)

## 시작하기

Node.js 22.12 이상이 필요합니다.

```bash
npm install
npm run dev
```

터미널에 나오는 주소(기본값 http://localhost:5173)를 브라우저에서 엽니다.

## 명령어

| 명령어 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 실행 |
| `npm test` | 테스트 실행 |
| `npm run build` | 타입 검사 후 `dist/`에 배포용 파일 생성 |
| `npm run preview` | 빌드 결과 미리보기 |

## 구조

- `index.html`: 화면 뼈대
- `src/main.ts`: 버튼 동작과 화면 갱신, 반복 간격(`REPEAT_PAUSE_MS`)
- `src/motion.ts`: 주사위가 튀어 오르고 굴러가 멈추는 경로 계산
- `src/scene.ts`: 회색 판과 주사위를 2.5D로 그리기 (canvas)
- `src/dice.ts`: 주사위 값 계산
- `src/color.ts`: 주사위 색과 눈금 색 선택
- `src/history.ts`: 기록 보관(최대 10개)과 합계·평균·곱 계산
- `src/excel.ts`: 엑셀 파일 만들기
- `src/style.css`: 스타일

## 배포

`main`에 머지되면 `.github/workflows/deploy.yml`이 테스트와 빌드를 거쳐 GitHub Pages에 배포합니다. 처음 한 번은 저장소 Settings → Pages에서 Source를 "GitHub Actions"로 바꿔야 합니다.
