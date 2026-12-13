const fs = require('node:fs');
const path = require('node:path');

const rootDirectory = path.join(__dirname, '../../experiments/lean/usability');
const personasPath = path.join(__dirname, '../../experiments/lean/personas.json');

function readJsonLines(filePath) {
  return fs.readFileSync(filePath, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line, index) => {
      try {
        return JSON.parse(line);
      } catch (error) {
        throw new Error(`${filePath} ${index + 1}행을 읽을 수 없습니다: ${error.message}`);
      }
    });
}

function mean(values) {
  return values.length ? values.reduce((total, value) => total + value, 0) / values.length : null;
}

function writeFeedback() {
  const observationPath = path.join(rootDirectory, 'observations.jsonl');
  const feedbackPath = path.join(rootDirectory, 'feedback.json');
  const observations = readJsonLines(observationPath);
  const feedback = JSON.parse(fs.readFileSync(feedbackPath, 'utf8'));
  const { personas } = JSON.parse(fs.readFileSync(personasPath, 'utf8'));
  const personaById = new Map(personas.map((persona) => [persona.id, persona]));
  const sections = [];

  for (const entry of feedback.personas) {
    const persona = personaById.get(entry.personaId);
    if (!persona) {
      throw new Error(`페르소나 정의를 찾을 수 없습니다: ${entry.personaId}`);
    }
    entry.tasks = observations
      .filter((observation) => observation.personaId === entry.personaId)
      .map((observation) => ({
        scenarioId: observation.scenarioId,
        success: observation.success,
        copied: observation.copied,
        elapsedMs: observation.elapsedMs,
        expectedResult: observation.expectedResult,
        observedResult: observation.observedResult,
        screenshot: observation.screenshot,
      }));
    entry.taskSuccessCount = entry.tasks.filter((task) => task.success).length;
    entry.averageElapsedMs = mean(entry.tasks.map((task) => task.elapsedMs));
    if (entry.tasks.length !== persona.scenarios.length) {
      throw new Error(`${entry.personaId}의 시나리오 관측 수가 정의와 일치하지 않습니다.`);
    }

    const taskRows = entry.tasks.map((task) => (
      `| ${persona.scenarios.find((scenario) => scenario.id === task.scenarioId).description} | ${task.success ? '성공' : '실패'} | ${task.elapsedMs}ms | ${task.copied ? '사용' : '미사용'} | ${task.observedResult} | [화면](./${task.screenshot}) |`
    ));
    sections.push(`## ${persona.name}

- 사용자 ID: \`${entry.userId}\` · tier: \`${entry.tier}\` · variant: \`${entry.variant}\`
- 만족도: ${entry.satisfaction}/5 (LLM이 생성한 합성 평가)
- 과업 성공: ${entry.taskSuccessCount}/${entry.tasks.length}
- 평균 과업 시간: ${entry.averageElapsedMs.toFixed(0)}ms

| 시나리오 | 결과 | 소요 시간 | 복사 | 화면 결과 | 스크린샷 |
| --- | --- | ---: | --- | --- | --- |
${taskRows.join('\n')}

- 좋았던 점: ${entry.good}
- 불편한 점: ${entry.discomfort}
- 원하는 기능: ${entry.wantedFeatures.join(', ')}
- LLM 합성 인용문:
${entry.quotes.map((quote) => `  > ${quote}`).join('\n')}
`);
  }

  fs.writeFileSync(feedbackPath, `${JSON.stringify(feedback, null, 2)}\n`);
  fs.writeFileSync(
    path.join(rootDirectory, 'feedback.md'),
    `# 합성 사용자 피드백

> 모든 만족도·불편·원하는 기능·인용문은 LLM이 생성한 합성 사용자 피드백입니다. 실제 참가자의 발언이나 설문 응답이 아닙니다. 과업 성공·결과·시간·스크린샷 경로는 라이브 앱 Playwright 실행에서 관측했습니다.

${sections.join('\n')}
`.trimEnd() + '\n',
  );
  return feedback;
}

