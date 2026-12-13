# 기능 플래그 운영 안내

## 플래그 목록과 수명 주기

| 이름 | 유형 | 기본값·대상 | 생성일 | 제거 예정일 | 토글 방법 |
| --- | --- | --- | --- | --- | --- |
| `calcHistory` | release | 기본 켜짐, 롤아웃 100% | 2026-12-13 | 2027-03-31 | `FEATURE_CALC_HISTORY=true/false` |
| `powerOperation` | permission | 기본 꺼짐, 베타 등급 또는 허용 사용자만 | 2026-12-13 | 2027-06-30 | `FEATURE_POWER_OPERATION=true/false` 또는 대상 규칙 |
| `maintenanceBanner` | ops | 기본 꺼짐 | 2026-12-13 | 2027-12-31 | `FEATURE_MAINTENANCE_BANNER=true/false` |
| `resultStyleExperiment` | experiment | 기본 켜짐, control/treatment 50:50 | 2026-12-13 | 2027-03-31 | `FEATURE_RESULT_STYLE_EXPERIMENT=true/false` |

플래그의 설명, 담당자, 롤아웃 비율과 대상 규칙은
[`config/flags.json`](../config/flags.json)에 정의되어 있습니다. `powerOperation`은
`beta` 등급 또는 허용 목록의 `power-tester` 사용자에게 제공됩니다.

## 평가 우선순위

```mermaid
flowchart TD
    A[플래그 요청] --> B{FEATURE 이름 환경 변수 지정?}
    B -->|예| C[환경 변수 true 또는 false]
    B -->|아니요| D{대상 규칙 설정?}
    D -->|예| E[대상 일치 여부]
    D -->|아니요| F{롤아웃 비율 설정?}
    F -->|예| G[userId와 플래그 해시 버킷 비교]
    F -->|아니요| H[기본값]
    C --> I[활성 여부]
    E --> I
    G --> I
    H --> I
    I --> J{실험 플래그인가?}
    J -->|예| K[별도 해시로 variant 할당]
```

대상 규칙이 설정된 플래그는 일치하는 사용자만 활성화됩니다. 롤아웃과 실험 배정은
사용자 ID를 해시해 결정하므로 동일 사용자는 재방문해도 같은 그룹에 남습니다.

## 환경 변수 설정

로컬에서는 실행 전에 변수를 지정합니다.

```bash
FEATURE_CALC_HISTORY=false FEATURE_MAINTENANCE_BANNER=true node server.js
```

Render에서는 서비스의 환경 변수 설정에 `FEATURE_CALC_HISTORY`,
`FEATURE_POWER_OPERATION`, `FEATURE_MAINTENANCE_BANNER` 또는
`FEATURE_RESULT_STYLE_EXPERIMENT`를 `true`나 `false`로 등록합니다. 설정하지 않은
플래그는 대상 규칙, 롤아웃 비율, 기본값 순서로 평가됩니다. 운영 장애 시
`FEATURE_MAINTENANCE_BANNER=true`로 점검 배너를 켤 수 있습니다.

`GET /flags?userId=...&tier=...`는 사용자의 플래그와 실험 variant를 반환합니다.
`GET /events/summary`에서는 메모리에 기록된 실험 노출 수, 전환 수와 전환율을
확인할 수 있습니다.

## 결과 스타일 A/B 실험

- 가설: 결과를 크게 강조하고 복사 기능을 제공하면 기본 결과 표시보다 전환율이 높아집니다.
- 지표: 노출 사용자 대비 전환 사용자 비율. 첫 결과 노출이 exposure이며 복사 또는 두 번째 계산이 conversion입니다.
- 할당: `userId` 해시 기반 control/treatment 각 50%. 같은 사용자에게 같은 variant를 유지합니다.
- 이벤트 로그: [`experiments/ab-test/events.jsonl`](../experiments/ab-test/events.jsonl)
- 분석 결과: [`experiments/ab-test/report.md`](../experiments/ab-test/report.md)
- 라이브 이벤트 집계: [Render `/events/summary`](https://awesome-calculator-rub6.onrender.com/events/summary)

분석 보고서는 시뮬레이션 데이터임을 표시하고, variant별 사용자 수·전환율·상승률,
두 비율 z검정 p값, 할당 일관성과 승자 판정을 기록합니다.

## Canary 롤아웃

[`config/rollout.json`](../config/rollout.json)에 대상 플래그, 1·10·50·100% 단계,
단계별 대기 시간, Render 헬스체크 URL, 5% 에러율 임계값과 롤백 규칙을 설정합니다.
[`canary-rollout.yml`](../.github/workflows/canary-rollout.yml)의 수동 실행에서
`inject_failure`를 켜면 50% 단계 오류를 재현해 0% 자동 롤백을 확인합니다.

- 정상 실행 로그: [2026-12-13-success.log](../experiments/canary/2026-12-13-success.log)
- 오류 주입·롤백 로그: [2026-12-13-rollback.log](../experiments/canary/2026-12-13-rollback.log)
- 정상 실행: [Canary Rollout 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49105675573)
- 오류 주입·자동 롤백 실행: [Canary Rollout 실행](https://github.com/jaimejang0122/awesome-calculator/actions/runs/49105740078)

사용자 요청 비율은 Canary 스크립트에서 시뮬레이션하고, `/health`는 Render 운영 서비스에
실제로 요청합니다. 단계별 에러율이 임계값을 넘거나 헬스체크에 실패하면 즉시 0%로
복귀하며 진행 표와 로그를 남깁니다.

## 플래그 정리 계획

제거 예정일에 담당자는 사용 현황과 워크플로우 로그를 확인합니다. 정식 출시된
`calcHistory`는 기본 동작으로 승격한 뒤 코드와 정의를 제거합니다. `powerOperation`은
권한 정책 확정 후 대상 규칙을 일반 권한 체계로 옮깁니다. `maintenanceBanner`는 운영
킬 스위치 필요성이 사라졌을 때 UI와 환경 변수 참조를 제거합니다. A/B 실험은 분석
보고서 승인 후 승자를 기본 결과로 반영하고 variant 분기, 이벤트 수집, 플래그 정의를
함께 삭제합니다.
