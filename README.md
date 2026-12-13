# 어썸 계산기

## 배포 과제 제출 안내

| 구분 | 링크 및 확인 |
| --- | --- |
| 라이브 프런트엔드 | [계산기 화면](https://jaimejang0122.github.io/awesome-calculator/) |
| 라이브 API 헬스체크 | [Render API 상태](https://awesome-calculator-rub6.onrender.com/health) |
| PR 프리뷰 예시 | [PR #21](https://github.com/jaimejang0122/awesome-calculator/pull/21) |
| 배포 워크플로우 | [Pages](./.github/workflows/deploy-pages.yml), [Render](./.github/workflows/deploy-render.yml), [Uptime Monitor](./.github/workflows/uptime-monitor.yml) |
| 최근 Pages 배포 | [성공 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49105984075) |
| 최근 Render 배포 | [성공 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49106038029) |
| 롤백 테스트 | [실행 결과](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49103209423) — 의도된 실패로 종료되며 롤백 성공 |
| 최근 Uptime Monitor | [성공 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49105867484) |
| 배포 문서 | [전략 설계](./docs/deployment-strategy.md), [구현 보고서](./docs/deployment-report.md) |
| Feature Flag 코드 | [플래그 평가 모듈](./flags/), [플래그 정의](./config/flags.json) |
| 실험 로그·분석 | [이벤트 로그](./experiments/ab-test/events.jsonl), [분석 보고서](./experiments/ab-test/report.md) |
| 라이브 실험 집계 | [Render 이벤트 요약](https://awesome-calculator-rub6.onrender.com/events/summary) |
| Canary 설정 | [롤아웃 설정](./config/rollout.json), [Canary 워크플로우](./.github/workflows/canary-rollout.yml) |
| Canary 로그 | [정상 로그](./experiments/canary/2026-12-13-success.log), [자동 롤백 로그](./experiments/canary/2026-12-13-rollback.log) |
| Canary 실행 | [정상 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49105675573), [오류 주입·롤백 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49105740078) |
| Feature Flag 문서 | [운영 안내와 결과 링크](./docs/feature-flags.md) |
| 테스트 코드 | [단위 테스트](./test/), [Playwright E2E](./e2e/) |
| 커버리지 결과 | [최근 성공 CI 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49108692658) — 문장 95.35%, 분기 88.69%, 함수 98.57%, 줄 95.30% |
| TDD 기록 | [사이클별 RED/GREEN/REFACTOR 및 CI 기록](./docs/tdd-log.md), [PR #22](https://github.com/jaimejang0122/awesome-calculator/pull/22) |
| E2E 실행 | [워크플로우](./.github/workflows/e2e.yml), [정상 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49108692724), [의도된 실패와 스크린샷·추적 자료 아티팩트](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49108693898) |
| 레거시 라우팅 리팩터링 | [특성화 테스트와 커버리지 전후](./docs/legacy-refactoring.md) |
| Lean Startup 실험 | [페르소나](./experiments/lean/personas.json), [LLM 합성 피드백](./experiments/lean/usability/feedback.md), [사용성 요약](./experiments/lean/usability/summary.md), [Playwright 화면 캡처](./experiments/lean/usability/screenshots/), [A/B 계획](./experiments/lean/ab-test/plan.md), [14일 시뮬레이션 자료](./experiments/lean/ab-test/simulated-14d/), [시뮬레이션 보고서](./experiments/lean/ab-test/report.md), [실측 API 자료](./experiments/lean/ab-test/daily/), [실측 API 보고서](./experiments/lean/ab-test/report-live.md), [일일 수집 워크플로우](./.github/workflows/lean-daily-metrics.yml), [일일 실측 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49111620412), [7일 분석·리포트 워크플로우](./.github/workflows/lean-weekly-report.yml), [첫 리포트 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49112107408), [의사결정](./experiments/lean/decision.md) |
| Lean 실험 이슈·Projects | [사용성 가설 #24](https://github.com/jaimejang0122/awesome-calculator/issues/24), [A/B 실험 #27](https://github.com/jaimejang0122/awesome-calculator/issues/27), [접근성 후속 후보 #26](https://github.com/jaimejang0122/awesome-calculator/issues/26), [계산 기록 후속 후보 #25](https://github.com/jaimejang0122/awesome-calculator/issues/25), [실험 리포트 #29](https://github.com/jaimejang0122/awesome-calculator/issues/29), [Lean 실험 보드](https://github.com/users/jaimejang0122/projects/4) |

Render 무료 플랜이라 첫 접속 시 30~60초 걸릴 수 있습니다.

제출일(2026-12-13) 기준: 2주 A/B 결과는 동일 페르소나·동일 플래그 코드로 생성한 14일 시뮬레이션이며, 실제 운영 수집은 2026-12-13부터 lean-daily-metrics 워크플로우로 진행 중

일일 자료는 실제 Render API 응답이지만 자동화된 합성 페르소나가 만든 요청이므로 실제 사용자 행동 지표가 아닙니다.

기본 산술 연산을 제공하는 JavaScript 계산기 라이브러리이자 가벼운 HTTP 서비스입니다.

[![Pages 배포](https://github.com/jaimejang0122/awesome-calculator/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/jaimejang0122/awesome-calculator/actions/workflows/deploy-pages.yml)
[![Render 배포](https://github.com/jaimejang0122/awesome-calculator/actions/workflows/deploy-render.yml/badge.svg)](https://github.com/jaimejang0122/awesome-calculator/actions/workflows/deploy-render.yml)

## 라이브 서비스

- 계산기 화면: [https://jaimejang0122.github.io/awesome-calculator/](https://jaimejang0122.github.io/awesome-calculator/)
- API 상태: [https://awesome-calculator-rub6.onrender.com/health](https://awesome-calculator-rub6.onrender.com/health)

API 연결과 Render 자동 배포를 사용하려면 저장소 Actions 변수 `API_BASE_URL`, `RENDER_URL`에
Render 서비스의 기본 주소를 각각 등록하고, 비밀 값 `RENDER_DEPLOY_HOOK`에 Render 배포
훅 주소를 등록하세요. 배포 훅 주소는 코드나 보고서에 공개하지 마세요.

## npm 패키지 설치

이 패키지는 GitHub Packages에 게시됩니다. 패키지 읽기 권한이 있는 GitHub 토큰으로
인증한 다음 설치하세요.

```bash
npm install @jaimejang0122/awesome-calculator
```

저장소의 `.npmrc`는 `@jaimejang0122` 범위를 GitHub Packages에 연결합니다.

## 계산기 사용

```js
const Calculator = require('@jaimejang0122/awesome-calculator');

const calculator = new Calculator();
console.log(calculator.add(2, 3)); // 5
console.log(calculator.divide(10, 2)); // 5
```

계산기는 `add`, `subtract`, `multiply`, `divide` 연산을 지원합니다. 0으로 나누면
오류가 발생합니다.

## HTTP 서비스 실행

```bash
node server.js
```

서비스는 기본적으로 3000번 포트에서 수신합니다. 다른 포트를 사용하려면 `PORT`를
설정하세요.

- `GET /health`는 상태, 버전, 커밋 정보를 JSON으로 반환합니다.
- `GET /calc?op=add&a=2&b=3`은 `{"result":5}`를 반환합니다. 지원 연산은
  `add`, `subtract`, `multiply`, `divide`이며 `power`는 베타 등급 또는 허용 사용자에게
  제공됩니다.
- `GET /flags?userId=...&tier=...`는 사용자의 플래그와 실험 variant를 반환합니다.
- `POST /events`는 실험 노출·전환 이벤트를 기록하고, `GET /events/summary`는
  메모리에 기록된 variant별 집계를 반환합니다.
- `GET /todos`, `POST /todos`, `GET|PATCH|DELETE /todos/:id`,
  `POST /todos/:id/toggle`은 메모리 기반 할 일 목록을 관리합니다.
- 브라우저 요청을 위해 CORS를 허용하며, 사전 요청 `OPTIONS`에 응답합니다.

Docker에서 실행하려면 다음 명령을 사용하세요.

```bash
docker build -t awesome-calculator .
docker run --rm -p 3000:3000 awesome-calculator
```

이미지는 `main` 브랜치에 push하거나 버전 태그를 push할 때
`ghcr.io/jaimejang0122/awesome-calculator`에 게시됩니다.

## 개발

```bash
npm ci
npm test
npm run test:coverage
npx playwright test
npm run lint
```

Jest 커버리지에는 서버 측 코드만 포함하며 브라우저 전용 `web/`은 Playwright E2E로
검증합니다. 전체 문장·분기·함수·줄 커버리지 최소 기준은 각각 80%입니다.

기여 방법은 [CONTRIBUTING.md](CONTRIBUTING.md)를, 패키지·컨테이너·Dependabot·보안
자동화의 자세한 내용은 [docs/dependency-management-report.md](docs/dependency-management-report.md)를
참고하세요. 컨테이너 배포 설계와 구현 결과는
[docs/deployment-strategy.md](docs/deployment-strategy.md) 및
[docs/deployment-report.md](docs/deployment-report.md)에서, 플래그 평가·A/B 실험·Canary
운영 방법은 [docs/feature-flags.md](docs/feature-flags.md)에서 확인할 수 있습니다.

## 라이선스

이 프로젝트는 MIT 라이선스를 따릅니다. 자세한 내용은 [LICENSE](LICENSE)를 확인하세요.
