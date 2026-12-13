const {
  getVariant,
  isEnabled,
} = require('../flags');
const { definitions } = require('../flags');

const environmentNames = [
  'FEATURE_CALC_HISTORY',
  'FEATURE_POWER_OPERATION',
  'FEATURE_MAINTENANCE_BANNER',
  'FEATURE_RESULT_STYLE_EXPERIMENT',
];

describe('기능 플래그', () => {
  let originalEnvironment;

  beforeEach(() => {
    originalEnvironment = Object.fromEntries(
      environmentNames.map((name) => [name, process.env[name]]),
    );
    environmentNames.forEach((name) => delete process.env[name]);
  });

  afterEach(() => {
    environmentNames.forEach((name) => {
      if (originalEnvironment[name] === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = originalEnvironment[name];
      }
    });
  });

  test('환경 변수 재정의가 대상 규칙과 기본값보다 우선한다', () => {
    process.env.FEATURE_POWER_OPERATION = 'false';
    expect(isEnabled('powerOperation', { userId: 'power-tester', tier: 'beta' })).toBe(false);

    process.env.FEATURE_POWER_OPERATION = 'true';
    expect(isEnabled('powerOperation', { userId: 'regular-user', tier: 'general' })).toBe(true);

    process.env.FEATURE_CALC_HISTORY = 'false';
    expect(isEnabled('calcHistory', { userId: 'regular-user' })).toBe(false);
  });

  test('사용자 ID와 등급 대상 규칙이 롤아웃과 기본값보다 우선한다', () => {
    expect(isEnabled('powerOperation', { userId: 'power-tester', tier: 'general' })).toBe(true);
    expect(isEnabled('powerOperation', { userId: 'regular-user', tier: 'beta' })).toBe(true);
    expect(isEnabled('powerOperation', { userId: 'regular-user', tier: 'general' })).toBe(false);
  });

  test('같은 사용자는 호출할 때마다 같은 실험 variant를 받는다', () => {
    const user = { userId: 'stable-user', tier: 'general' };
    const expected = getVariant('resultStyleExperiment', user);

    for (let attempt = 0; attempt < 1000; attempt += 1) {
      expect(getVariant('resultStyleExperiment', user)).toBe(expected);
    }
  });

  test('사용자 10,000명을 실험 variant에 균등하게 할당한다', () => {
    const counts = { control: 0, treatment: 0 };

    for (let index = 0; index < 10000; index += 1) {
      const variant = getVariant('resultStyleExperiment', { userId: `allocation-${index}` });
      counts[variant] += 1;
    }

    expect(counts.control).toBeGreaterThanOrEqual(4700);
    expect(counts.control).toBeLessThanOrEqual(5300);
    expect(counts.treatment).toBeGreaterThanOrEqual(4700);
    expect(counts.treatment).toBeLessThanOrEqual(5300);
  });

  test('존재하지 않는 플래그 이름과 잘못된 환경 변수 값을 거부한다', () => {
    expect(() => isEnabled('unknownFlag')).toThrow('존재하지 않는 플래그입니다:');
    process.env.FEATURE_CALC_HISTORY = 'enabled';
    expect(() => isEnabled('calcHistory')).toThrow('FEATURE_CALC_HISTORY');
  });

  test('롤아웃 비율의 양 끝값과 잘못된 값을 처리한다', () => {
    const user = { userId: 'rollout-user' };
    expect(isEnabled('calcHistory', user, 0)).toBe(false);
    expect(isEnabled('calcHistory', user, 100)).toBe(true);
    expect(() => isEnabled('calcHistory', user, -1)).toThrow('롤아웃 비율은 0에서 100 사이여야 합니다.');
    expect(() => isEnabled('calcHistory', user, 101)).toThrow('롤아웃 비율은 0에서 100 사이여야 합니다.');
    expect(isEnabled('calcHistory', null, 100)).toBe(true);
  });

  test('실험이 아닌 플래그와 비활성화된 실험을 구분한다', () => {
    expect(() => getVariant('calcHistory', { userId: 'user' })).toThrow('실험이 아닙니다.');
    process.env.FEATURE_RESULT_STYLE_EXPERIMENT = 'false';
    expect(getVariant('resultStyleExperiment', { userId: 'user' })).toBeNull();
  });

  test('variant 비율 합계가 100이 아니면 오류를 발생시킨다', () => {
    const originalVariants = definitions.resultStyleExperiment.variants;
    definitions.resultStyleExperiment.variants = {};

    try {
      expect(() => getVariant('resultStyleExperiment', { userId: 'user' })).toThrow(
        'variant 비율 합계가 100이 아닙니다.',
      );
    } finally {
      definitions.resultStyleExperiment.variants = originalVariants;
    }
  });
});
