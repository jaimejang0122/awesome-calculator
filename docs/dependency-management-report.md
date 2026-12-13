# GitHub Packages and Dependency Management Report

Repository: [jaimejang0122/awesome-calculator](https://github.com/jaimejang0122/awesome-calculator)  
Branch: `main`

## Implemented requirements

| Area | Implementation | Verification |
| --- | --- | --- |
| npm package | Scoped package `@jaimejang0122/awesome-calculator`, GitHub Packages registry, explicit package files, root `.npmrc`, and release-published workflow with tests and `packages: write`. | `npm pack --dry-run` listed 5 files. Release workflow [49094659177](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094659177) successfully published 1.0.1. The requested local 1.0.0 publish was denied with HTTP 403 because the authenticated token lacks package write scope. |
| Docker image | Dependency-free Node HTTP service, HTTP tests using `http.get`, Node 20 Alpine image, non-root `node` user, and GHCR workflow with health check before pushing latest, SHA, and release-tag labels. | Local Docker was unavailable, but [main run 49094653328](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653328) and [v1.0.1 run 49094653369](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653369) both built, passed `/health`, and pushed successfully. |
| Dependency updates | Weekly Monday 09:00 `Asia/Seoul` updates for npm, Docker, and GitHub Actions; minor/patch grouping. Patch and direct development-minor updates request squash auto-merge; major updates get `needs-review`. | Repository `allow_auto_merge` is `true`. Major-update workflow runs succeeded and labeled PRs, including [#10](https://github.com/jaimejang0122/awesome-calculator/pull/10) and [#15](https://github.com/jaimejang0122/awesome-calculator/pull/15). Dependabot preview deploys now skip because Dependabot cannot access `API_KEY`. |
| Security automation | npm audit Markdown report, job summary output, create/update of a `security-report` issue when findings exist, optional Snyk scan gated by `SNYK_TOKEN`, and CodeQL analysis. | Local audit on 2026-12-13 found 19 affected packages (1 critical, 18 moderate); workflow created [issue #12](https://github.com/jaimejang0122/awesome-calculator/issues/12). [Security scan 49094653363](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653363) and [CodeQL 49094653292](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653292) succeeded. Snyk was skipped because `SNYK_TOKEN` is not configured. |
| Validation | Jest tests, ESLint lint, build, and the Node 16/18/20 CI matrix. | 12 tests passed; `npm run lint` and `npm run build` passed. The [v1.0.1 CI matrix](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653259) succeeded. |

## Publication and release results

| Requested result | Verified value |
| --- | --- |
| GitHub Packages npm versions (`npm view ... versions`) | **Not listable with the current token.** The `npm view` request returned HTTP 403 (`token provided does not match expected scopes`); the successful publish log confirms 1.0.1. |
| Local npm publish of version 1.0.0 | **Failed / not published.** HTTP 403; the current GitHub CLI token does not have `write:packages`. |
| npm publish workflow for release `v1.0.1` | **Success.** Workflow [49094659177](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094659177) published `@jaimejang0122/awesome-calculator@1.0.1`. |
| GHCR image tags | `ghcr.io/jaimejang0122/awesome-calculator:latest`, `:sha-3a9a42c`, and `:v1.0.1` were pushed by the tagged run; all reported digest `sha256:c58c028402fa6835c8a4805bcf82cc3434c0bfac156d430b80f7c7e0a2651b6f`. |
| Docker publish workflow for `main` and `v1.0.1` | **Success.** Main [49094653328](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653328); tag [49094653369](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653369). |
| Automated `security-report` issue | **Created:** [#12](https://github.com/jaimejang0122/awesome-calculator/issues/12). |
| Repository auto-merge setting | **Enabled:** GitHub API returned `allow_auto_merge: true`. |
