# 배포 과제 구현 결과

| 항목 | 구현 내용 | 관련 파일·워크플로우 | 라이브 URL | 확인 결과 |
| --- | --- | --- | --- | --- |
| 1. 계산기 화면과 API | 정적 계산기, CORS, 버전·커밋 상태 응답 | `web/`, `server.js`, `test/server.test.js` | [계산기](https://jaimejang0122.github.io/awesome-calculator/), [API 상태](https://awesome-calculator-rub6.onrender.com/health) | 브라우저에서 17 + 25 = 42 확인. API 상태 정상, 버전 `1.0.1`, 커밋 `5dd8214`. 테스트 14개 통과 |
| 2. 자동 배포와 모니터링 | Pages 프리뷰, GHCR/Render 배포·롤백, 서비스 장애 이슈 관리 | `.github/workflows/deploy-pages.yml`, `.github/workflows/docker-publish.yml`, `.github/workflows/deploy-render.yml`, `.github/workflows/uptime-monitor.yml` | [Pages](https://jaimejang0122.github.io/awesome-calculator/), [API](https://awesome-calculator-rub6.onrender.com/health) | Pages·GHCR·Render 정상 배포 성공. 의도적 실패 실행에서 롤백 성공 후 워크플로우 실패 표시. 모니터링 정상 |
| 3. 배포 전략과 보고 | 환경·태그·배포 전략 및 Mermaid 파이프라인 문서화 | `docs/deployment-strategy.md`, `docs/deployment-report.md`, `README.md` | [PR 프리뷰](https://jaimejang0122.github.io/awesome-calculator/pr-preview/pr-21/) | 전략 문서·배포 보고서 작성. [PR #21](https://github.com/jaimejang0122/awesome-calculator/pull/21) 프리뷰 HTTP 200 및 코멘트 URL 확인 후 병합 |

## 배포 확인 기록

- Pages 배포: [워크플로우 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49097736679) 성공, GitHub Pages 소스를 `gh-pages` 브랜치 `/`로 설정
- Pages 빌드: [GitHub Pages 빌드 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49102897929) 성공
- GHCR 게시: [Docker Publish 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49103061409) 성공
- Render 정상 배포: [워크플로우 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49103113445) 성공, 헬스 응답 커밋 일치
- PR 병합 후 배포: [워크플로우 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49104000695) 성공, 최종 헬스 응답 커밋 `23582d8`
- 실패·롤백 검증: [시뮬레이션 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49103209423)에서 예상한 커밋 불일치 후 롤백 성공. 의도한 검증 실패로 워크플로우는 실패 상태
- 모니터링: [Uptime Monitor 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49103750183) 성공, 응답 시간 0.192522초
- Pages 응답: HTTP 200, 제목 `어썸 계산기`; 브라우저 계산·API 연결 확인
- PR 프리뷰: [PR #21 프리뷰](https://jaimejang0122.github.io/awesome-calculator/pr-preview/pr-21/) HTTP 200, 액션이 PR 코멘트에 URL을 남김. PR 병합 후 프리뷰 경로가 삭제되어 HTTP 404 확인
- PR 병합: [PR #21](https://github.com/jaimejang0122/awesome-calculator/pull/21) 병합 완료
