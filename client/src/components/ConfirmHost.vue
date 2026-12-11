<script setup>
import { ref, watch, nextTick, onBeforeUnmount } from 'vue';
import { useConfirm } from '../stores/confirm';
import { CircleAlert } from '../icons';

const c = useConfirm();
const okBtn = ref(null);

const onKey = (e) => { if (c.state && e.key === 'Escape') c.answer(false); };
window.addEventListener('keydown', onKey);
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
watch(() => c.state, (s) => { if (s) nextTick(() => okBtn.value?.focus()); });
</script>

<template>
  <Transition name="modal">
    <div v-if="c.state" class="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" @click.self="c.answer(false)">
      <div class="modal-card card w-full max-w-sm p-6 text-center">
        <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-full"
          :class="c.state.danger ? 'bg-rose-50 text-rose-500' : 'bg-brand-50 text-brand-600'">
          <CircleAlert class="h-7 w-7" />
        </span>
        <h2 class="mt-4 text-lg font-bold text-slate-900">{{ c.state.title }}</h2>
        <p v-if="c.state.text" class="mt-1.5 text-sm text-slate-500">{{ c.state.text }}</p>
        <div class="mt-6 grid grid-cols-2 gap-3">
          <button class="btn btn-secondary" @click="c.answer(false)">Hủy</button>
          <button ref="okBtn" class="btn" :class="c.state.danger ? 'btn-danger' : 'btn-primary'" @click="c.answer(true)">
            {{ c.state.confirmText }}
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>