const fs = require('node:fs');
const path = require('node:path');
const { getVariant } = require('../flags');

const eventsPath = path.join(__dirname, '..', 'experiments', 'ab-test', 'events.jsonl');
const reportPath = path.join(__dirname, '..', 'experiments', 'ab-test', 'report.md');
const lines = fs.readFileSync(eventsPath, 'utf8').split(/\r?\n/).filter(Boolean);
const events = [];
let metadata;

for (const [index, line] of lines.entries()) {
  let event;
  try {
    event = JSON.parse(line);
  } catch (error) {
    throw new Error(`이벤트 로그 ${index + 1}행을 읽을 수 없습니다: ${error.message}`);
  }
  if (event.type === 'simulation_metadata') {
    metadata = event;
  } else if (['exposure', 'conversion'].includes(event.type)) {
    events.push(event);
  }
}

if (!metadata || events.length === 0) {
  throw new Error('시뮬레이션 메타데이터와 실험 이벤트가 필요합니다.');
}

const variants = ['control', 'treatment'];
const users = new Map();
let consistencyErrors = 0;
for (const event of events) {
  if (event.experimentName !== 'resultStyleExperiment' || !variants.includes(event.variant)) {
    consistencyErrors += 1;
    continue;
  }

  const assignedVariant = getVariant(event.experimentName, {
    userId: event.userId,
    tier: event.tier,
  });
  if (assignedVariant !== event.variant) {
    consistencyErrors += 1;
  }

  if (!users.has(event.userId)) {
    users.set(event.userId, { variant: event.variant, exposed: false, converted: false });
  }
  const user = users.get(event.userId);
  if (user.variant !== event.variant) {
    consistencyErrors += 1;
  }
  if (event.type === 'exposure') {
    if (user.exposed) {
      consistencyErrors += 1;
    }
    user.exposed = true;
  } else {
    if (!user.exposed || user.converted) {
      consistencyErrors += 1;
    }
    user.converted = true;
  }
}

const totals = Object.fromEntries(variants.map((variant) => [variant, {
  users: 0,
  conversions: 0,
}]));
for (const user of users.values()) {
  if (user.exposed) {
    totals[user.variant].users += 1;
  }
  if (user.converted) {
    totals[user.variant].conversions += 1;
  }
}

for (const variant of variants) {
  totals[variant].conversionRate = totals[variant].users === 0
    ? 0
    : totals[variant].conversions / totals[variant].users;
}

const controlRate = totals.control.conversionRate;
const treatmentRate = totals.treatment.conversionRate;
const uplift = controlRate === 0 ? null : ((treatmentRate - controlRate) / controlRate) * 100;
const pooledRate = (totals.control.conversions + totals.treatment.conversions)
  / (totals.control.users + totals.treatment.users);
const standardError = Math.sqrt(
  pooledRate * (1 - pooledRate)
  * (1 / totals.control.users + 1 / totals.treatment.users),
);
const zScore = standardError === 0 ? 0 : (treatmentRate - controlRate) / standardError;

function complementaryErrorFunction(value) {
  const absoluteValue = Math.abs(value);
  const t = 1 / (1 + 0.5 * absoluteValue);
  const approximation = t * Math.exp(
    -absoluteValue * absoluteValue - 1.26551223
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

const pValue = complementaryErrorFunction(Math.abs(zScore) / Math.sqrt(2));
let conclusion = '통계적으로 유의한 승자를 판정할 수 없습니다.';
if (pValue < 0.05 && uplift > 0) {
  conclusion = 'treatment가 통계적으로 유의하게 우세합니다.';
} else if (pValue < 0.05 && uplift < 0) {
  conclusion = 'control이 통계적으로 유의하게 우세합니다.';
}
const assignmentConsistent = consistencyErrors === 0
  && totals.control.users + totals.treatment.users === metadata.userCount;
const report = [
  '# A/B 실험 분석 보고서',
  '',
  '> 이 보고서는 시뮬레이션 데이터 분석 결과입니다. 실제 사용자 실험 결과가 아닙니다.',
  '',
  `- 사용자 수: ${metadata.userCount}`,
  `- 고정 seed: ${metadata.seed}`,
  `- 전환 확률 가정: control ${(metadata.conversionProbabilities.control * 100).toFixed(1)}%, treatment ${(metadata.conversionProbabilities.treatment * 100).toFixed(1)}%`,
  '',
  '| variant | 사용자 수 | 전환 수 | 전환율 |',
  '| --- | ---: | ---: | ---: |',
  ...variants.map((variant) => (
    `| ${variant} | ${totals[variant].users} | ${totals[variant].conversions} | ${(totals[variant].conversionRate * 100).toFixed(2)}% |`
  )),
  '',
  `- 상승률(treatment 대비 control): ${uplift === null ? '계산 불가' : `${uplift.toFixed(2)}%`}`,
  `- 두 비율 z검정: z = ${zScore.toFixed(4)}, p = ${pValue.toFixed(6)}`,
  `- 할당 일관성: ${assignmentConsistent ? '통과' : `실패 (${consistencyErrors}건 불일치)`}`,
  `- 결론: ${conclusion}`,
  '',
].join('\n');

fs.writeFileSync(reportPath, report);
console.log(`분석 보고서를 작성했습니다: ${reportPath}`);
console.log(`할당 일관성: ${assignmentConsistent ? '통과' : '실패'}; p값: ${pValue.toFixed(6)}; ${conclusion}`);
