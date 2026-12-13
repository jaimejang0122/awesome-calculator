const fs = require('node:fs');

const coverageMetrics = [
  ['statements', '문장'],
  ['branches', '분기'],
  ['functions', '함수'],
  ['lines', '줄'],
];

function formatCoverageSummary(coverage) {
  const rows = coverageMetrics.map(([key, label]) => (
    `| ${label} | ${coverage.total[key].pct.toFixed(2)}% | 80% |`
  ));

  return [
    '## 코드 커버리지',
    '',
    '| 항목 | 측정값 | 최소 기준 |',
    '| --- | ---: | ---: |',
    ...rows,
  ].join('\n');
}

function writeCoverageSummary(coverage, outputPath) {
  const report = formatCoverageSummary(coverage);
  if (outputPath) {
    fs.appendFileSync(outputPath, `${report}\n`);
  }
  return report;
}

module.exports = {
  formatCoverageSummary,
  writeCoverageSummary,
};
