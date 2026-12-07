/*
Copyright 2025 ODK Central Developers
See the NOTICE file at the top-level directory of this distribution and at
https://github.com/getodk/central-frontend/blob/master/NOTICE.

This file is part of ODK Central. It is subject to the license terms in
the LICENSE file found in the top-level directory of this distribution and at
https://www.apache.org/licenses/LICENSE-2.0. No part of ODK Central,
including this file, may be copied, modified, propagated, or distributed
except according to the terms contained in the LICENSE file.
*/

import VueI18nPlugin from '@intlify/unplugin-vue-i18n/vite';
import vue from '@vitejs/plugin-vue';
import { FontExtractor } from 'vite-font-extractor-plugin';
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'url';
import { readFileSync } from 'fs';
import { playwright } from '@vitest/browser-playwright'

const __dirname = dirname(fileURLToPath(import.meta.url));
const webFormsPackage = JSON.parse(
  readFileSync(resolve(__dirname, 'packages/web-forms/package.json'), 'utf-8')
);

// NOTE: must match the regex paths defined in Nginx
// matches public link paths and Enketo style paths, eg: /f/{enketoId}?st={token}
const WF_PUBLIC_FORM_REGEX = /^\/f\//;

// NOTE: must match the regex paths defined in Nginx
// matches restful forms paths, eg: /projects/{projectId}/forms/{formId}/submissions/{submissionId}/edit
const WF_REST_REGEX = /^\/projects\/\d+\/forms\/[^/]+(?:\/draft)?(?:\/preview|\/submissions\/new(?:\/offline)?\/?|\/submissions\/[^/]+\/edit)\/?/;

// The default is es2020, but we need es2022 or later because Web Forms uses
// top-level await.
const buildTarget = 'es2022';

// Requests to forward to nginx
const proxyPaths = [
  '/v1',
  '/-',
  '/enketo-passthrough',
  '/client-config.json',
  '/version.txt'
];
const devServer = {
  // To make dev server accessible using devcontainers
  // bind it on `127.0.0.1` instead of `localhost` (default).
  // See https://github.com/vitejs/vite/issues/16522
  host: '127.0.0.1',
  port: 8989,
  proxy: Object.fromEntries(proxyPaths.map(path => [path, 'http://localhost:8686'])),
  // Because we proxy to nginx, which itself proxies to Backend and other
  // things, the dev server doesn't need to allow CORS. CORS is already limited
  // by default, but we just don't need it at all.
  cors: false
};

// used to route requests to the right app in development
const devAppRouter = () => ({
  name: 'dev-app-router',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (WF_PUBLIC_FORM_REGEX.test(req.url) || WF_REST_REGEX.test(req.url)) {
        req.url = '/apps/forms/index.html';
      }
      next();
    })
  }
});

export default defineConfig(({ mode }) => {
  // Default to 'central' if not specified, or 'all' during `vite dev`
  const targetApp = process.env.BUILD_APP || (mode === 'development' ? 'dev' : 'central');
  const isForms = targetApp === 'forms';
  const isCentral = targetApp === 'central';

  return {
    envPrefix: ['VITE_'],
    plugins: [
      vue(),
      ...(targetApp === 'dev' ? [devAppRouter()] : []),
      FontExtractor({
        type: 'auto',
        cache: true,
        ignore: ['Roboto']
      }),
      // ONLY load VitePWA for the forms build (or dev if desired)
      ...(isForms ? [
        VitePWA({
          registerType: 'autoUpdate',
          manifest: {
            name: 'ODK Web Forms',
            short_name: 'ODK Forms',
            start_url: '/',
            scope: '/',
            display: 'standalone',
          },
          workbox: {
            globPatterns: ['**/*.{js,css,html,woff,woff2,ico,png,svg,wasm}'],
            navigateFallback: '/apps/forms/index.html',
            navigateFallbackAllowlist: [WF_PUBLIC_FORM_REGEX, WF_REST_REGEX]
          }
        })
      ] : []),
      VueI18nPlugin({
        include: resolve(dirname(fileURLToPath(import.meta.url)), './apps/central/src/locales/**'),
        compositionOnly: false,
        defaultSFCLang: 'json5',
        fullInstall: false,
        dropMessageCompiler: true
      })
    ],
    resolve: {
      alias: {
        '@getodk/common': resolve(__dirname, './packages/common/src'),
        '@getodk/web-forms': resolve(__dirname, './packages/web-forms/src'),
        '@getodk/xforms-engine': resolve(__dirname, './packages/xforms-engine/src'),
        '@getodk/xpath': resolve(__dirname, './packages/xpath/src'),
        'primevue/menuitem': 'primevue/menu',
      }
    },
    define: {
      __WEB_FORMS_VERSION__: JSON.stringify(webFormsPackage.version)
    },
    build: {
      target: buildTarget,
      reportCompressedSize: mode === 'production',
      cssCodeSplit: false,
      emptyOutDir: isCentral, // don't wipe dist/ when the forms app builds
      rollupOptions: {
        input: targetApp === 'dev' ?
          {
            main: resolve(import.meta.dirname, 'index.html'),
            forms: resolve(import.meta.dirname, 'apps/forms/index.html'),
          }
          : isForms
            ? { forms: resolve(import.meta.dirname, 'apps/forms/index.html') }
            : { main: resolve(import.meta.dirname, 'index.html') },
        output: {
          // Put all JS/CSS/assets for each app into its own isolated folder
          entryFileNames: `assets/${targetApp}/[name]-[hash].js`,
          chunkFileNames: `assets/${targetApp}/[name]-[hash].js`,
          assetFileNames: `assets/${targetApp}/[name]-[hash].[ext]`,
        },
        onwarn(warning, warn) {
          if (warning.code === 'EVAL' && warning.id?.endsWith('web-tree-sitter/tree-sitter.js')) {
            return;
          }
          warn(warning);
        },
      },
    },
    test: {
      environment: 'jsdom',
      browser: {
        enabled: true,
        headless: true,
        screenshotFailures: false,
        provider: playwright(),
        instances: [{ browser: 'chromium' }],
      },
    },
    // Not sure why this is needed in addition to build.target above and why it's
    // only an issue in development. `npm run dev` doesn't work without this.
    optimizeDeps: mode === 'development'
      ? { esbuildOptions: { target: buildTarget } }
      : {},
    server: devServer
  };
});
