const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { formatCoverageSummary, writeCoverageSummary } = require('../scripts/coverage-summary');

describe('커버리지 요약', () => {
  const coverage = {
    total: {
      statements: { pct: 81.25 },
      branches: { pct: 82 },
      functions: { pct: 90 },
      lines: { pct: 84.5 },
    },
  };

  test('네 가지 측정값과 최소 기준을 표로 만든다', () => {
    expect(formatCoverageSummary(coverage)).toContain('| 분기 | 82.00% | 80% |');
    expect(formatCoverageSummary(coverage)).toContain('| 함수 | 90.00% | 80% |');
    expect(writeCoverageSummary(coverage)).toContain('## 코드 커버리지');
  });

  test('GitHub 작업 요약 파일에 표를 덧붙인다', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'coverage-summary-'));
    const outputPath = path.join(directory, 'summary.md');

    try {
      const report = writeCoverageSummary(coverage, outputPath);

      expect(fs.readFileSync(outputPath, 'utf8')).toBe(`${report}\n`);
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });
});
