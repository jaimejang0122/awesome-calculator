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
  throw new Error(`npm audit did not return valid JSON: ${details}`);
}

if (!audit.vulnerabilities || result.status > 1) {
  const details = audit.error?.summary || result.stderr.trim() || 'Unknown npm audit failure.';
  throw new Error(`npm audit failed: ${details}`);
}

const vulnerabilities = Object.entries(audit.vulnerabilities)
  .map(([name, details]) => ({
    name,
    severity: details.severity,
    range: details.range || '—',
    fix: details.fixAvailable === true
      ? 'Yes'
      : details.fixAvailable
        ? 'Yes (version update)'
        : 'No',
  }))
  .sort((left, right) => left.name.localeCompare(right.name));

const total = audit.metadata?.vulnerabilities?.total ?? vulnerabilities.length;
const escapeCell = (value) => String(value).replaceAll('|', '\\|').replaceAll('\n', ' ');
const lines = [
  '## npm audit',
  '',
  `Detected **${total} vulnerabilities** across **${vulnerabilities.length} packages**.`,
  '',
  '| Package | Severity | Vulnerable range | Fix available |',
  '| --- | --- | --- | --- |',
];

if (vulnerabilities.length === 0) {
  lines.push('| None | — | — | — |');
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
