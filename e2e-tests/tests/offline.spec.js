import { expect } from '@playwright/test';
import BackendClient from '../backend-client';
import { login, test } from '../util';

const appUrl = process.env.ODK_URL;
const projectId = process.env.PROJECT_ID;

let form;
let backendClient;

test.beforeAll(async ({ playwright }, testInfo) => {
  backendClient = new BackendClient(playwright, `${testInfo.project.name}_wf`);
  await backendClient.alwaysHideModal();
  form = await backendClient.createFormWithExternalSecondaryInstance();
});

test.afterAll(async () => {
  await backendClient.dispose();
});

test.describe('Offline features', () => {

  // TODO test public forms cache too

  test.beforeEach(({ allowedLogs }) => {
    allowedLogs.push((_, normalisedMsg) => {
      return normalisedMsg === 'Failed to load resource: net::ERR_INTERNET_DISCONNECTED';
    });
  });

  test('loads form', async ({ page, context }) => {

    await login(page);

    await page.goto(`${appUrl}/projects/${projectId}/forms/${form.xmlFormId}/submissions/new`);

    await expect(page.getByRole('heading', { name: form.name })).toBeVisible();

    // wait for sw to activate
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return registration.active?.state === 'activated';
    });

    // go offline
    await context.setOffline(true);

    // reload
    await page.reload();
    await expect(page.getByRole('heading', { name: form.name })).toBeVisible();

    // reset
    await context.setOffline(false);
  });
});
