<script setup>
import { ref, computed, onMounted } from 'vue';
import { RouterLink } from 'vue-router';
import api from '../services/api';
import { useToast } from '../stores/toast';
import { money, STATUS, STATUS_STYLE, METHOD } from '../utils';
import { STATUS_ICON, Package, ChevronDown, Banknote, QrCode as QrIcon, LoaderCircle } from '../icons';
import { useConfirm } from '../stores/confirm';

const dialog = useConfirm();
const toast = useToast();
const orders = ref([]);
const loaded = ref(false);
const tab = ref('');
const cancelling = ref(null);
const expanded = ref(new Set());

const load = async () => { orders.value = (await api.get('/orders/me')).data; loaded.value = true; };
onMounted(load);

const tabs = computed(() => [
  { key: '', label: 'Tất cả', count: orders.value.length },
  ...Object.keys(STATUS).map((k) => ({ key: k, label: STATUS[k], count: orders.value.filter((o) => o.status === k).length })),
]);
const visible = computed(() => orders.value.filter((o) => !tab.value || o.status === tab.value));

const shown = (o) => (expanded.value.has(o.id) ? o.items : o.items.slice(0, 3));
const toggle = (id) => (expanded.value.has(id) ? expanded.value.delete(id) : expanded.value.add(id));
const date = (d) => new Date(d).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });

const payLabel = (o) => {
  if (o.paymentStatus === 'PAID') return 'Đã thanh toán';
  if (o.status === 'CANCELLED') return 'Không thu tiền';
  return o.paymentMethod === 'COD' ? 'Thu tiền khi giao hàng' : 'Chưa thanh toán';
};

async function cancelOrder(o) {
  const ok = await dialog.ask({
    title: `Hủy đơn #${o.id}?`,
    text: 'Thao tác này không thể hoàn tác. Các sản phẩm trong đơn sẽ được hoàn lại kho.',
    confirmText: 'Hủy đơn',
    danger: true,
  });
  if (!ok) return;
  cancelling.value = o.id;
  try {
    await api.post(`/orders/${o.id}/cancel`);
    toast.success('Đã hủy đơn hàng', `Đơn #${o.id} đã được hủy.`);
  } catch (e) {
    toast.error('Không thể hủy đơn', e.response?.data?.message || 'Hủy đơn thất bại');
  } finally {
    cancelling.value = null;
  }
  await load(); // luôn tải lại để hiển thị đúng trạng thái thực tế
}
</script>

<template>
  <div>
    <h1 class="mb-5 text-2xl font-extrabold text-slate-900">Đơn hàng của tôi</h1>

    <div class="scroll-thin -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
      <button v-for="t in tabs" :key="t.key" @click="tab = t.key"
        class="shrink-0 rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-inset transition active:scale-95"
        :class="tab === t.key ? 'bg-brand-600 text-white ring-brand-600 shadow-md shadow-brand-600/25' : 'bg-white text-slate-600 ring-slate-200 hover:ring-brand-300'">
        {{ t.label }} <span :class="tab === t.key ? 'text-brand-100' : 'text-slate-400'">({{ t.count }})</span>
      </button>
    </div>

    <div v-if="loaded && !visible.length" class="card px-6 py-14 text-center">
      <span class="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-400"><Package class="h-8 w-8" /></span>
      <p class="mt-4 font-semibold text-slate-700">{{ orders.length ? 'Không có đơn hàng ở trạng thái này' : 'Bạn chưa có đơn hàng nào' }}</p>
      <RouterLink to="/" class="btn btn-primary mt-4">Mua sắm ngay</RouterLink>
    </div>

    <div class="space-y-4">
      <article v-for="(o, idx) in visible" :key="o.id" class="card animate-fade-up overflow-hidden" :style="{ animationDelay: `${idx * 50}ms` }">
        <header class="flex flex-wrap items-center justify-between gap-2 border-b bg-slate-50/70 px-5 py-3">
          <div>
            <p class="font-bold text-slate-900">Đơn #{{ o.id }}</p>
            <p class="text-xs text-slate-500">{{ date(o.createdAt) }}</p>
          </div>
          <span class="badge px-3 py-1" :class="STATUS_STYLE[o.status]">
            <component :is="STATUS_ICON[o.status]" class="h-3.5 w-3.5" /> {{ STATUS[o.status] }}
          </span>
        </header>

        <ul class="divide-y px-5">
          <li v-for="i in shown(o)" :key="i.id" class="flex items-center gap-4 py-3">
            <RouterLink :to="`/product/${i.product.slug}`" class="shrink-0">
              <img :src="i.product.imageUrl" :alt="i.product.name" class="h-16 w-16 rounded-xl object-cover bg-slate-100" />
            </RouterLink>
            <div class="min-w-0 flex-1">
              <RouterLink :to="`/product/${i.product.slug}`" class="line-clamp-2 text-sm font-semibold text-slate-800 transition hover:text-brand-700">{{ i.product.name }}</RouterLink>
              <p class="mt-0.5 text-xs text-slate-500">{{ money(i.price) }} × {{ i.quantity }}</p>
            </div>
            <p class="text-sm font-bold text-slate-900">{{ money(i.price * i.quantity) }}</p>
          </li>
        </ul>
        <button v-if="o.items.length > 3" @click="toggle(o.id)"
          class="flex w-full items-center justify-center gap-1.5 border-t py-2 text-xs font-semibold text-brand-600 transition hover:bg-brand-50">
          {{ expanded.has(o.id) ? 'Thu gọn' : `Xem thêm ${o.items.length - 3} sản phẩm` }}
          <ChevronDown class="h-4 w-4 transition" :class="{ 'rotate-180': expanded.has(o.id) }" />
        </button>

        <footer class="flex flex-wrap items-center justify-between gap-3 border-t bg-slate-50/70 px-5 py-3">
          <div class="text-sm">
            <p class="flex items-center gap-1.5 text-slate-600">
              <component :is="o.paymentMethod === 'COD' ? Banknote : QrIcon" class="h-4 w-4 text-slate-400" />
              {{ METHOD[o.paymentMethod] }} ·
              <span :class="o.paymentStatus === 'PAID' ? 'font-semibold text-emerald-600' : 'text-amber-600'">{{ payLabel(o) }}</span>
            </p>
            <p class="mt-0.5 text-slate-500">Tổng tiền: <b class="text-lg text-rose-600">{{ money(o.total) }}</b></p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <RouterLink v-if="o.paymentMethod === 'BANK_QR' && o.paymentStatus === 'UNPAID' && o.status !== 'CANCELLED'"
              :to="`/payment/${o.id}`" class="btn btn-success btn-sm"><QrIcon class="h-4 w-4" /> Thanh toán ngay</RouterLink>
            <button v-if="o.status === 'PENDING'" @click="cancelOrder(o)" :disabled="cancelling === o.id" class="btn btn-danger-soft btn-sm">
              <LoaderCircle v-if="cancelling === o.id" class="h-4 w-4 animate-spin" />
              {{ cancelling === o.id ? 'Đang hủy...' : 'Hủy đơn' }}
            </button>
            <span v-else-if="o.status === 'CONFIRMED' || o.status === 'SHIPPING'" class="text-xs text-slate-400">Đã xác nhận, liên hệ cửa hàng nếu cần hủy</span>
          </div>
        </footer>
      </article>
    </div>
  </div>
</template>