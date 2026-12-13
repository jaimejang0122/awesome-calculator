const fs = require('node:fs');
const path = require('node:path');
const { chromium, expect } = require('@playwright/test');
const { getVariant } = require('../../flags');
const { createRandom } = require('./seeded-random');

const personasPath = path.join(__dirname, '../../experiments/lean/personas.json');
const outputDirectory = path.join(__dirname, '../../experiments/lean/usability');
const screenshotDirectory = path.join(outputDirectory, 'screenshots');
const pageUrl = 'https://jaimejang0122.github.io/awesome-calculator/';
const dataClassification = '합성 페르소나가 라이브 앱에서 수행한 Playwright 작업; 피드백 문장은 LLM 생성';

function expectedDisplay(value) {
  return `결과: ${value}`;
}

async function runUsabilitySessions() {
  const { personas } = JSON.parse(fs.readFileSync(personasPath, 'utf8'));
  fs.mkdirSync(screenshotDirectory, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const observations = [];
  const assignments = [];
  const random = createRandom(20261213);

  try {
    for (const persona of personas) {
      const variant = getVariant('resultStyleExperiment', {
        userId: persona.userId,
        tier: persona.tier,
      });
      const context = await browser.newContext({
        viewport: persona.id === 'senior-mobile' || persona.id === 'slow-network'
          ? { width: 390, height: 844 }
          : { width: 1280, height: 900 },
      });
      await context.grantPermissions(
        ['clipboard-read', 'clipboard-write'],
        { origin: new URL(pageUrl).origin },
      );
      await context.addInitScript(({ userId, tier }) => {
        localStorage.setItem('awesomeCalculatorUserId', userId);
        localStorage.setItem('awesomeCalculatorTier', tier);
      }, { userId: persona.userId, tier: persona.tier });
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', (error) => pageErrors.push(error.message));
      const apiResponses = [];
      page.on('response', (response) => {
        if (new URL(response.url()).hostname === 'awesome-calculator-rub6.onrender.com') {
          apiResponses.push({ status: response.status(), url: response.url() });
        }
      });
      const navigationStarted = Date.now();
      await page.goto(pageUrl, { waitUntil: 'domcontentloaded', timeout: 90000 });
      await expect(page.locator('#variant-status'))
        .toContainText(/\((control|treatment)\)/, { timeout: 90000 });
      const navigationElapsedMs = Date.now() - navigationStarted;
      const actualVariant = await page.locator('#variant-status').textContent();
      if (!actualVariant.includes(`(${variant})`)) {
        throw new Error(`${persona.id}의 라이브 variant가 예상과 다릅니다: ${actualVariant}`);
      }

      assignments.push({
        personaId: persona.id,
        userId: persona.userId,
        tier: persona.tier,
        variant,
      });

      for (const scenario of persona.scenarios) {
        const startedAt = Date.now();
        await page.locator('#first-number').fill(String(scenario.a));
        await page.locator('#operation').selectOption(scenario.operation);
        await page.locator('#second-number').fill(String(scenario.b));
        await page.getByRole('button', { name: '계산하기' }).click();
        await expect.poll(
          async () => {
            const text = await page.locator('#result').textContent();
            return text.startsWith('결과: ') || text === '계산 결과를 가져오지 못했습니다.';
          },
          { timeout: 90000 },
        ).toBe(true);
        const elapsedMs = Date.now() - startedAt;
        const resultText = (await page.locator('#result').textContent()).trim();
        const success = resultText === expectedDisplay(scenario.expectedResult);
        const copied = persona.scenarios[0].id === scenario.id
          && variant === 'treatment'
          && success
          && random() < persona.behavior.copyButtonUseProbability;
        if (copied) {
          await page.getByRole('button', { name: '결과 복사' }).click();
          await expect(page.locator('#event-status')).toContainText('계산 결과를 복사했습니다.');
        }
        const screenshotPath = path.join(
          screenshotDirectory,
          `${persona.id}-${scenario.id}.png`,
        );
        await page.screenshot({ path: screenshotPath, fullPage: true });
        observations.push({
          recordType: 'playwright-observation',
          dataClassification,
          personaId: persona.id,
          userId: persona.userId,
          tier: persona.tier,
          variant,
          scenarioId: scenario.id,
          operation: scenario.operation,
          inputs: [scenario.a, scenario.b],
          expectedResult: scenario.expectedResult,
          observedResult: resultText,
          success,
          copied,
          elapsedMs,
          navigationElapsedMs,
          apiResponses: [...apiResponses],
          pageErrors: [...pageErrors],
          screenshot: `screenshots/${path.basename(screenshotPath)}`,
          observedAt: new Date().toISOString(),
        });
        process.stdout.write(
          `${persona.id}/${scenario.id}: ${success ? '성공' : '실패'}, ${elapsedMs}ms, ${variant}\n`,
        );
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }

  fs.writeFileSync(
    path.join(outputDirectory, 'observations.jsonl'),
    `${observations.map((observation) => JSON.stringify(observation)).join('\n')}\n`,
  );
  fs.writeFileSync(
    path.join(outputDirectory, 'variant-assignments.json'),
    `${JSON.stringify({
      dataClassification: '실제 라이브 /flags 응답을 화면에 표시된 값으로 확인한 합성 페르소나 할당',
      pageUrl,
      assignments,
    }, null, 2)}\n`,
  );
  const failedTasks = observations.filter((observation) => !observation.success);
  if (failedTasks.length > 0) {
    throw new Error(`${failedTasks.length}개 Playwright 과업이 실패했습니다.`);
  }
  return { observations, assignments };
}

if (require.main === module) {
  runUsabilitySessions().catch((error) => {
    process.stderr.write(`라이브 사용성 실행 실패: ${error.message}\n`);
    process.exitCode = 1;
  });
}

module.exports = { expectedDisplay, runUsabilitySessions };
