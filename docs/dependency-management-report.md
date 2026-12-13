# GitHub Packages and Dependency Management Report

Repository: [jaimejang0122/awesome-calculator](https://github.com/jaimejang0122/awesome-calculator)  
Branch: `main`

## Implemented requirements

| Area | Implementation | Verification |
| --- | --- | --- |
| npm package | Scoped package `@jaimejang0122/awesome-calculator`, version 1.0.0; repository metadata, GitHub Packages registry, explicit package files, root `.npmrc`, and release-published workflow with tests and `packages: write`. | `npm pack --dry-run` listed the expected 5 files. GitHub release publish result: pending. |
| Docker image | Dependency-free Node HTTP service, HTTP tests using `http.get`, Node 20 Alpine image, non-root `node` user, and GHCR workflow with health check before pushing latest, SHA, and release-tag labels. | Local tests pass. Docker is not installed on the development machine; GitHub workflow result: pending. |
| Dependency updates | Weekly Monday 09:00 `Asia/Seoul` updates for npm, Docker, and GitHub Actions; minor/patch grouping. Dependabot patch and development-minor updates are queued for squash auto-merge; major updates receive `needs-review`. | YAML syntax checked. Repository auto-merge setting and a Dependabot PR merge have not yet been verified. |
| Security automation | npm audit Markdown report, summary output, create/update of a `security-report` issue when findings exist, optional Snyk scan gated by `SNYK_TOKEN`, and CodeQL analysis. | Local audit on 2026-12-13 reported 19 affected packages (1 critical, 18 moderate). Workflow-generated issue and CodeQL run: pending. |
| Validation | Jest tests and ESLint lint. | `npm test -- --runInBand` and `npm run lint` passed after adding the HTTP service tests. |

## Publication and release results

Fill these results only after verifying the corresponding remote command or
GitHub Actions run:

| Requested result | Verified value |
| --- | --- |
| GitHub Packages npm versions (`npm view ... versions`) | Pending |
| Local npm publish of version 1.0.0 | Pending |
| npm publish workflow for release `v1.0.1` | Pending |
| GHCR image tags | Pending |
| Docker publish workflow for `main` and `v1.0.1` | Pending |
| Automated `security-report` issue | Pending |
| Repository auto-merge setting | Pending |
