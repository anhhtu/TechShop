<script setup>
import { BadgePercent, Check } from '../icons';

const props = defineProps({
  filters: { type: Object, required: true },
  brands: { type: Array, default: () => [] },
});
const emit = defineEmits(['reset']);
const f = props.filters; // đối tượng reactive của trang chủ: sửa trực tiếp để bộ lọc áp dụng ngay

const PRESETS = [
  { label: 'Dưới 5 triệu', min: '', max: 5 },
  { label: '5 - 10 triệu', min: 5, max: 10 },
  { label: '10 - 20 triệu', min: 10, max: 20 },
  { label: '20 - 30 triệu', min: 20, max: 30 },
  { label: 'Trên 30 triệu', min: 30, max: '' },
];
const isActive = (p) => String(f.minM) === String(p.min) && String(f.maxM) === String(p.max);
function togglePreset(p) {
  if (isActive(p)) { f.minM = ''; f.maxM = ''; } else { f.minM = p.min; f.maxM = p.max; }
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h3 class="font-bold text-slate-900">Bộ lọc</h3>
      <button type="button" class="text-xs font-semibold text-brand-600 hover:underline" @click="emit('reset')">Đặt lại</button>
    </div>

    <label class="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-rose-50 p-3">
      <span class="flex items-center gap-2 text-sm font-semibold text-rose-700"><BadgePercent class="h-4 w-4" /> Đang khuyến mãi</span>
      <span class="relative inline-flex h-6 w-11 items-center">
        <input type="checkbox" v-model="f.onSale" class="peer sr-only" />
        <span class="absolute inset-0 rounded-full bg-slate-300 transition peer-checked:bg-rose-500"></span>
        <span class="absolute left-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5"></span>
      </span>
    </label>

    <div>
      <h4 class="mb-2 text-sm font-semibold text-slate-700">Khoảng giá</h4>
      <div class="flex flex-wrap gap-2">
        <button v-for="p in PRESETS" :key="p.label" type="button" @click="togglePreset(p)"
          class="rounded-full px-3 py-1.5 text-xs font-medium ring-1 ring-inset transition active:scale-95"
          :class="isActive(p) ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-600 ring-slate-300 hover:ring-brand-400'">
          {{ p.label }}
        </button>
      </div>
      <div class="mt-3 flex items-center gap-2">
        <input v-model.lazy="f.minM" type="number" min="0" step="0.5" placeholder="Từ" class="input" />
        <span class="text-slate-400">-</span>
        <input v-model.lazy="f.maxM" type="number" min="0" step="0.5" placeholder="Đến" class="input" />
      </div>
      <p class="mt-1 text-xs text-slate-400">Đơn vị: triệu đồng</p>
    </div>

    <div v-if="brands.length">
      <h4 class="mb-2 text-sm font-semibold text-slate-700">Thương hiệu</h4>
      <div class="scroll-thin max-h-60 space-y-0.5 overflow-y-auto pr-1">
        <label v-for="b in brands" :key="b.name"
          class="group flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
          <input type="checkbox" :value="b.name" v-model="f.brands" class="sr-only" />
          <span class="flex h-5 w-5 items-center justify-center rounded border border-slate-300 transition group-has-[:checked]:border-brand-600 group-has-[:checked]:bg-brand-600">
            <Check class="h-3.5 w-3.5 text-white opacity-0 transition group-has-[:checked]:opacity-100" />
          </span>
          <span class="flex-1 text-slate-700">{{ b.name }}</span>
          <span class="text-xs text-slate-400">{{ b.count }}</span>
        </label>
      </div>
    </div>
  </div>
</template>