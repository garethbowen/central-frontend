import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enableAutoUnmount, mount, flushPromises, VueWrapper } from '@vue/test-utils';
import { useRoute, createRouter, createWebHistory, type RouteLocationNormalizedLoadedGeneric } from 'vue-router';
import { i18n } from '../../src/i18n.ts';
import PrimeVue from 'primevue/config';
import Submission from '../../src/components/submission.vue';
import { h } from 'vue';
import { clearAllTables } from '../db/clear.ts';

vi.mock('vue-router', async () => {
  const actual = await vi.importActual('vue-router');
  return {
    ...actual,
    useRoute: vi.fn(),
  };
});

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div>Home</div>' } }],
});

describe('Submission', () => {

  enableAutoUnmount(afterEach);

  beforeEach(async () => {
    await clearAllTables();
  });
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  const mountComponent = async (): Promise<VueWrapper<InstanceType<typeof Submission>>> => {
    const component = mount(Submission, {
      global: {
        plugins: [router, i18n, PrimeVue],
        stubs: {
          WebFormRenderer: { render: () => h('div', { class: 'odk-form' }) },
          Dialog: { render: () => h('div', { class: 'p-dialog' }) },
        }
      },
      props: {
        draft: false,
        actionType: 'new'
      },
      params: {
        projectId: 123
      },
    });
    await flushPromises();
    return component;
  };

  interface MockRequestOptions {
    formState: 'closed' | 'closing' | 'open';
  }

  const waitForForm = async (component: VueWrapper<InstanceType<typeof Submission>>) => {
    await vi.waitFor(() => {
      const form = component.find('.odk-form');
      expect(form.exists()).to.equal(true);
    });
  };

  const waitForDialog = async (component: VueWrapper<InstanceType<typeof Submission>>) => {
    await vi.waitFor(() => {
      const dialog = component.find('.p-dialog');
      expect(dialog.exists()).to.equal(true);
    });
  };
  
  describe('given projectid and form id', () => {

    const mockRoute = (name?: string) => {
      vi.mocked(useRoute).mockReturnValue({
        name: name ?? 'SubmissionNew',
        params: { projectId: '123', xmlFormId: 'myform' },
        query: {},
        path: '/submission'
      } as unknown as RouteLocationNormalizedLoadedGeneric);
    };
  
    const mockRequests = (options?: MockRequestOptions) => {
      vi.stubGlobal('fetch', vi.fn()
        // get project
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({
            id: 123,
            verbs: ['form.read', 'open_form.read', 'submission.create', 'submission.read', 'submission.update']
          }),
        })
        // get form
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({
            name: 'my form',
            version: '2.2',
            xmlFormId: 'myform',
            projectId: 123,
            enketoId: 'myformenketoid',
            state: options?.formState ?? 'open',
            publishedAt: '2025',
            webformsEnabled: true,
          }),
        })
        // get form attachments
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve([]),
        })
        // get form xml
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          text: () => Promise.resolve('<root/>'),
        }));
    };

    it('should show ODK Web Form', async () => {
      mockRequests();
      mockRoute();

      const component = await mountComponent();
      await waitForForm(component);
      expect(fetch).toHaveBeenCalledTimes(4);
    });

    it('should show dialog when form request 404s', async () => {
      mockRoute();
      vi.stubGlobal('fetch', vi.fn()
        // get project
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ id: 123, verbs: ['form.read', 'open_form.read'] }),
        })
        // get form
        .mockResolvedValueOnce({
          ok: false,
          status: 404,
          json: () => Promise.resolve({ message: 'nope', code: 404 }),
        }));
      const component = await mountComponent();
      await waitForDialog(component);
      expect(fetch).toHaveBeenCalledTimes(2);
      const form = component.find('.odk-form');
      expect(form.exists()).to.equal(false);
    });

    it('should show dialog when form is closing', async () => {
      mockRoute();
      mockRequests({ formState: 'closing' });
      const component = await mountComponent();
      await waitForDialog(component);
      const form = component.find('.odk-form');
      expect(form.exists()).to.equal(false);
      expect(fetch).toHaveBeenCalledTimes(4);
    });

    it('should show dialog when form is closed', async () => {
      mockRoute();
      mockRequests({ formState: 'closed' });
      const component = await mountComponent();
      await waitForDialog(component);
      const form = component.find('.odk-form');
      expect(form.exists()).to.equal(false);
      expect(fetch).toHaveBeenCalledTimes(4);
    });

    it('should show form for draft submissions even when closed', async () => {
      mockRoute('DraftSubmissionNew');
      mockRequests({ formState: 'closed' });
      const component = await mountComponent();
      await waitForForm(component);
      expect(fetch).toHaveBeenCalledTimes(4);
    });

    it('should show form for editing submissions even when closed', async () => {
      mockRoute('SubmissionEdit');
      mockRequests({ formState: 'closed' });
      const component = await mountComponent();
      await waitForForm(component);
      expect(fetch).toHaveBeenCalledTimes(4);
    });
  });

  describe('given enketoid', () => {

    beforeEach(() => {
      vi.mocked(useRoute).mockReturnValue({
        params: { enketoId: 'abc' },
        query: { st: 'zyx' },
        path: '/f/'
      } as unknown as RouteLocationNormalizedLoadedGeneric);
    })
  
    const mockRequests = (options?: MockRequestOptions) => {
      vi.stubGlobal('fetch', vi.fn()
        // get form
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({
            name: 'my form',
            xmlFormId: 'myform',
            version: '55',
            projectId: 123,
            enketoId: 'myformenketoid',
            state: options?.formState ?? 'open',
            publishedAt: '2025',
            webformsEnabled: true,
          }),
        })
        // get form attachments
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve([]),
        })
        // get form xml
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          text: () => Promise.resolve('<root/>'),
        }));
    };

    it('should show ODK Web Form', async () => {
      mockRequests();
      const component = await mountComponent();
      await waitForForm(component);
      expect(fetch).toHaveBeenCalledTimes(3);
    });

    it('should show dialog when form request 404s', async () => {
      vi.stubGlobal('fetch', vi.fn()
        // get form
        .mockResolvedValueOnce({
          ok: false,
          status: 404,
          json: () => Promise.resolve({ message: 'nope', code: 404 }),
        }));
      const component = await mountComponent();
      await waitForDialog(component);
      const form = component.find('.odk-form');
      expect(form.exists()).to.equal(false);
      expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('should show dialog when form is closing', async () => {
      mockRequests({ formState: 'closing' });
      const component = await mountComponent();
      await waitForDialog(component);
      const form = component.find('.odk-form');
      expect(form.exists()).to.equal(false);
      expect(fetch).toHaveBeenCalledTimes(3);
    });

    it('should show dialog when form is closed', async () => {
      mockRequests({ formState: 'closed' });
      const component = await mountComponent();
      await waitForDialog(component);
      const form = component.find('.odk-form');
      expect(form.exists()).to.equal(false);
      expect(fetch).toHaveBeenCalledTimes(3);
    });
  });

});
