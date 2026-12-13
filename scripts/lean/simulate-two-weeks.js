const fs = require('node:fs');
const path = require('node:path');
const { getVariant } = require('../../flags');
const { createRandom } = require('./seeded-random');

const personasPath = path.join(__dirname, '../../experiments/lean/personas.json');
const outputDirectory = path.join(__dirname, '../../experiments/lean/ab-test/simulated-14d');
const seed = 20261213;
const sessionsPerPersonaPerDay = 8;
const simulatedApiErrorProbability = 0.01;
const metadata = {
  dataClassification: '고정 seed 기반 시뮬레이션 데이터',
  generatedAt: '2026-12-13',
  seed,
  sessionsPerPersonaPerDay,
  simulatedApiErrorProbability,
  conversionAssumption: '재계산 확률과 treatment의 복사 버튼 사용 확률을 합쳐 세션 전환을 생성합니다.',
  variantSource: 'flags/index.js의 getVariant',
};
const assumptions = {
  seed,
  conversionAssumption: metadata.conversionAssumption,
  simulatedApiErrorProbability,
};

function getDate(dayOffset) {
  const date = new Date(Date.UTC(2026, 11, 13 + dayOffset));
  return date.toISOString().slice(0, 10);
}

function simulate() {
  const { personas } = JSON.parse(fs.readFileSync(personasPath, 'utf8'));
  const random = createRandom(seed);
  const sessions = [];
  const events = [];

  for (let dayOffset = 0; dayOffset < 14; dayOffset += 1) {
    const date = getDate(dayOffset);
    for (const persona of personas) {
      for (let sessionNumber = 1; sessionNumber <= sessionsPerPersonaPerDay; sessionNumber += 1) {
        const sessionId = `sim-${date}-${persona.id}-${sessionNumber}`;
        const userId = `sim-${persona.id}-${date}-${sessionNumber}`;
        const variant = getVariant('resultStyleExperiment', { userId, tier: persona.tier });
        const recalculated = random() < persona.behavior.recalculationProbability;
        const copied = variant === 'treatment'
          && random() < persona.behavior.copyButtonUseProbability;
        const converted = recalculated || copied;
        const apiErrorCount = random() < simulatedApiErrorProbability ? 1 : 0;
        const timestamp = `${date}T12:${String(sessionNumber).padStart(2, '0')}:00.000Z`;
        const session = {
          recordType: 'session',
          dataClassification: metadata.dataClassification,
          assumptions,
          sessionId,
          personaId: persona.id,
          userId,
          tier: persona.tier,
          variant,
          timestamp,
          calculationCount: 1 + Number(recalculated),
          copied,
          converted,
          apiErrorCount,
        };
        sessions.push(session);
        const exposure = {
          type: 'exposure',
          experimentName: 'resultStyleExperiment',
          userId,
          tier: persona.tier,
          variant,
          timestamp,
        };
        events.push({
          recordType: 'event',
          dataClassification: metadata.dataClassification,
          assumptions,
          sessionId,
          personaId: persona.id,
          request: exposure,
          response: { status: 201, simulated: true },
        });
        if (converted) {
          events.push({
            recordType: 'event',
            dataClassification: metadata.dataClassification,
            assumptions,
            sessionId,
            personaId: persona.id,
            request: { ...exposure, type: 'conversion' },
            response: { status: 201, simulated: true },
          });
        }
      }
    }
  }

  fs.mkdirSync(outputDirectory, { recursive: true });
  fs.writeFileSync(
    path.join(outputDirectory, 'metadata.json'),
    `${JSON.stringify(metadata, null, 2)}\n`,
  );
  fs.writeFileSync(
    path.join(outputDirectory, 'sessions.jsonl'),
    `${sessions.map((session) => JSON.stringify(session)).join('\n')}\n`,
  );
  fs.writeFileSync(
    path.join(outputDirectory, 'events.jsonl'),
    `${events.map((event) => JSON.stringify(event)).join('\n')}\n`,
  );
  return { sessions: sessions.length, events: events.length };
}

if (require.main === module) {
  const result = simulate();
  process.stdout.write(
    `시뮬레이션 세션 ${result.sessions}개, 이벤트 ${result.events}개를 저장했습니다. 실제 사용자 관측값이 아닙니다.\n`,
  );
}

module.exports = { simulate };