function analyzeFeedback() {
  const observations = readJsonLines(path.join(rootDirectory, 'observations.jsonl'));
  const feedback = JSON.parse(fs.readFileSync(path.join(rootDirectory, 'feedback.json'), 'utf8'));
  const successfulTasks = observations.filter((item) => item.success).length;
  const successRate = observations.length ? successfulTasks / observations.length : null;
  const groups = {};
  const complaints = new Map();

  for (const groupName of ['control', 'treatment']) {
    const personas = feedback.personas.filter((persona) => persona.variant === groupName);
    const tasks = observations.filter((item) => item.variant === groupName);
    groups[groupName] = {
      personas: personas.length,
      satisfaction: mean(personas.map((persona) => persona.satisfaction)),
      taskCount: tasks.length,
      successRate: tasks.length
        ? tasks.filter((task) => task.success).length / tasks.length
        : null,
      averageElapsedMs: mean(tasks.map((task) => task.elapsedMs)),
    };
  }

  for (const persona of feedback.personas) {
    for (const complaint of persona.complaints) {
      complaints.set(complaint, (complaints.get(complaint) || 0) + 1);
    }
  }
  const topComplaints = [...complaints.entries()]
    .sort((first, second) => second[1] - first[1] || first[0].localeCompare(second[0]))
    .slice(0, 3);
  const hypothesisResults = feedback.hypotheses.map((hypothesis) => {
    const treatment = groups.treatment.satisfaction;
    const control = groups.control.satisfaction;
    const satisfactionDifference = treatment === null || control === null
      ? null
      : treatment - control;
    if (hypothesis.id === 'task-completion') {
      return {
        ...hypothesis,
        observed: successRate,
        result: successRate !== null && successRate >= hypothesis.threshold
          ? '자동화한 과업 완료 기준 충족'
          : '자동화한 과업 완료 기준 미충족',
      };
    }
    if (hypothesis.id === 'treatment-satisfaction') {
      return {
        ...hypothesis,
        observed: satisfactionDifference,
        result: satisfactionDifference !== null
          && satisfactionDifference >= hypothesis.threshold
          ? 'LLM 합성 평가 기준 충족'
          : 'LLM 합성 평가 기준 미충족',
      };
    }
    return { ...hypothesis, result: '측정 기준을 처리할 수 없음' };
  });

  return {
    observations: observations.length,
    successfulTasks,
    successRate,
    averageElapsedMs: mean(observations.map((item) => item.elapsedMs)),
    averageSatisfaction: mean(feedback.personas.map((persona) => persona.satisfaction)),
    groups,
    topComplaints,
    hypothesisResults,
  };
}

function formatPercent(value) {
  return value === null ? '자료 없음' : `${(value * 100).toFixed(1)}%`;
}

function writeSummary(summary) {
  const complaintRows = summary.topComplaints.map(([complaint, count], index) => (
    `| ${index + 1} | ${complaint} | ${count}명 |`
  ));
  const hypothesisRows = summary.hypothesisResults.map((item) => (
    `| ${item.name} | ${item.result} | ${item.evidence} |`
  ));
  const content = `# 사용성 평가 요약

> 자료 구분: 라이브 Pages·Render에 보낸 Playwright 요청/응답 측정과 LLM이 생성한 합성 사용자 피드백입니다. 실제 사용자 인터뷰·설문·고객 데이터가 아닙니다.

## 과업 관측

- 합성 페르소나: ${summary.groups.control.personas + summary.groups.treatment.personas}명, 시나리오: ${summary.observations}개.
- Playwright 과업 성공: ${summary.successfulTasks}/${summary.observations} (${formatPercent(summary.successRate)}).
- 평균 과업 소요 시간: ${summary.averageElapsedMs === null ? '자료 없음' : `${summary.averageElapsedMs.toFixed(0)}ms`}.
- LLM 합성 만족도 평균: ${summary.averageSatisfaction === null ? '자료 없음' : summary.averageSatisfaction.toFixed(2)}/5.

## A/B variant별 평가

| Variant | 페르소나 | 시나리오 | 과업 성공률 | 평균 만족도(LLM 합성) | 평균 과업 시간 |
| --- | ---: | ---: | ---: | ---: | ---: |
| control | ${summary.groups.control.personas} | ${summary.groups.control.taskCount} | ${formatPercent(summary.groups.control.successRate)} | ${summary.groups.control.satisfaction?.toFixed(2) ?? '자료 없음'}/5 | ${summary.groups.control.averageElapsedMs?.toFixed(0) ?? '자료 없음'}ms |
| treatment | ${summary.groups.treatment.personas} | ${summary.groups.treatment.taskCount} | ${formatPercent(summary.groups.treatment.successRate)} | ${summary.groups.treatment.satisfaction?.toFixed(2) ?? '자료 없음'}/5 | ${summary.groups.treatment.averageElapsedMs?.toFixed(0) ?? '자료 없음'}ms |

표본은 variant별 5명의 LLM 생성 합성 페르소나입니다. 만족도 비교는 실제 사용자 선호나 통계적 승자 판정으로 해석하지 않습니다.

## 반복된 불편 상위 3개

| 순위 | 불편 | 페르소나 수 |
| ---: | --- | ---: |
${complaintRows.length ? complaintRows.join('\n') : '| 자료 없음 | 자료 없음 | 0명 |'}

## 사전 가설 점검

| 가설 | 결과 | 근거 |
| --- | --- | --- |
${hypothesisRows.join('\n')}

## 해석 한계

작업 성공 여부와 소요 시간은 지정된 합성 페르소나가 라이브 앱에 보낸 자동화 요청으로 관측했습니다. 만족도·불편·원하는 기능·인용문은 LLM이 생성한 합성 피드백이며 실제 사람의 의견이 아닙니다. 브라우저 자동화 결과는 접근성 인증이나 대표성 있는 사용성 조사로 간주하지 않습니다.
`;
  fs.writeFileSync(path.join(rootDirectory, 'summary.md'), content);
  return content;
}

if (require.main === module) {
  writeFeedback();
  const summary = analyzeFeedback();
  writeSummary(summary);
  process.stdout.write('사용성 분석 요약을 저장했습니다.\n');
}

module.exports = { analyzeFeedback, mean, writeFeedback, writeSummary };
