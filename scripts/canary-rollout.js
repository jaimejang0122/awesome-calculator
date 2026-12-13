const fs = require('node:fs');
const path = require('node:path');
const { isEnabled } = require('../flags');

const config = require('../config/rollout.json');
const injectFailure = process.argv.includes('--inject-failure')
  || process.env.INJECT_FAILURE === 'true';
const renderUrl = process.env.RENDER_URL;
if (!renderUrl) {
  throw new Error('RENDER_URL 환경 변수가 필요합니다.');
}

const healthCheckUrl = config.healthCheckUrl.replace('${RENDER_URL}', renderUrl.replace(/\/+$/, ''));
let randomState = config.seed;

function random() {
  randomState ^= randomState << 13;
  randomState ^= randomState >>> 17;
  randomState ^= randomState << 5;
  return (randomState >>> 0) / 0x100000000;
}

function wait(seconds) {
  return new Promise((resolve) => setTimeout(resolve, seconds * 1000));
}

function formatTable(rows) {
  return [
    '| 단계 | 롤아웃 비율 | 에러율 | 헬스체크 | 결과 |',
    '| --- | ---: | ---: | --- | --- |',
    ...rows.map((row) => (
      `| ${row.stage} | ${row.percentage}% | ${row.errorRate.toFixed(2)}% | ${row.health ? '정상' : '실패'} | ${row.status} |`
    )),
  ].join('\n');
}

async function checkHealth() {
  const response = await fetch(healthCheckUrl, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) {
    return false;
  }
  const payload = await response.json();
  return payload.status === 'ok';
}

async function run() {
  const rows = [];
  let outcome = 'success';
  let currentPercentage = 0;

  for (const [index, stage] of config.stages.entries()) {
    currentPercentage = stage.percentage;
    let health = false;
    try {
      health = await checkHealth();
    } catch (error) {
      console.error(`헬스체크 요청 실패: ${error.message}`);
    }

    let errors = 0;
    for (let userIndex = 0; userIndex < config.simulationRequestCount; userIndex += 1) {
      const user = { userId: `canary-user-${userIndex}`, tier: 'general' };
      const enabled = isEnabled(config.targetFlag, user, stage.percentage);
      const errorProbability = injectFailure && stage.percentage === 50 && enabled
        ? config.injectedErrorProbability
        : config.baselineErrorProbability;
      if (random() < errorProbability || !health) {
        errors += 1;
      }
    }

    const errorRate = (errors / config.simulationRequestCount) * 100;
    const rollbackRequired = !health || errorRate > config.errorRateThresholdPercent;
    rows.push({
      stage: `${index + 1}`,
      percentage: stage.percentage,
      errorRate,
      health,
      status: rollbackRequired ? '롤백 실행' : '진행',
    });
    console.log(formatTable(rows));

    if (rollbackRequired) {
      outcome = 'rollback';
      currentPercentage = config.rollbackPercentage;
      rows.push({
        stage: '자동 롤백',
        percentage: config.rollbackPercentage,
        errorRate,
        health,
        status: '롤아웃을 0%로 복구',
      });
      break;
    }

    await wait(stage.waitSeconds);
  }

  const date = new Date().toISOString().slice(0, 10);
  const logPath = path.join(
    __dirname,
    '..',
    'experiments',
    'canary',
    `${date}-${outcome}.log`,
  );
  const log = [
    `# 카나리 롤아웃 ${outcome === 'success' ? '성공' : '자동 롤백'}`,
    '',
    `- 실행 시각(UTC): ${new Date().toISOString()}`,
    `- 대상 플래그: ${config.targetFlag}`,
    `- 헬스체크 URL: ${healthCheckUrl}`,
    `- 주입 실패: ${injectFailure ? '예' : '아니요'}`,
    `- 롤아웃 상태: ${currentPercentage}%`,
    `- 설정된 에러율 임계값: ${config.errorRateThresholdPercent}%`,
    '- 요청은 비율별로 시뮬레이션했으며 `/health`는 실제 서비스에 요청했습니다.',
    '',
    formatTable(rows),
    '',
  ].join('\n');

  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  fs.writeFileSync(logPath, log);
  console.log(log);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${log}\n`);
  }
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `log_path=${path.relative(process.cwd(), logPath)}\n`);
  }
  console.log(`Canary 실행 로그: ${logPath}`);
}

run().catch((error) => {
  console.error(`Canary 실행 실패: ${error.message}`);
  process.exitCode = 1;
});
