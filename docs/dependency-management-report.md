# GitHub Packages and Dependency Management Report

Repository: [jaimejang0122/awesome-calculator](https://github.com/jaimejang0122/awesome-calculator)  
Branch: `main`

## Implemented requirements

| Area | Implementation | Verification |
| --- | --- | --- |
| npm package | Scoped package `@jaimejang0122/awesome-calculator`, GitHub Packages registry, explicit package files, root `.npmrc`, and release-published workflow with tests and `packages: write`. | `npm pack --dry-run` listed 5 files. Local publish of 1.0.0 succeeded with the `legacy` dist-tag; release workflow [49094659177](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094659177) published 1.0.1. |
| Docker image | Dependency-free Node HTTP service, HTTP tests using `http.get`, Node 20 Alpine image, non-root `node` user, and GHCR workflow with health check before pushing latest, SHA, and release-tag labels. | Local Docker was unavailable, but [main run 49094653328](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653328) and [v1.0.1 run 49094653369](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653369) both built, passed `/health`, and pushed successfully. |
| Dependency updates | Weekly Monday 09:00 `Asia/Seoul` updates for npm, Docker, and GitHub Actions; minor/patch grouping. Patch and direct development-minor updates request squash auto-merge; major updates get `needs-review`. | Repository `allow_auto_merge` is `true`. Major-update workflow runs succeeded and labeled PRs, including [#10](https://github.com/jaimejang0122/awesome-calculator/pull/10) and [#15](https://github.com/jaimejang0122/awesome-calculator/pull/15). Dependabot preview deploys now skip because Dependabot cannot access `API_KEY`. |
| Security automation | npm audit Markdown report, job summary output, create/update of a `security-report` issue when findings exist, optional Snyk scan gated by `SNYK_TOKEN`, and CodeQL analysis. | Local audit on 2026-12-13 found 19 affected packages (1 critical, 18 moderate); workflow created [issue #12](https://github.com/jaimejang0122/awesome-calculator/issues/12). [Security scan 49094653363](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653363) and [CodeQL 49094653292](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653292) succeeded. Snyk was skipped because `SNYK_TOKEN` is not configured. |
| Validation | Jest tests, ESLint lint, build, and the Node 16/18/20 CI matrix. | 12 tests passed; `npm run lint` and `npm run build` passed. The [v1.0.1 CI matrix](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653259) succeeded. |

## Publication and release results

| Requested result | Verified value |
| --- | --- |
| GitHub Packages npm versions (`npm view ... versions`) | **Verified:** `["1.0.0", "1.0.1"]`. Dist-tags: `latest=1.0.1`, `legacy=1.0.0`. |
| Local npm publish of version 1.0.0 | **Success:** published locally from the 1.0.0 source snapshot with `npm publish --tag legacy`. The tag was necessary because 1.0.1 was already the latest published version. |
| npm publish workflow for release `v1.0.1` | **Success.** Workflow [49094659177](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094659177) published `@jaimejang0122/awesome-calculator@1.0.1`. |
| GHCR image tags | API verified `latest`, `v1.0.1`, and SHA tags `sha-1429946`, `sha-1d36cd5`, `sha-34d2977`, `sha-3a9a42c`, `sha-3e4c3a4`, `sha-ab0d64d`, `sha-b196631`, `sha-c564aea`, and `sha-cf564fe`. Current `latest` (`sha-b196631`) digest: `sha256:8262490c6db075092698c8d4a6fb6f1ccec7099f8844ac6f015fdc32f45480e3`. The v1.0.1 run also confirmed the `:v1.0.1` tag. |
| Docker publish workflow for `main` and `v1.0.1` | **Success.** Main [49094653328](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653328); tag [49094653369](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49094653369). |
| Automated `security-report` issue | **Created:** [#12](https://github.com/jaimejang0122/awesome-calculator/issues/12). |
| Repository auto-merge setting | **Enabled:** GitHub API returned `allow_auto_merge: true`. |
