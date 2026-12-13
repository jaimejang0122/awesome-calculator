const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const result = spawnSync('npm', ['audit', '--json'], {
  cwd: root,
  encoding: 'utf8',
  maxBuffer: 10 * 1024 * 1024,
});

if (result.error) {
  throw result.error;
}

let audit;
try {
  audit = JSON.parse(result.stdout);
} catch (error) {
  const details = result.stderr.trim() || error.message;
  throw new Error(`npm audit 결과가 올바른 JSON 형식이 아닙니다: ${details}`);
}

if (!audit.vulnerabilities || result.status > 1) {
  const details = audit.error?.summary || result.stderr.trim() || '알 수 없는 npm audit 오류입니다.';
  throw new Error(`npm audit에 실패했습니다: ${details}`);
}

const severityLabels = {
  info: '정보',
  low: '낮음',
  moderate: '보통',
  high: '높음',
  critical: '심각',
};

const vulnerabilities = Object.entries(audit.vulnerabilities)
  .map(([name, details]) => ({
    name,
    severity: severityLabels[details.severity] || details.severity,
    range: details.range || '해당 없음',
    fix: details.fixAvailable === true
      ? '가능'
      : details.fixAvailable
        ? '가능 (버전 업데이트)'
        : '불가',
  }))
  .sort((left, right) => left.name.localeCompare(right.name));

const total = audit.metadata?.vulnerabilities?.total ?? vulnerabilities.length;
const escapeCell = (value) => String(value).replaceAll('|', '\\|').replaceAll('\n', ' ');
const lines = [
  '## npm audit 결과',
  '',
  `**취약점 ${total}개**가 **패키지 ${vulnerabilities.length}개**에서 발견되었습니다.`,
  '',
  '| 패키지 | 심각도 | 취약 버전 범위 | 수정 가능 여부 |',
  '| --- | --- | --- | --- |',
];

if (vulnerabilities.length === 0) {
  lines.push('| 없음 | 해당 없음 | 해당 없음 | 해당 없음 |');
} else {
  for (const vulnerability of vulnerabilities) {
    lines.push(`| ${escapeCell(vulnerability.name)} | ${escapeCell(vulnerability.severity)} | ${escapeCell(vulnerability.range)} | ${escapeCell(vulnerability.fix)} |`);
  }
}

const report = `${lines.join('\n')}\n`;
process.stdout.write(report);

if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `vulnerabilities=${total}\n`);
}
