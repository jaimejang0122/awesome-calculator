// 전환 확률 가정: control 10%, treatment 12%. 고정 seed는 20261213입니다.
const fs = require('node:fs');
const path = require('node:path');
const { getVariant } = require('../flags');

const userCount = 1000;
const seed = 20261213;
const conversionProbabilities = { control: 0.1, treatment: 0.12 };
const outputPath = path.join(__dirname, '..', 'experiments', 'ab-test', 'events.jsonl');
let randomState = seed;

function random() {
  randomState ^= randomState << 13;
  randomState ^= randomState >>> 17;
  randomState ^= randomState << 5;
  return (randomState >>> 0) / 0x100000000;
}

const lines = [
  JSON.stringify({
    type: 'simulation_metadata',
    message: '시뮬레이션 데이터입니다. 전환 확률 가정과 고정 seed를 적용했습니다.',
    seed,
    userCount,
    conversionProbabilities,
  }),
];
let timestamp = Date.UTC(2026, 11, 13);

for (let index = 0; index < userCount; index += 1) {
  const userId = `sim-user-${String(index).padStart(4, '0')}`;
  const variant = getVariant('resultStyleExperiment', { userId, tier: 'general' });
  if (!variant) {
    throw new Error(`실험 variant를 배정하지 못했습니다: ${userId}`);
  }

  const commonEvent = {
    experimentName: 'resultStyleExperiment',
    userId,
    tier: 'general',
    variant,
  };
  lines.push(JSON.stringify({
    type: 'exposure',
    ...commonEvent,
    timestamp: new Date(timestamp).toISOString(),
  }));
  timestamp += 1000;

  if (random() < conversionProbabilities[variant]) {
    lines.push(JSON.stringify({
      type: 'conversion',
      ...commonEvent,
      timestamp: new Date(timestamp).toISOString(),
    }));
    timestamp += 1000;
  }
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, `${lines.join('\n')}\n`);
console.log(`시뮬레이션 사용자 ${userCount}명의 실험 이벤트를 기록했습니다: ${outputPath}`);
console.log(`전환 확률 가정: control ${conversionProbabilities.control}, treatment ${conversionProbabilities.treatment}; seed ${seed}`);
