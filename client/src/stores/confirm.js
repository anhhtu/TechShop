import { defineStore } from 'pinia';
import { ref } from 'vue';

export const useConfirm = defineStore('confirm', () => {
  const state = ref(null);

  // Dùng: if (!(await dialog.ask({ title: 'Xóa?', danger: true }))) return;
  function ask({ title, text = '', confirmText = 'Xác nhận', danger = false }) {
    return new Promise((resolve) => { state.value = { title, text, confirmText, danger, resolve }; });
  }
  function answer(value) {
    state.value?.resolve(value);
    state.value = null;
  }
  return { state, ask, answer };
});