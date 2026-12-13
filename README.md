# 어썸 계산기

## 배포 과제 제출 안내

| 구분 | 링크 및 확인 |
| --- | --- |
| 라이브 프런트엔드 | [계산기 화면](https://jaimejang0122.github.io/awesome-calculator/) |
| 라이브 API 헬스체크 | [Render API 상태](https://awesome-calculator-rub6.onrender.com/health) |
| PR 프리뷰 예시 | [PR #21](https://github.com/jaimejang0122/awesome-calculator/pull/21) |
| 배포 워크플로우 | [Pages](./.github/workflows/deploy-pages.yml), [Render](./.github/workflows/deploy-render.yml), [Uptime Monitor](./.github/workflows/uptime-monitor.yml) |
| 최근 Pages 배포 | [성공 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49104142700) |
| 최근 Render 배포 | [성공 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49104192993) |
| 롤백 테스트 | [실행 결과](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49103209423) — 의도된 실패로 종료되며 롤백 성공 |
| 최근 Uptime Monitor | [성공 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49103750183) |
| 배포 문서 | [전략 설계](./docs/deployment-strategy.md), [구현 보고서](./docs/deployment-report.md) |

Render 무료 플랜이라 첫 접속 시 30~60초 걸릴 수 있습니다.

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
  `add`, `subtract`, `multiply`, `divide`입니다.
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
npm run lint
```

기여 방법은 [CONTRIBUTING.md](CONTRIBUTING.md)를, 패키지·컨테이너·Dependabot·보안
자동화의 자세한 내용은 [docs/dependency-management-report.md](docs/dependency-management-report.md)를
참고하세요. 컨테이너 배포 설계와 구현 결과는
[docs/deployment-strategy.md](docs/deployment-strategy.md) 및
[docs/deployment-report.md](docs/deployment-report.md)에서 확인할 수 있습니다.

## 라이선스

이 프로젝트는 MIT 라이선스를 따릅니다. 자세한 내용은 [LICENSE](LICENSE)를 확인하세요.
