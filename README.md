# test2

개발 테스트: 반복해서 주사위를 돌리는 웹사이트 (Vite + TypeScript)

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
- `src/main.ts`: 버튼 동작과 화면 갱신, 반복 간격(`REPEAT_INTERVAL_MS`)
- `src/dice.ts`: 주사위 값 계산
- `src/style.css`: 스타일
