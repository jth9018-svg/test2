# test2

개발 테스트: 주사위를 굴려 말을 움직이는 보드게임 웹사이트 (Vite + TypeScript)

- 회색 판 둘레에 변마다 블럭 11개와 노란 꼭지점 4개, 모두 48칸. 남동쪽 꼭지점(start)에서 시계 방향으로 이동
- 1~4인 버튼을 누를 때마다 12지신 말의 동물과 색을 새로 뽑아 처음부터 시작
- 주사위 1~3개의 합계만큼 말이 움직이고 다음 사람으로 차례가 넘어감
- 초기화 버튼은 기록, 말 위치, 차례를 처음으로 되돌림 (말의 동물과 색은 유지)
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
- `src/main.ts`: 버튼 동작과 화면 갱신, 말 이동 속도(`STEP_MS`)
- `src/board.ts`: 칸 배치와 한 칸에 여러 말이 서는 자리
- `src/game.ts`: 말 뽑기와 이동 규칙
- `src/zodiac.ts`: 12지신 말 조각(입체를 한 번 계산해 그림으로 저장)
- `src/motion.ts`: 주사위가 튀어 오르고 굴러가 멈추는 경로 계산
- `src/scene.ts`: 회색 판, 칸, 주사위, 말을 2.5D로 그리기 (canvas)
- `src/dice.ts`: 주사위 값 계산
- `src/color.ts`: 주사위 색과 눈금 색 선택
- `src/history.ts`: 기록 보관(최대 10개)과 합계·평균·곱 계산
- `src/excel.ts`: 엑셀 파일 만들기
- `src/style.css`: 스타일

## 배포

`main`에 머지되면 `.github/workflows/deploy.yml`이 테스트와 빌드를 거쳐 GitHub Pages에 배포합니다. 처음 한 번은 저장소 Settings → Pages에서 Source를 "GitHub Actions"로 바꿔야 합니다.
