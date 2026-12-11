import { defineStore } from 'pinia';
import { ref } from 'vue';

export const useToast = defineStore('toast', () => {
  const items = ref([]);
  let seq = 0;

  const dismiss = (id) => { items.value = items.value.filter((t) => t.id !== id); };
  function show({ title, text = '', image = '', type = 'success', to = '', action = '', duration = 3200 }) {
    const t = { id: ++seq, title, text, image, type, to, action };
    items.value.push(t);
    setTimeout(() => dismiss(t.id), duration);
  }
  const success = (title, text, opts = {}) => show({ title, text, type: 'success', ...opts });
  const error = (title, text, opts = {}) => show({ title, text, type: 'error', ...opts });

  return { items, show, dismiss, success, error };
});