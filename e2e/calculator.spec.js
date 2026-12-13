const { test, expect } = require('@playwright/test');

async function setUser(page, userId, tier = 'general') {
  await page.addInitScript(({ storedUserId, storedTier }) => {
    localStorage.setItem('awesomeCalculatorUserId', storedUserId);
    localStorage.setItem('awesomeCalculatorTier', storedTier);
  }, { storedUserId: userId, storedTier: tier });
}

test.describe('계산기 브라우저 동작', () => {
  test('두 수를 더해 결과를 표시한다', async ({ page }) => {
    await page.goto('/');
    await page.locator('#first-number').fill('2');
    await page.locator('#second-number').fill('3');
    await page.getByRole('button', { name: '계산하기' }).click();

    await expect(page.locator('#result')).toHaveText(
      process.env.FORCE_FAILURE === 'true' ? '의도된 실패' : '결과: 5',
    );
  });

  test('베타 등급으로 바꾸면 거듭제곱 연산을 사용할 수 있다', async ({ page }) => {
    await setUser(page, 'e2e-beta-user');
    await page.goto('/');
    await page.locator('#user-tier').selectOption('beta');
    await expect(page.locator('#power-option')).toHaveJSProperty('hidden', false);
    await page.locator('#first-number').fill('2');
    await page.locator('#second-number').fill('3');
    await page.locator('#operation').selectOption('power');
    await page.getByRole('button', { name: '계산하기' }).click();

    await expect(page.locator('#result')).toHaveText('결과: 8');
  });

  test('treatment 사용자는 강조 결과와 복사 버튼을 본다', async ({ page }) => {
    await setUser(page, 'e2e-treatment-user-3');
    await page.goto('/');
    await expect(page.locator('#variant-status')).toContainText('개선안');
    await page.locator('#first-number').fill('4');
    await page.locator('#second-number').fill('6');
    await page.getByRole('button', { name: '계산하기' }).click();

    await expect(page.locator('#result')).toHaveText('결과: 10');
    await expect(page.locator('#result')).toHaveClass(/result-treatment/);
    await expect(page.getByRole('button', { name: '결과 복사' })).toBeVisible();
  });
});
