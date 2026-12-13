const {
  getVariant,
  isEnabled,
} = require('../flags');

const environmentNames = [
  'FEATURE_CALC_HISTORY',
  'FEATURE_POWER_OPERATION',
  'FEATURE_MAINTENANCE_BANNER',
  'FEATURE_RESULT_STYLE_EXPERIMENT',
];

describe('feature flags', () => {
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

  test('environment override takes priority over user targeting and defaults', () => {
    process.env.FEATURE_POWER_OPERATION = 'false';
    expect(isEnabled('powerOperation', { userId: 'power-tester', tier: 'beta' })).toBe(false);

    process.env.FEATURE_POWER_OPERATION = 'true';
    expect(isEnabled('powerOperation', { userId: 'regular-user', tier: 'general' })).toBe(true);

    process.env.FEATURE_CALC_HISTORY = 'false';
    expect(isEnabled('calcHistory', { userId: 'regular-user' })).toBe(false);
  });

  test('user ID and tier targeting precede rollout and default values', () => {
    expect(isEnabled('powerOperation', { userId: 'power-tester', tier: 'general' })).toBe(true);
    expect(isEnabled('powerOperation', { userId: 'regular-user', tier: 'beta' })).toBe(true);
    expect(isEnabled('powerOperation', { userId: 'regular-user', tier: 'general' })).toBe(false);
  });

  test('assigns the same user to the same experiment variant on every call', () => {
    const user = { userId: 'stable-user', tier: 'general' };
    const expected = getVariant('resultStyleExperiment', user);

    for (let attempt = 0; attempt < 1000; attempt += 1) {
      expect(getVariant('resultStyleExperiment', user)).toBe(expected);
    }
  });

  test('allocates 10,000 users evenly between experiment variants', () => {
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
});
