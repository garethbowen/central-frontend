import { ref } from 'vue';
import { registerSW } from 'virtual:pwa-register';

export const isUpdateReady = ref(false);

export function initServiceWorker() {
  registerSW({
    immediate: true,
    onNeedReload() {
      isUpdateReady.value = true;
    }
  });
};
