<script setup>
import { RouterLink } from 'vue-router';
import { useToast } from '../stores/toast';
import { CircleCheck, CircleAlert, X } from '../icons';

const toast = useToast();
</script>

<template>
  <div class="pointer-events-none fixed right-4 top-20 z-[100] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-3">
    <TransitionGroup name="toast">
      <div v-for="t in toast.items" :key="t.id"
        class="pointer-events-auto flex items-start gap-3 rounded-2xl bg-white p-3 pr-2 shadow-xl ring-1 ring-slate-900/10">
        <img v-if="t.image" :src="t.image" class="h-12 w-12 shrink-0 rounded-xl object-cover" />
        <component v-else :is="t.type === 'error' ? CircleAlert : CircleCheck" class="mt-0.5 h-6 w-6 shrink-0"
          :class="t.type === 'error' ? 'text-rose-500' : 'text-emerald-500'" />
        <div class="min-w-0 flex-1">
          <p class="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
            <CircleCheck v-if="t.image && t.type !== 'error'" class="h-4 w-4 text-emerald-500" />
            {{ t.title }}
          </p>
          <p v-if="t.text" class="line-clamp-2 text-xs text-slate-500">{{ t.text }}</p>
          <RouterLink v-if="t.to" :to="t.to" @click="toast.dismiss(t.id)"
            class="mt-1 inline-block text-xs font-semibold text-brand-600 hover:underline">{{ t.action }}</RouterLink>
        </div>
        <button @click="toast.dismiss(t.id)" class="btn btn-ghost btn-icon-sm" aria-label="Đóng"><X class="h-4 w-4" /></button>
      </div>
    </TransitionGroup>
  </div>
</template>