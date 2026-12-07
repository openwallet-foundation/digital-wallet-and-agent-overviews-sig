import { test, expect } from '@playwright/test';

test.describe('Home Page', () => {
  test('should display the home page', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Digital Wallet|Wallet and Agent/i);
  });

  test('should have navigation links', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: /wallets/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /dependencies/i })).toBeVisible();
  });
});

test.describe('Wallets Page', () => {
  test('should display the configured columns', async ({ page }) => {
    await page.goto('/wallets');
    await expect(page.getByRole('columnheader', { name: 'Name' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Credential Formats' })).toBeAttached();
    await expect(page.locator('tr.mat-mdc-row').first()).toBeVisible();
  });

  test('should filter by the url fragment', async ({ page }) => {
    const filter = encodeURIComponent(JSON.stringify({ credentialFormats: ['mdoc'] }));
    await page.goto(`/wallets#${filter}`);
    await expect(page.getByText('Credential Formats: MDOC')).toBeVisible();
    const rows = page.locator('tr.mat-mdc-row');
    await expect(rows.first()).toBeVisible();
    const all = await page.locator('tr.mat-mdc-row').count();
    await page.goto('/wallets');
    await expect(page.locator('tr.mat-mdc-row').first()).toBeVisible();
    expect(await page.locator('tr.mat-mdc-row').count()).toBeGreaterThan(all);
  });

  test('should show a wallet with its supported technologies', async ({ page }) => {
    await page.goto('/wallets/eudiplo');
    await expect(page.getByRole('heading', { name: 'Eudiplo' })).toBeVisible();
    await expect(page.getByText('Supported technologies')).toBeVisible();
    await expect(page.getByRole('link', { name: 'SD-JWT VC' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Suggest a change/ })).toBeVisible();
  });

  test('should generate the json of a new wallet', async ({ page }) => {
    await page.goto('/wallets#add');
    await expect(page.getByRole('heading', { name: /Add a wallet or agent/ })).toBeVisible();
    await page.getByLabel('Name').first().fill('My Wallet');
    await expect(page.locator('textarea[readonly]')).toHaveValue(/"name": "My Wallet"/);
  });
});

test.describe('Technology categories', () => {
  test('should display credential profiles', async ({ page }) => {
    await page.goto('/credential-profiles');
    await expect(page.getByRole('heading', { name: 'Credential Profiles' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'HAIP', exact: true })).toBeVisible();
  });

  test('should display a resource with the wallets supporting it', async ({ page }) => {
    await page.goto('/resources/credential-formats/sd-jwt-vc');
    await expect(page.getByText(/Supported by \d+ wallets and agents/)).toBeVisible();
  });

  test('should redirect links of the previous version', async ({ page }) => {
    await page.goto('/resources/Credential%20Format/SD-JWT%20VC');
    await expect(page).toHaveURL(/\/resources\/credential-formats\/sd-jwt-vc$/);
  });
});

test.describe('Definitions', () => {
  test('should render every category from the config', async ({ page }) => {
    await page.goto('/definitions');
    await expect(page.getByRole('heading', { name: 'Status Management', level: 2 })).toBeVisible();
    await expect(page.locator('#presentation-protocols--channel')).toContainText('Proximity');
    await expect(page.locator('#wallets--productType')).toBeAttached();
  });

  test('should open the definition linked from a resource detail page', async ({ page }) => {
    await page.goto('/resources/presentation-protocols/w3c-digital-credentials-api');
    await page
      .locator('dt', { hasText: 'Channel' })
      .getByRole('link', { name: 'Definition' })
      .click();
    await expect(page).toHaveURL(/\/definitions\/presentation-protocols\/channel$/);
    const definition = page.locator('#presentation-protocols--channel');
    await expect(definition).toHaveClass(/target/);
    await expect(definition.getByRole('heading', { name: 'Channel' })).toBeInViewport();
  });

  test('should redirect title based links of the previous version', async ({ page }) => {
    await page.goto('/definitions/Credential%20Profile/Status%20Algorithm');
    await expect(page).toHaveURL(/\/definitions\/credential-profiles\/statusManagement$/);
    await expect(page.locator('#credential-profiles--statusManagement')).toBeInViewport();
  });
});

test.describe('Public API', () => {
  test('should serve the catalog', async ({ request }) => {
    const response = await request.get('/api/wallets.json');
    expect(response.ok()).toBeTruthy();
    const wallets = await response.json();
    expect(wallets.length).toBeGreaterThan(0);
    expect(wallets[0].support).toBeDefined();
  });
});

test.describe('Dependencies Page', () => {
  test('should display dependencies list', async ({ page }) => {
    await page.goto('/dependencies');
    await expect(page.locator('body')).toContainText(/dependenc/i);
  });
});

test.describe('Case Studies Page', () => {
  test('should display case studies', async ({ page }) => {
    await page.goto('/case-studies');
    await expect(page.locator('body')).toContainText(/case|stud/i);
  });
});
