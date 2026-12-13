# 배포 과제 구현 결과

| 항목 | 구현 내용 | 관련 파일·워크플로우 | 라이브 URL | 확인 결과 |
| --- | --- | --- | --- | --- |
| 1. 계산기 화면과 API | 정적 계산기, CORS, 버전·커밋 상태 응답 | `web/`, `server.js`, `test/server.test.js` | [계산기](https://jaimejang0122.github.io/awesome-calculator/), API: `RENDER_URL` 설정 후 기입 | 실행 후 기입: 화면·계산·상태 응답 |
| 2. 자동 배포와 모니터링 | Pages 프리뷰, GHCR/Render 배포·롤백, 서비스 장애 이슈 관리 | `.github/workflows/deploy-pages.yml`, `.github/workflows/docker-publish.yml`, `.github/workflows/deploy-render.yml`, `.github/workflows/uptime-monitor.yml` | [Pages](https://jaimejang0122.github.io/awesome-calculator/), API: `RENDER_URL` 설정 후 기입 | 실행 후 기입: 워크플로우·헬스체크·롤백 |
| 3. 배포 전략과 보고 | 환경·태그·배포 전략 및 Mermaid 파이프라인 문서화 | `docs/deployment-strategy.md`, `docs/deployment-report.md`, `README.md` | 해당 없음 | 실행 후 기입: 문서 및 배지 확인 |

## 배포 확인 기록

- Pages 워크플로우: 실행 후 기입
- Render 배포와 헬스체크: 실행 후 기입
- 모니터링 및 복구: 실행 후 기입
- 최종 라이브 상태: 실행 후 기입
