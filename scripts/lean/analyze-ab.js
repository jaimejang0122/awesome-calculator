const fs = require('node:fs');
const path = require('node:path');

const experimentName = 'resultStyleExperiment';
const minimumSamplePerVariant = 400;
const significanceLevel = 0.05;
const minimumMeaningfulDifference = 0.05;
const confidenceZ = 1.959963984540054;

function readJsonLines(filePath) {
  if (!fs.existsSync(filePath)) {
    return [];
  }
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

function complementaryErrorFunction(value) {
  const absolute = Math.abs(value);
  const t = 1 / (1 + 0.5 * absolute);
  const approximation = t * Math.exp(
    -absolute * absolute - 1.26551223
      + t * (1.00002368
        + t * (0.37409196
          + t * (0.09678418
            + t * (-0.18628806
              + t * (0.27886807
                + t * (-1.13520398
                  + t * (1.48851587
                    + t * (-0.82215223 + t * 0.17087277)))))))),
  );
  return value >= 0 ? approximation : 2 - approximation;
}

function compareRates(controlConversions, controlSessions, treatmentConversions, treatmentSessions) {
  if (!controlSessions || !treatmentSessions) {
    return {
      controlRate: controlSessions ? controlConversions / controlSessions : null,
      treatmentRate: treatmentSessions ? treatmentConversions / treatmentSessions : null,
      difference: null,
      pValue: null,
      confidenceInterval: null,
    };
  }

  const controlRate = controlConversions / controlSessions;
  const treatmentRate = treatmentConversions / treatmentSessions;
  const difference = treatmentRate - controlRate;
  const pooledRate = (controlConversions + treatmentConversions)
    / (controlSessions + treatmentSessions);
  const pooledError = Math.sqrt(
    pooledRate * (1 - pooledRate) * (1 / controlSessions + 1 / treatmentSessions),
  );
  const zScore = pooledError === 0 ? 0 : difference / pooledError;
  const pValue = complementaryErrorFunction(Math.abs(zScore) / Math.sqrt(2));
  const intervalError = confidenceZ * Math.sqrt(
    (controlRate * (1 - controlRate)) / controlSessions
      + (treatmentRate * (1 - treatmentRate)) / treatmentSessions,
  );

  return {
    controlRate,
    treatmentRate,
    difference,
    pValue,
    confidenceInterval: [difference - intervalError, difference + intervalError],
  };
}

function loadData(inputDirectory, options = {}) {
  const files = fs.readdirSync(inputDirectory)
    .filter((name) => name.endsWith('.jsonl'))
    .sort();
  let records = files.flatMap((name) => readJsonLines(path.join(inputDirectory, name)));
  let sinceDate = null;
  if (options.sinceDays !== undefined) {
    if (!Number.isInteger(options.sinceDays) || options.sinceDays < 1) {
      throw new Error('분석 일수는 1 이상의 정수여야 합니다.');
    }
    const cutoff = new Date();
    cutoff.setUTCDate(cutoff.getUTCDate() - options.sinceDays + 1);
    sinceDate = cutoff.toISOString().slice(0, 10);
    records = records.filter((record) => {
      const timestamp = record.request?.timestamp || record.timestamp || record.at;
      return typeof timestamp === 'string' && timestamp.slice(0, 10) >= sinceDate;
    });
  }
  const sessions = new Map();
  const events = [];

  for (const record of records) {
    if (record.recordType === 'session') {
      if (sessions.has(record.sessionId)) {
        throw new Error(`중복 sessionId입니다: ${record.sessionId}`);
      }
      sessions.set(record.sessionId, record);
    } else if (record.recordType === 'event') {
      if (record.request && record.request.experimentName === experimentName) {
        events.push(record);
      }
    } else if (record.type === 'exposure' || record.type === 'conversion') {
      events.push({ recordType: 'event', request: record, sessionId: record.sessionId });
    }
  }

  const eventSessions = new Map();
  for (const event of events) {
    const { request } = event;
    if (!request || !['exposure', 'conversion'].includes(request.type)) {
      continue;
    }
    const sessionId = event.sessionId || request.sessionId || request.userId;
    const entry = eventSessions.get(sessionId) || {
      sessionId,
      userId: request.userId,
      variant: request.variant,
      timestamp: request.timestamp,
      exposure: false,
      conversion: false,
    };
    if (entry.userId !== request.userId || entry.variant !== request.variant) {
      throw new Error(`세션 ${sessionId}의 사용자 또는 variant가 일치하지 않습니다.`);
    }
    if (request.type === 'exposure') {
      entry.exposure = true;
      entry.timestamp = request.timestamp;
    }
    if (request.type === 'conversion') {
      entry.conversion = true;
    }
    eventSessions.set(sessionId, entry);
  }

  for (const [sessionId, session] of eventSessions) {
    const metadata = sessions.get(sessionId);
    if (metadata) {
      session.apiErrorCount = metadata.apiErrorCount || 0;
      session.calculationCount = metadata.calculationCount || 0;
    }
  }

  for (const session of eventSessions.values()) {
    if (session.conversion && !session.exposure) {
      throw new Error(`노출 없는 전환이 있습니다: ${session.sessionId}`);
    }
    if (session.exposure && !['control', 'treatment'].includes(session.variant)) {
      throw new Error(`지원하지 않는 variant입니다: ${session.variant}`);
    }
  }
  const exposed = [...eventSessions.values()].filter((session) => session.exposure);
  return { exposed, sessions, sinceDate };
}

function summarize(inputDirectory, options = {}) {
  const { exposed, sinceDate } = loadData(inputDirectory, options);
  const result = {
    control: { sessions: 0, conversions: 0, apiErrors: 0, calculations: 0 },
    treatment: { sessions: 0, conversions: 0, apiErrors: 0, calculations: 0 },
  };
  const daily = new Map();

  for (const session of exposed) {
    const group = result[session.variant];
    group.sessions += 1;
    group.conversions += Number(session.conversion);
    group.apiErrors += session.apiErrorCount || 0;
    group.calculations += session.calculationCount || 0;
    const date = String(session.timestamp || '').slice(0, 10) || '날짜 미상';
    const dailyGroup = daily.get(date) || {
      control: { sessions: 0, conversions: 0 },
      treatment: { sessions: 0, conversions: 0 },
    };
    dailyGroup[session.variant].sessions += 1;
    dailyGroup[session.variant].conversions += Number(session.conversion);
    daily.set(date, dailyGroup);
  }

  const comparison = compareRates(
    result.control.conversions,
    result.control.sessions,
    result.treatment.conversions,
    result.treatment.sessions,
  );
  const sufficientSample = result.control.sessions >= minimumSamplePerVariant
    && result.treatment.sessions >= minimumSamplePerVariant;
  const interval = comparison.confidenceInterval;
  const significant = comparison.pValue !== null && comparison.pValue < significanceLevel;
  const meaningful = comparison.difference !== null
    && Math.abs(comparison.difference) >= minimumMeaningfulDifference;
  const noGuardrailBreach = result.control.sessions === 0
    || result.treatment.sessions === 0
    || (result.treatment.apiErrors / result.treatment.sessions)
      - (result.control.apiErrors / result.control.sessions) <= 0.02;
  let winner = '판정 보류';
  if (
    sufficientSample
    && significant
    && meaningful
    && noGuardrailBreach
    && interval
  ) {
    if (interval[0] > 0) winner = 'treatment';
    if (interval[1] < 0) winner = 'control';
  }

  return {
    inputDirectory,
    sinceDate,
    variants: result,
    comparison,
    daily: [...daily.entries()].sort(([first], [second]) => first.localeCompare(second)),
    sufficientSample,
    noGuardrailBreach,
    winner,
  };
}

function percent(value) {
  return value === null || value === undefined ? '자료 없음' : `${(value * 100).toFixed(2)}%`;
}

function formatReport(summary, classification) {
  const { variants, comparison } = summary;
  const rows = summary.daily.map(([date, groups]) => (
    `| ${date} | ${groups.control.sessions} | ${percent(groups.control.sessions
      ? groups.control.conversions / groups.control.sessions : null)} | ${groups.treatment.sessions} | ${percent(groups.treatment.sessions
      ? groups.treatment.conversions / groups.treatment.sessions : null)} |`
  ));
  const interval = comparison.confidenceInterval
    ? `[${percent(comparison.confidenceInterval[0])}, ${percent(comparison.confidenceInterval[1])}]`
    : '계산 불가';
  const lift = comparison.controlRate
    ? `${(((comparison.treatmentRate - comparison.controlRate) / comparison.controlRate) * 100).toFixed(2)}%`
    : '계산 불가';
  const notice = summary.inputDirectory.includes('simulated-14d')
    ? '제출일(2026-12-13) 기준: 2주 A/B 결과는 동일 페르소나·동일 플래그 코드로 생성한 14일 시뮬레이션이며, 실제 운영 수집은 2026-12-13부터 lean-daily-metrics 워크플로우로 진행 중\n\n'
    : '';
  const formattedPValue = comparison.pValue === null
    ? '계산 불가'
    : comparison.pValue < 0.000001 ? '< 0.000001' : comparison.pValue.toFixed(6);

  const range = summary.sinceDate
    ? `최근 ${summary.sinceDate} 이후 자료`
    : '입력 폴더의 전체 자료';

  return `${notice}# A/B 실험 분석 보고서

> 데이터 구분: ${classification}
> 분석 범위: ${range}

## 표본과 전환

| Variant | 노출 세션 | 전환 세션 | 전환율 | 세션당 계산 | API 오류율 |
| --- | ---: | ---: | ---: | ---: | ---: |
| control | ${variants.control.sessions} | ${variants.control.conversions} | ${percent(comparison.controlRate)} | ${variants.control.sessions ? (variants.control.calculations / variants.control.sessions).toFixed(2) : '자료 없음'} | ${percent(variants.control.sessions ? variants.control.apiErrors / variants.control.sessions : null)} |
| treatment | ${variants.treatment.sessions} | ${variants.treatment.conversions} | ${percent(comparison.treatmentRate)} | ${variants.treatment.sessions ? (variants.treatment.calculations / variants.treatment.sessions).toFixed(2) : '자료 없음'} | ${percent(variants.treatment.sessions ? variants.treatment.apiErrors / variants.treatment.sessions : null)} |

## 일별 전환율

| 날짜 | control 표본 | control 전환율 | treatment 표본 | treatment 전환율 |
| --- | ---: | ---: | ---: | ---: |
${rows.length ? rows.join('\n') : '| 자료 없음 | 0 | 자료 없음 | 0 | 자료 없음 |'}

## 통계와 판정

- treatment와 control의 전환율 차이: ${comparison.difference === null ? '계산 불가' : `${(comparison.difference * 100).toFixed(2)}%p`}.
- treatment 상대 상승률: ${lift}.
- 양측 두 비율 z검정 p값: ${formattedPValue} (유의수준 ${significanceLevel}).
- 전환율 차이의 95% 신뢰구간: ${interval}.
- variant별 최소 표본 ${minimumSamplePerVariant} 충족: ${summary.sufficientSample ? '예' : '아니요'}.
- API 오류율 보호 기준 충족: ${summary.noGuardrailBreach ? '예' : '아니요'}.
- 사전 규칙에 따른 승자: **${summary.winner}**.

## 해석 한계

분석 자료의 출처와 범위는 위에 표시했습니다. 스크립트로 만든 요청·합성 행동은 실제 고객 행동이나 제품 효과의 증거가 아닙니다. 최소 표본과 사전 판정 규칙을 충족하지 못하면 승자를 선언하지 않습니다.
`;
}

function analyze(inputDirectory, outputFile, classification, options = {}) {
  const summary = summarize(inputDirectory, options);
  fs.mkdirSync(path.dirname(outputFile), { recursive: true });
  fs.writeFileSync(outputFile, formatReport(summary, classification));
  return summary;
}

if (require.main === module) {
  const argumentsList = process.argv.slice(2);
  const positionals = argumentsList.filter((argument) => !argument.startsWith('--'));
  const daysArgument = argumentsList.find((argument) => argument.startsWith('--since-days='));
  const inputDirectory = path.resolve(positionals[0] || 'experiments/lean/ab-test/simulated-14d');
  const outputFile = path.resolve(positionals[1] || 'experiments/lean/ab-test/report.md');
  const classification = positionals[2]
    || (inputDirectory.includes('simulated-14d')
      ? '고정 seed 기반 시뮬레이션 자료'
      : '자동화된 합성 페르소나의 실제 API 요청·응답 자료; 실제 고객 행동 자료가 아님');
  const sinceDays = daysArgument ? Number(daysArgument.slice('--since-days='.length)) : undefined;
  const summary = analyze(
    inputDirectory,
    outputFile,
    classification,
    sinceDays === undefined ? {} : { sinceDays },
  );
  process.stdout.write(`분석 보고서를 저장했습니다: ${outputFile} (승자: ${summary.winner})\n`);
}

module.exports = { analyze, compareRates, formatReport, loadData, summarize };
