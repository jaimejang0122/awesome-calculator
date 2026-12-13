# GitHub Packages 및 의존성 관리 보고서

저장소: [jaimejang0122/awesome-calculator](https://github.com/jaimejang0122/awesome-calculator)
브랜치: `main`

## 구현 항목

| 항목 | 구현 내용 | 검증 결과 |
| --- | --- | --- |
| npm 패키지 | `@jaimejang0122/awesome-calculator` 범위 패키지, GitHub Packages 레지스트리, 명시적 패키지 파일, 루트 `.npmrc`, 테스트 및 `packages: write` 권한이 포함된 릴리스 게시 workflow. | `npm pack --dry-run`에서 파일 5개를 확인했습니다. 1.0.0은 `legacy` dist-tag으로 로컬 게시했고, 릴리스 workflow [49094659177](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094659177)가 1.0.1을 게시했습니다. |
| Docker 이미지 | 외부 의존성이 없는 Node HTTP 서비스, `http.get`을 이용한 HTTP 테스트, Node 20 Alpine 이미지, 비루트 `node` 사용자, 게시 전에 health check를 수행하고 latest·SHA·릴리스 태그로 GHCR에 push하는 workflow. | 개발 환경에는 Docker가 없지만 [main 실행 49094653328](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653328)과 [v1.0.1 실행 49094653369](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653369)에서 빌드, `/health` 확인, 게시가 모두 성공했습니다. |
| 의존성 업데이트 | npm, Docker, GitHub Actions 업데이트를 매주 월요일 `Asia/Seoul` 09:00에 수행하고 minor/patch 업데이트를 그룹화합니다. patch 및 직접 개발 의존성 minor 업데이트는 squash auto-merge를 요청하고 major 업데이트에는 `needs-review`를 추가합니다. | 저장소의 `allow_auto_merge`가 `true`입니다. major 업데이트 workflow가 성공했고 [#10](https://github.com/jaimejang0122/awesome-calculator/pull/10), [#15](https://github.com/jaimejang0122/awesome-calculator/pull/15) 등에 라벨을 추가했습니다. Dependabot은 `API_KEY`에 접근할 수 없어 해당 PR의 preview 배포를 건너뜁니다. |
| 보안 자동화 | npm audit Markdown 보고서와 job 요약 출력, 취약점 발견 시 `security-report` 이슈 생성/갱신, `SNYK_TOKEN`이 있을 때만 수행하는 Snyk 검사, CodeQL 분석. | 2026-12-13 로컬 audit에서 영향받는 패키지 19개(심각 1개, 보통 18개)를 확인했고, workflow가 [이슈 #12](https://github.com/jaimejang0122/awesome-calculator/issues/12)를 생성했습니다. [보안 검사 49094653363](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653363)과 [CodeQL 49094653292](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653292)가 성공했습니다. `SNYK_TOKEN`이 설정되지 않아 Snyk는 건너뛰었습니다. |
| 검증 | Jest 테스트, ESLint lint, 빌드, Node 16/18/20 CI matrix. | 테스트 12개, `npm run lint`, `npm run build`가 통과했습니다. [v1.0.1 CI matrix](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653259)가 성공했습니다. |

## 게시 및 릴리스 결과

| 요청 결과 | 확인된 내용 |
| --- | --- |
| GitHub Packages npm 버전(`npm view ... versions`) | **확인:** `["1.0.0", "1.0.1"]`. dist-tag은 `latest=1.0.1`, `legacy=1.0.0`입니다. |
| 1.0.0 로컬 npm 게시 | **성공:** 1.0.0 소스 스냅샷을 `npm publish --tag legacy`로 로컬 게시했습니다. 1.0.1이 이미 최신 버전이어서 이 태그를 사용했습니다. |
| `v1.0.1` 릴리스의 npm publish workflow | **성공.** workflow [49094659177](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094659177)가 `@jaimejang0122/awesome-calculator@1.0.1`을 게시했습니다. |
| GHCR 이미지 태그 | GHCR API에서 `latest`, `v1.0.1` 및 SHA 태그 `sha-1429946`, `sha-1d36cd5`, `sha-34d2977`, `sha-3a9a42c`, `sha-3e4c3a4`, `sha-ab0d64d`, `sha-b196631`, `sha-534b7ea`, `sha-c564aea`, `sha-cf564fe`를 확인했습니다. main push는 현재 짧은 SHA 태그도 추가하고 `latest`를 갱신합니다. 태그 push에서 `:v1.0.1` 게시도 확인했습니다. |
| `main` 및 `v1.0.1` Docker 게시 workflow | **성공.** main [49094653328](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653328), 태그 [49094653369](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653369). |
| 자동 생성된 `security-report` 이슈 | **생성됨:** [#12](https://github.com/jaimejang0122/awesome-calculator/issues/12). |
| 저장소 auto-merge 설정 | **활성화됨:** GitHub API에서 `allow_auto_merge: true`를 반환했습니다. |
