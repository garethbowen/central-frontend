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

  test.only('loads form', async ({ page, context }) => {


    
    context.on('serviceworker', worker => {
      console.log('SW Worker attached:', worker.url());
      worker.on('console', msg => console.log(`[SW ${msg.type()}]:`, msg.text()));
      worker.on('pageerror', err => console.error('[SW UNCAUGHT ERROR]:', err));
    });
    // const cdp = await context.newCDPSession(page);
    // await cdp.send('Target.setAutoAttach', {
    //   autoAttach: true,
    //   waitForDebuggerOnStart: false,
    //   flatten: true,
    // });

    // // cdp.on('Runtime.exceptionThrown', params => {
    // //   console.error('[CDP EXCEPTION]:', JSON.stringify(params.exceptionDetails, null, 2));
    // // });
    // await cdp.send('ServiceWorker.enable');
    // cdp.on('ServiceWorker.workerErrorReported', ({ errorMessage }) => {
    //   console.error('[SW INTERNAL ERROR]:', JSON.stringify(errorMessage, null, 2));
    // });

    await login(page);

    const swDiag = await page.evaluate(async () => {
      const res = await fetch('/sw.js');
      return {
        swSupported: 'serviceWorker' in navigator,
        controller: navigator.serviceWorker?.controller,
        existingRegs: (await navigator.serviceWorker?.getRegistrations())?.length,
        swStatus: res.status,
        swRedirected: res.redirected,
        swUrl: res.url,
        swContentType: res.headers.get('content-type'),
        swServiceWorkerAllowed: res.headers.get('service-worker-allowed'),
      };
    });
    console.log('SW Diagnostics:', swDiag);

    const storageStatus = await page.evaluate(async () => {
      try {
        const est = await navigator.storage.estimate();
        return { ok: true, quota: est.quota };
      } catch (e) {
        return { ok: false, name: e.name, message: e.message };
      }
    });
    console.log('Firefox Storage Estimate:', JSON.stringify(storageStatus));

    await page.addInitScript(() => {
      
      const origRegister = navigator.serviceWorker.register.bind(navigator.serviceWorker);
      navigator.serviceWorker.register = async (...args) => {
        console.log('SW REGISTER CALLED:', JSON.stringify(args));
        if (document.readyState === 'loading') {
          await new Promise((resolve) => window.addEventListener('DOMContentLoaded', resolve, { once: true }));
        }
        console.log('Context check:', {
          href: window.location.href,
          isTop: window === window.top,
          visibility: document.visibilityState,
          readyState: document.readyState,
        });

        try {
          const reg = await origRegister(...args);
          console.log('SW REGISTER SUCCESS:', reg.scope);
          const worker = reg.installing || reg.waiting || reg.active;
          console.log('Initial SW state:', worker?.state);
  
          worker?.addEventListener('statechange', () => {
            console.log('SW state changed to:', worker.state);
          });
          return reg;
        } catch (err) {
          console.error('SW REGISTER FAILED:', err.name, err.message);
          throw err;
        }
      };
    });

    page.on('console', msg => console.log(`[Browser ${msg.type()}]:`, msg.text()));
    page.on('pageerror', err => console.error('[Uncaught Page Error]:', err));
    page.on('response', response => {
      if (response.status() === 404) {
        console.error('404 URL:', response.url());
      }
    });

    await page.goto(`${appUrl}/projects/${projectId}/forms/${form.xmlFormId}/submissions/new`);

    await expect(page.getByRole('heading', { name: form.name })).toBeVisible();

    const isSecure = await page.evaluate(() => window.isSecureContext);
    expect(isSecure).toBeTruthy();
    console.log('isSecure', isSecure);


    // const swText = await (await page.request.get('http://localhost:80/sw.js')).text();

    // Extract all "url": "..." entries from Workbox's precacheAndRoute([...])
    // const urls = [...swText.matchAll(/url:\s*["']([^"']+)["']/g)].map(m => m[1]);
    // console.log(`Found ${urls.length} precached URLs`);

    // for (const u of urls) {
    //   const fullUrl = new URL(u, 'http://localhost:80').href;
    //   const res = await page.request.get(fullUrl, { maxRedirects: 0 });
    //   if (res.status() !== 200) {
    //     console.error(`PRECACHE FAILED [${res.status()}]: ${fullUrl}`);
    //   }
    //   const vary = res.headers()['vary'];
    //   if (vary && vary.includes('*')) {
    //     console.error(`VARY * FOUND ON: ${u} -> Vary: ${vary}`);
    //   }
    // }

    // wait for sw to activate
    await page.evaluate(async () => {
      // console.log('evaluating');

      // const regs = await navigator.serviceWorker.getRegistrations();
      // console.log(JSON.stringify(regs.map(r => ({
      //   scope: r.scope,
      //   installing: r.installing?.state,
      //   waiting: r.waiting?.state,
      //   active: r.active?.state,
      // })), null, 2));

      const registration = await navigator.serviceWorker.ready;
      // console.log('registration', registration.active?.state);
      return registration.active?.state === 'activated';
    });


    // const cachedHtmlHeaders = await page.evaluate(async () => {
    //   const keys = await caches.keys();
    //   for (const key of keys) {
    //     const cache = await caches.open(key);
    //     const requests = await cache.keys();
    //     for (const req of requests) {
    //       if (req.url.endsWith('.html') || req.url.includes('index.html')) {
    //         const res = await cache.match(req);
    //         return {
    //           cacheName: key,
    //           url: req.url,
    //           csp: res?.headers.get('content-security-policy'),
    //         };
    //       }
    //     }
    //   }
    //   return 'No HTML found in cache';
    // });
    // console.log('CACHED HTML:', cachedHtmlHeaders);

    // go offline
    await context.setOffline(true);

    // reload
    await page.reload();
    await expect(page.getByRole('heading', { name: form.name })).toBeVisible();

    // reset
    await context.setOffline(false);
  });
});
