const fs = require('node:fs');
const path = require('node:path');
const { getVariant } = require('../../flags');
const { createRandom } = require('./seeded-random');

const defaultApiBaseUrl = 'https://awesome-calculator-rub6.onrender.com';
const personasPath = path.join(__dirname, '../../experiments/lean/personas.json');
const outputDirectory = path.join(__dirname, '../../experiments/lean/ab-test/daily');
const seed = 20261213;
const dataClassification = '자동화된 합성 페르소나가 만든 실제 라이브 API 요청·응답; 실제 고객 행동 자료가 아님';

function calculateExpected(operation, first, second) {
  const operations = {
    add: () => first + second,
    subtract: () => first - second,
    multiply: () => first * second,
    divide: () => first / second,
    power: () => first ** second,
  };
  return operations[operation]();
}

async function requestJson(url, options) {
  const response = await fetch(url, options);
  const body = await response.json();
  return { status: response.status, body };
}

async function runDailyTraffic() {
  const apiBaseUrl = (process.env.LEAN_API_BASE_URL || process.env.RENDER_URL || defaultApiBaseUrl)
    .replace(/\/+$/, '');
  const date = new Date().toISOString().slice(0, 10);
  const { personas } = JSON.parse(fs.readFileSync(personasPath, 'utf8'));
  const random = createRandom(seed + Number(date.replaceAll('-', '')));
  const sessions = [];
  const events = [];
  const failures = [];
  const startedAt = new Date().toISOString();
  let index = 0;
  const assumptions = {
    seed,
    behavior: '첫 시나리오는 항상 실행하며, 두 번째 시나리오는 페르소나의 재계산 확률에 따라 실행합니다.',
    treatmentCopy: 'treatment의 결과 복사 행동은 페르소나의 복사 사용 확률에 따라 전환으로 기록합니다.',
  };

  for (const persona of personas) {
    index += 1;
    const userId = `lean-live-${date}-${persona.userId}`;
    const sessionId = `live-${date}-${persona.id}`;
    const flagsUrl = new URL('/flags', apiBaseUrl);
    flagsUrl.searchParams.set('userId', userId);
    flagsUrl.searchParams.set('tier', persona.tier);
    const flagsResponse = await requestJson(flagsUrl);
    if (flagsResponse.status !== 200 || !flagsResponse.body.flags) {
      throw new Error(`/flags 응답이 올바르지 않습니다 (${flagsResponse.status}): ${JSON.stringify(flagsResponse.body)}`);
    }
    const variant = flagsResponse.body.variants.resultStyleExperiment;
    if (!variant) {
      throw new Error(`라이브 API에서 실험 variant를 받지 못했습니다: ${userId}`);
    }
    if (variant !== getVariant('resultStyleExperiment', { userId, tier: persona.tier })) {
      throw new Error(`라이브와 로컬 variant 할당이 다릅니다: ${userId}`);
    }
    events.push({
      recordType: 'request',
      dataClassification,
      assumptions,
      sessionId,
      personaId: persona.id,
      endpoint: 'GET /flags',
      status: flagsResponse.status,
      response: flagsResponse.body,
      at: new Date().toISOString(),
    });
    let calculationCount = 0;
    let apiErrorCount = 0;
    let exposureSent = false;
    let conversionSent = false;
    const profile = {
      recordType: 'session',
      dataClassification,
      assumptions,
      sessionId,
      personaId: persona.id,
      userId,
      tier: persona.tier,
      variant,
      timestamp: startedAt,
      calculationCount: 0,
      apiErrorCount: 0,
    };
    const runSecondScenario = random() < persona.behavior.recalculationProbability;
    const scenarios = runSecondScenario ? persona.scenarios : persona.scenarios.slice(0, 1);
    const shouldCopy = variant === 'treatment'
      && random() < persona.behavior.copyButtonUseProbability;

    for (const scenario of scenarios) {
      const calculationUrl = new URL('/calc', apiBaseUrl);
      calculationUrl.searchParams.set('op', scenario.operation);
      calculationUrl.searchParams.set('a', String(scenario.a));
      calculationUrl.searchParams.set('b', String(scenario.b));
      calculationUrl.searchParams.set('userId', userId);
      calculationUrl.searchParams.set('tier', persona.tier);
      const calculationResponse = await requestJson(calculationUrl);
      calculationCount += 1;
      const expected = calculateExpected(scenario.operation, scenario.a, scenario.b);
      const succeeded = calculationResponse.status === 200
        && calculationResponse.body.result === expected;
      if (!succeeded) {
        apiErrorCount += 1;
        failures.push(
          `${persona.id}/${scenario.id}: HTTP ${calculationResponse.status}, 응답 ${JSON.stringify(calculationResponse.body)}, 기대값 ${expected}`,
        );
      }
      events.push({
        recordType: 'request',
        dataClassification,
        assumptions,
        sessionId,
        personaId: persona.id,
        endpoint: 'GET /calc',
        scenarioId: scenario.id,
        expectedResult: expected,
        succeeded,
        status: calculationResponse.status,
        response: calculationResponse.body,
        at: new Date().toISOString(),
      });

      if (succeeded && !exposureSent) {
        await sendEvent('exposure');
        exposureSent = true;
      }
      if (succeeded && shouldCopy && !conversionSent) {
        await sendEvent('conversion');
        conversionSent = true;
      }
    }

    if (calculationCount > 1 && exposureSent && !conversionSent) {
      await sendEvent('conversion');
      conversionSent = true;
    }

    profile.calculationCount = calculationCount;
    profile.apiErrorCount = apiErrorCount;
    sessions.push(profile);
    process.stdout.write(`${index}/${personas.length} ${persona.id}: ${variant}, 계산 ${calculationCount}회, API 오류 ${apiErrorCount}회\n`);

    async function sendEvent(type) {
      const payload = {
        type,
        experimentName: 'resultStyleExperiment',
        userId,
        tier: persona.tier,
        variant,
        timestamp: new Date().toISOString(),
      };
      const eventResponse = await requestJson(new URL('/events', apiBaseUrl), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (eventResponse.status < 200 || eventResponse.status >= 300) {
        apiErrorCount += 1;
        throw new Error(`/events ${type} 기록에 실패했습니다 (${eventResponse.status}): ${JSON.stringify(eventResponse.body)}`);
      }
      events.push({
        recordType: 'event',
        dataClassification,
        assumptions,
        sessionId,
        personaId: persona.id,
        request: payload,
        response: eventResponse,
      });
    }
  }

  const summaryResponse = await requestJson(new URL('/events/summary', apiBaseUrl));
  if (summaryResponse.status !== 200) {
    throw new Error(`/events/summary 조회에 실패했습니다 (${summaryResponse.status})`);
  }
  events.push({
    recordType: 'summary',
    dataClassification: '라이브 API가 반환한 메모리 기반 누적 집계; 합성 페르소나의 요청을 포함함',
    assumptions,
    endpoint: 'GET /events/summary',
    status: summaryResponse.status,
    response: summaryResponse.body,
    at: new Date().toISOString(),
  });

  fs.mkdirSync(outputDirectory, { recursive: true });
  fs.writeFileSync(
    path.join(outputDirectory, `${date}.jsonl`),
    `${[...sessions, ...events].map((record) => JSON.stringify(record)).join('\n')}\n`,
  );
  fs.writeFileSync(
    path.join(outputDirectory, `${date}.summary.json`),
    `${JSON.stringify({
      dataClassification: '실제 API 집계 응답; 자동화된 합성 페르소나의 요청을 포함하며 실제 고객 전환율이 아님',
      assumptions,
      apiBaseUrl,
      capturedAt: new Date().toISOString(),
      response: summaryResponse.body,
    }, null, 2)}\n`,
  );
  if (failures.length > 0) {
    throw new Error(`계산 API 확인 실패 ${failures.length}건: ${failures.join('; ')}`);
  }
  process.stdout.write(`실제 API 응답을 ${date} 자료로 저장했습니다. 요청 주체는 합성 페르소나입니다.\n`);
  return { date, sessions: sessions.length, records: sessions.length + events.length };
}

if (require.main === module) {
  runDailyTraffic().catch((error) => {
    process.stderr.write(`일일 라이브 수집 실패: ${error.message}\n`);
    process.exitCode = 1;
  });
}

module.exports = { calculateExpected, runDailyTraffic };
