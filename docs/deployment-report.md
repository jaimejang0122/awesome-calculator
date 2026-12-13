# 배포 과제 구현 결과

| 항목 | 구현 내용 | 관련 파일·워크플로우 | 라이브 URL | 확인 결과 |
| --- | --- | --- | --- | --- |
| 1. 계산기 화면과 API | 정적 계산기, CORS, 버전·커밋 상태 응답 | `web/`, `server.js`, `test/server.test.js` | [계산기](https://jaimejang0122.github.io/awesome-calculator/), API: `RENDER_URL` 등록 후 확인 | Pages 화면 HTTP 200 확인. 테스트 14개 통과. `API_BASE_URL` 미등록으로 API 연결은 대기 중 |
| 2. 자동 배포와 모니터링 | Pages 프리뷰, GHCR/Render 배포·롤백, 서비스 장애 이슈 관리 | `.github/workflows/deploy-pages.yml`, `.github/workflows/docker-publish.yml`, `.github/workflows/deploy-render.yml`, `.github/workflows/uptime-monitor.yml` | [Pages](https://jaimejang0122.github.io/awesome-calculator/), API: `RENDER_URL` 등록 후 확인 | Pages 배포 성공. Docker 게시 성공. Render 실행은 `RENDER_DEPLOY_HOOK` 미등록 알림 후 정상 건너뜀 |
| 3. 배포 전략과 보고 | 환경·태그·배포 전략 및 Mermaid 파이프라인 문서화 | `docs/deployment-strategy.md`, `docs/deployment-report.md`, `README.md` | 해당 없음 | 문서 작성 완료. README 배지와 서비스 주소 자리 확인 |

## 배포 확인 기록

- Pages 배포: [워크플로우 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49097343201) 성공, GitHub Pages 소스를 `gh-pages` 브랜치 `/`로 설정
- GHCR 게시: [Docker Publish 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49097343325) 성공
- Render 배포: [워크플로우 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49097398036)에서 비밀 값 미등록을 알리고 배포를 건너뜀
- Pages 응답: HTTP 200, 제목 `어썸 계산기`
- Render 헬스체크와 자동 롤백: `RENDER_URL` 및 `RENDER_DEPLOY_HOOK` 등록 후 확인
