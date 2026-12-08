import type { Component } from 'vue';
import { createApp } from 'vue';
import PrimeVue from 'primevue/config';
import { odkThemePreset } from '../../../packages/web-forms/src/odk-theme-preset';
import { registerSW } from 'virtual:pwa-register';

import { DEFAULT_MAP_PROVIDER, type MapProvider, webFormsPlugin } from '@getodk/web-forms';
import Forms from './Forms.vue';

import router from './router';
import { i18n } from './i18n';
import initSentry from './utils/sentry';
import { MAP_PROVIDER } from './utils/injection-keys';
import { get as getClientConfig } from './db/client-config.ts';

import './assets/style.scss';

const resolveMapProvider = (googleMapsKey: string | undefined): MapProvider => {
  return googleMapsKey ? { name: 'google', apiKey: googleMapsKey } : DEFAULT_MAP_PROVIDER;
};

const clientConfig = await getClientConfig();

registerSW({
  onRegisterError(error) {
    if (error instanceof Error && (error.name === 'InvalidStateError' || error.name === 'AbortError')) {
      return;
    }
    // eslint-disable-next-line no-console
    console.error('Service worker registration failed: ', error);
  }
});

const app = createApp(Forms as Component);
initSentry(app, 'web-forms', clientConfig.sentryDsn);
app.provide(MAP_PROVIDER, resolveMapProvider(clientConfig.googleMapsKey));
app.use(PrimeVue, { theme: { preset: odkThemePreset, options: { darkModeSelector: false } } });
app.use(webFormsPlugin);
app.use(i18n);
app.use(router);
app.mount('#forms-app');
