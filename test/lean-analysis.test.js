const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createRandom } = require('../scripts/lean/seeded-random');
const { compareRates, loadData, summarize } = require('../scripts/lean/analyze-ab');

describe('Lean 실험 분석', () => {
  let temporaryDirectory;

  beforeEach(() => {
    temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-analysis-'));
  });

  afterEach(() => {
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  });

  test('고정 seed는 같은 난수 순서를 다시 만든다', () => {
    const first = createRandom(20261213);
    const second = createRandom(20261213);

    expect([first(), first(), first()]).toEqual([second(), second(), second()]);
  });

  test('두 비율 검정은 차이와 신뢰구간을 계산한다', () => {
    const comparison = compareRates(100, 1000, 180, 1000);

    expect(comparison.controlRate).toBe(0.1);
    expect(comparison.treatmentRate).toBe(0.18);
    expect(comparison.difference).toBeCloseTo(0.08);
    expect(comparison.pValue).toBeLessThan(0.05);
    expect(comparison.confidenceInterval[0]).toBeGreaterThan(0);
    expect(comparison.confidenceInterval[1]).toBeGreaterThan(comparison.confidenceInterval[0]);
  });

  test('노출과 전환을 세션 단위로 집계한다', () => {
    const sessionRecords = [
      { recordType: 'session', sessionId: 'c1', variant: 'control', calculationCount: 1, apiErrorCount: 0 },
      { recordType: 'session', sessionId: 'c2', variant: 'control', calculationCount: 2, apiErrorCount: 1 },
      { recordType: 'session', sessionId: 't1', variant: 'treatment', calculationCount: 2, apiErrorCount: 0 },
    ];
    const eventRecords = [
      ['c1', 'user-c1', 'control', false],
      ['c2', 'user-c2', 'control', true],
      ['t1', 'user-t1', 'treatment', true],
    ].flatMap(([sessionId, userId, variant, converted]) => {
      const base = {
        experimentName: 'resultStyleExperiment',
        userId,
        tier: 'general',
        variant,
        timestamp: '2026-12-13T00:00:00.000Z',
      };
      return [
        {
          recordType: 'event',
          sessionId,
          request: { ...base, type: 'exposure' },
        },
        ...(converted ? [{
          recordType: 'event',
          sessionId,
          request: { ...base, type: 'conversion' },
        }] : []),
      ];
    });
    const allRecords = [...sessionRecords, ...eventRecords];
    fs.writeFileSync(
      path.join(temporaryDirectory, '2026-12-13.jsonl'),
      `${allRecords.map((record) => JSON.stringify(record)).join('\n')}\n`,
    );

    const summary = summarize(temporaryDirectory);

    expect(summary.variants.control).toMatchObject({
      sessions: 2,
      conversions: 1,
      apiErrors: 1,
      calculations: 3,
    });
    expect(summary.variants.treatment).toMatchObject({
      sessions: 1,
      conversions: 1,
      apiErrors: 0,
      calculations: 2,
    });
    expect(summary.winner).toBe('판정 보류');
  });

  test('노출이 없는 전환 기록은 거부한다', () => {
    const conversion = {
      recordType: 'event',
      sessionId: 'without-exposure',
      request: {
        type: 'conversion',
        experimentName: 'resultStyleExperiment',
        userId: 'user-without-exposure',
        tier: 'general',
        variant: 'control',
        timestamp: '2026-12-13T00:00:00.000Z',
      },
    };
    fs.writeFileSync(
      path.join(temporaryDirectory, 'events.jsonl'),
      `${JSON.stringify(conversion)}\n`,
    );

    expect(() => loadData(temporaryDirectory)).toThrow('노출 없는 전환');
  });

  test('분석 일수에 따라 최근 자료만 집계한다', () => {
    const currentDate = new Date().toISOString().slice(0, 10);
    const oldDate = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const makeSession = (date, sessionId) => {
      const timestamp = `${date}T12:00:00.000Z`;
      const userId = `user-${sessionId}`;
      const base = {
        experimentName: 'resultStyleExperiment',
        userId,
        tier: 'general',
        variant: 'control',
        timestamp,
      };
      return [
        {
          recordType: 'session',
          sessionId,
          timestamp,
          calculationCount: 1,
          apiErrorCount: 0,
        },
        {
          recordType: 'event',
          sessionId,
          request: { ...base, type: 'exposure' },
        },
      ];
    };
    const records = [
      ...makeSession(oldDate, 'old'),
      ...makeSession(currentDate, 'current'),
    ];
    fs.writeFileSync(
      path.join(temporaryDirectory, 'sessions.jsonl'),
      `${records.map((record) => JSON.stringify(record)).join('\n')}\n`,
    );

    const summary = summarize(temporaryDirectory, { sinceDays: 7 });

    expect(summary.variants.control.sessions).toBe(1);
    expect(summary.sinceDate).toBeTruthy();
  });

  test('잘못된 분석 일수는 오류로 처리한다', () => {
    expect(() => summarize(temporaryDirectory, { sinceDays: 0 }))
      .toThrow('분석 일수는 1 이상의 정수');
  });
});
