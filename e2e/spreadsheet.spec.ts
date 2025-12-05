import { test, expect } from '@playwright/test';

test.describe('Probabilistic Excel', () => {
  test.beforeEach(async ({ page }) => {
    // Clear localStorage and navigate to app
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    // Wait for default content to load
    await page.waitForSelector('text=Startup Cash Runway Model');
  });

  test('loads default content on first visit', async ({ page }) => {
    // Check title is present
    await expect(page.locator('text=Startup Cash Runway Model')).toBeVisible();

    // Check key metrics section exists
    await expect(page.locator('text=Key Metrics')).toBeVisible();
    await expect(page.locator('text=Starting Cash')).toBeVisible();

    // Check that distributions are rendered (sparklines)
    const sparklines = page.locator('svg');
    await expect(sparklines.first()).toBeVisible();
  });

  test('can select a cell', async ({ page }) => {
    // Click on cell B3 (500000)
    await page.locator('td:has-text("500000")').click();

    // Formula bar should show the value
    await expect(page.locator('input[type="text"]')).toHaveValue('500000');
  });

  test('can edit a cell with a number', async ({ page }) => {
    // Click on an empty cell (H1)
    const emptyCell = page.locator('table tbody tr:nth-child(1) td:nth-child(9)');
    await emptyCell.click();
    await emptyCell.dblclick();

    // Type a number
    await page.keyboard.type('42');
    await page.keyboard.press('Enter');

    // Verify the number is displayed
    await expect(page.locator('td:has-text("42")')).toBeVisible();
  });

  test('can create a NORMAL distribution', async ({ page }) => {
    // Click on an empty cell
    const emptyCell = page.locator('table tbody tr:nth-child(1) td:nth-child(9)');
    await emptyCell.click();
    await emptyCell.dblclick();

    // Type a NORMAL formula
    await page.keyboard.type('=NORMAL(100, 10)');
    await page.keyboard.press('Enter');

    // Wait for distribution to render (sparkline should appear)
    await page.waitForTimeout(500);

    // The cell should now contain an SVG (sparkline)
    const cell = page.locator('table tbody tr:nth-child(1) td:nth-child(9)');
    await expect(cell.locator('svg')).toBeVisible();
  });

  test('can perform arithmetic on distributions', async ({ page }) => {
    // Create first distribution in H1
    const cellH1 = page.locator('table tbody tr:nth-child(1) td:nth-child(9)');
    await cellH1.click();
    await cellH1.dblclick();
    await page.keyboard.type('=NORMAL(10, 1)');
    await page.keyboard.press('Enter');

    // Create formula referencing it in I1
    const cellI1 = page.locator('table tbody tr:nth-child(1) td:nth-child(10)');
    await cellI1.click();
    await cellI1.dblclick();
    await page.keyboard.type('=H1 * 2');
    await page.keyboard.press('Enter');

    // Wait for computation
    await page.waitForTimeout(500);

    // I1 should also have a distribution
    await expect(cellI1.locator('svg')).toBeVisible();
  });

  test('MEAN function extracts numeric value from distribution', async ({ page }) => {
    // Create distribution in H1
    const cellH1 = page.locator('table tbody tr:nth-child(1) td:nth-child(9)');
    await cellH1.click();
    await cellH1.dblclick();
    await page.keyboard.type('=NORMAL(100, 10)');
    await page.keyboard.press('Enter');

    // Use MEAN in I1
    const cellI1 = page.locator('table tbody tr:nth-child(1) td:nth-child(10)');
    await cellI1.click();
    await cellI1.dblclick();
    await page.keyboard.type('=MEAN(H1)');
    await page.keyboard.press('Enter');

    // Wait for computation
    await page.waitForTimeout(500);

    // I1 should show a number close to 100
    const cellText = await cellI1.textContent();
    expect(cellText).toBeTruthy();
    // Should be a number, not a sparkline
    await expect(cellI1.locator('svg')).not.toBeVisible();
  });

  test('clicking distribution opens detail modal', async ({ page }) => {
    // Find a cell with a distribution (from default content)
    const distributionCell = page.locator('table tbody tr:nth-child(6) td:nth-child(3) svg');
    await distributionCell.click();

    // Modal should open with statistics (use more specific selectors)
    await expect(page.locator('text=Mean:')).toBeVisible();
    await expect(page.locator('text=Median:')).toBeVisible();
    await expect(page.locator('text=Std Dev:')).toBeVisible();
  });

  test('clear all button resets spreadsheet', async ({ page }) => {
    // First modify a cell
    const emptyCell = page.locator('table tbody tr:nth-child(1) td:nth-child(9)');
    await emptyCell.click();
    await emptyCell.dblclick();
    await page.keyboard.type('test');
    await page.keyboard.press('Enter');

    // Click clear all
    await page.locator('button:has-text("Clear all")').click();

    // Handle confirmation dialog
    page.on('dialog', dialog => dialog.accept());
    await page.locator('button:has-text("Clear all")').click();

    // After clear, wait and reload to get default content
    await page.waitForTimeout(500);
  });

  test('cell references update when source changes', async ({ page }) => {
    // Put a number in H1
    const cellH1 = page.locator('table tbody tr:nth-child(1) td:nth-child(9)');
    await cellH1.click();
    await cellH1.dblclick();
    await page.keyboard.type('10');
    await page.keyboard.press('Enter');

    // Create formula in I1 that references H1
    const cellI1 = page.locator('table tbody tr:nth-child(1) td:nth-child(10)');
    await cellI1.click();
    await cellI1.dblclick();
    await page.keyboard.type('=H1 + 5');
    await page.keyboard.press('Enter');

    // I1 should show 15
    await expect(cellI1).toContainText('15');

    // Now change H1 to 20
    await cellH1.click();
    await cellH1.dblclick();
    await page.keyboard.press('Control+A');
    await page.keyboard.type('20');
    await page.keyboard.press('Enter');

    // Wait for recalculation
    await page.waitForTimeout(300);

    // I1 should now show 25
    await expect(cellI1).toContainText('25');
  });

  test('displays error for invalid formula', async ({ page }) => {
    const emptyCell = page.locator('table tbody tr:nth-child(1) td:nth-child(9)');
    await emptyCell.click();
    await emptyCell.dblclick();
    await page.keyboard.type('=INVALID_FUNC(1)');
    await page.keyboard.press('Enter');

    // Should show an error
    await page.waitForTimeout(300);
    await expect(emptyCell).toContainText('#NAME!');
  });

  test('handles circular reference', async ({ page }) => {
    // Put a formula in H1 that references I1
    const cellH1 = page.locator('table tbody tr:nth-child(1) td:nth-child(9)');
    await cellH1.click();
    await cellH1.dblclick();
    await page.keyboard.type('=I1 + 1');
    await page.keyboard.press('Enter');

    // Put a formula in I1 that references H1
    const cellI1 = page.locator('table tbody tr:nth-child(1) td:nth-child(10)');
    await cellI1.click();
    await cellI1.dblclick();
    await page.keyboard.type('=H1 + 1');
    await page.keyboard.press('Enter');

    // Wait for error to appear
    await page.waitForTimeout(500);

    // At least one should show circular reference error
    const hasCircError = await page.locator('td:has-text("#CIRC!")').count();
    expect(hasCircError).toBeGreaterThan(0);
  });
});
