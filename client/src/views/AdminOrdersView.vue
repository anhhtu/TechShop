<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import api from '../services/api';
import { useConfirm } from '../stores/confirm';
import { useToast } from '../stores/toast';
import { money, STATUS, STATUS_STYLE, METHOD } from '../utils';
import { STATUS_ICON, Search, X, Printer, ClipboardList, Banknote, QrCode, Check } from '../icons';

const router = useRouter();
const dialog = useConfirm();
const toast = useToast();

// Hành động tiếp theo theo đúng quy trình xử lý đơn
const NEXT_ACTION = {
  PENDING: { status: 'CONFIRMED', label: 'Xác nhận đơn', short: 'Xác nhận' },
  CONFIRMED: { status: 'SHIPPING', label: 'Bắt đầu giao hàng', short: 'Giao hàng' },
  SHIPPING: { status: 'DELIVERED', label: 'Hoàn tất giao hàng', short: 'Hoàn tất' },
};
const CAN_CANCEL = ['PENDING', 'CONFIRMED', 'SHIPPING'];
const STEPS = ['PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERED'];

const filters = reactive({ q: '', status: '', payment: '', from: '', to: '', sort: 'newest', page: 1 });
const keyword = ref('');
const orders = ref([]);
const total = ref(0);
const totalPages = ref(1);
const counts = ref({});
const loading = ref(false);
const acting = ref(false);
const error = ref('');
const selected = ref(null);

async function load() {
  loading.value = true;
  try {
    const { data } = await api.get('/orders', { params: { ...filters, limit: 10 } });
    orders.value = data.items;
    total.value = data.total;
    totalPages.value = data.totalPages;
    counts.value = data.counts;
    error.value = '';
  } catch (e) {
    error.value = e.response?.data?.message || 'Không tải được danh sách đơn hàng';
  } finally {
    loading.value = false;
  }
}

// Tìm kiếm tự động sau khi ngừng gõ 350ms
let timer;
watch(keyword, (v) => {
  clearTimeout(timer);
  timer = setTimeout(() => { filters.q = v.trim(); filters.page = 1; }, 350);
});
watch(filters, load, { deep: true });
onMounted(load);

const tabs = computed(() => [
  { key: '', label: 'Tất cả', icon: ClipboardList, count: counts.value.ALL ?? 0 },
  ...Object.keys(STATUS).map((k) => ({ key: k, label: STATUS[k], icon: STATUS_ICON[k], count: counts.value[k] ?? 0 })),
]);
const setStatus = (key) => { filters.status = key; filters.page = 1; };
function reset() {
  keyword.value = '';
  Object.assign(filters, { q: '', status: '', payment: '', from: '', to: '', sort: 'newest', page: 1 });
}

async function changeStatus(order, status) {
  const cancel = status === 'CANCELLED';
  const ok = await dialog.ask({
    title: cancel ? `Hủy đơn #${order.id}?` : `Chuyển đơn #${order.id} sang "${STATUS[status]}"?`,
    text: cancel ? 'Tồn kho các sản phẩm sẽ được hoàn lại và không thể khôi phục đơn.' : '',
    confirmText: cancel ? 'Hủy đơn' : 'Xác nhận',
    danger: cancel,
  });
  if (!ok) return;
  acting.value = true;
  try {
    await api.patch(`/orders/${order.id}/status`, { status });
    if (selected.value?.id === order.id) selected.value = (await api.get(`/orders/${order.id}`)).data;
    toast.success('Đã cập nhật đơn hàng', `Đơn #${order.id}: ${STATUS[status]}`);
  } catch (e) {
    toast.error('Cập nhật thất bại', e.response?.data?.message || 'Vui lòng thử lại');
  } finally {
    acting.value = false;
  }
  await load();
}

// Mở trang hóa đơn ở tab mới và tự bật hộp thoại in
const printInvoice = (o) =>
  window.open(router.resolve({ path: `/admin/orders/${o.id}/invoice`, query: { print: 1 } }).href, '_blank');

const dt = (d) => new Date(d).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
const payLabel = (o) => {
  if (o.paymentStatus === 'PAID') return o.status === 'CANCELLED' ? 'Đã thu - cần hoàn tiền' : 'Đã thanh toán';
  if (o.status === 'CANCELLED') return 'Không thu tiền';
  return o.paymentMethod === 'COD' ? 'Thu khi giao hàng' : 'Chưa thanh toán';
};
const payClass = (o) => {
  if (o.paymentStatus === 'PAID') return o.status === 'CANCELLED' ? 'text-orange-600' : 'text-emerald-600';
  return 'text-slate-500';
};
const stepIndex = (s) => STEPS.indexOf(s);
</script>

<template>
  <div class="space-y-4">
    <div class="card p-4">
      <div class="flex flex-wrap items-center gap-3">
        <div class="relative min-w-[260px] flex-1">
          <Search class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input v-model="keyword" placeholder="Tìm theo mã đơn (VD: 125) hoặc tên sản phẩm (VD: iphone)..." class="input pl-10 pr-10" />
          <button v-if="keyword" @click="keyword = ''" class="btn btn-ghost btn-icon-sm absolute right-1.5 top-1/2 -translate-y-1/2" aria-label="Xóa"><X class="h-4 w-4" /></button>
        </div>
        <select v-model="filters.payment" @change="filters.page = 1" class="input w-auto">
          <option value="">Mọi thanh toán</option>
          <option value="PAID">Đã thanh toán</option>
          <option value="UNPAID">Chưa thanh toán</option>
        </select>
        <label class="flex items-center gap-2 text-sm text-slate-500">Từ <input type="date" v-model="filters.from" @change="filters.page = 1" class="input w-auto" /></label>
        <label class="flex items-center gap-2 text-sm text-slate-500">Đến <input type="date" v-model="filters.to" @change="filters.page = 1" class="input w-auto" /></label>
        <select v-model="filters.sort" @change="filters.page = 1" class="input w-auto">
          <option value="newest">Mới nhất</option>
          <option value="oldest">Cũ nhất</option>
          <option value="total_desc">Giá trị cao nhất</option>
          <option value="total_asc">Giá trị thấp nhất</option>
        </select>
        <button @click="reset" class="btn btn-ghost btn-sm">Xóa bộ lọc</button>
      </div>
    </div>

    <div class="scroll-thin flex gap-2 overflow-x-auto pb-1">
      <button v-for="t in tabs" :key="t.key" @click="setStatus(t.key)"
        class="inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold ring-1 ring-inset transition active:scale-95"
        :class="filters.status === t.key ? 'bg-brand-600 text-white shadow-md shadow-brand-600/25 ring-brand-600' : 'bg-white text-slate-600 ring-slate-200 hover:ring-brand-300'">
        <component :is="t.icon" class="h-4 w-4" /> {{ t.label }}
        <span class="rounded-full px-1.5 text-xs" :class="filters.status === t.key ? 'bg-white/20' : 'bg-slate-100 text-slate-500'">{{ t.count }}</span>
      </button>
    </div>

    <p v-if="error" class="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{{ error }}</p>

    <div class="card overflow-hidden transition-opacity" :class="{ 'opacity-60': loading }">
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr><th class="px-4 py-3">Đơn hàng</th><th class="px-3 py-3">Khách hàng</th><th class="px-3 py-3">Sản phẩm</th><th class="px-3 py-3">Tổng tiền</th><th class="px-3 py-3">Thanh toán</th><th class="px-3 py-3">Trạng thái</th><th class="px-4 py-3 text-right">Thao tác</th></tr>
          </thead>
          <tbody class="divide-y">
            <tr v-for="o in orders" :key="o.id" @click="selected = o" class="cursor-pointer align-top transition hover:bg-brand-50/40">
              <td class="whitespace-nowrap px-4 py-3"><b class="text-slate-900">#{{ o.id }}</b><br /><span class="text-xs text-slate-500">{{ dt(o.createdAt) }}</span></td>
              <td class="px-3 py-3"><b class="text-slate-800">{{ o.receiver }}</b><br /><span class="text-xs text-slate-500">{{ o.phone }}</span></td>
              <td class="max-w-[16rem] px-3 py-3">
                <div class="flex items-center gap-2.5">
                  <div class="flex shrink-0 -space-x-2">
                    <img v-for="i in o.items.slice(0, 3)" :key="i.id" :src="i.product.imageUrl" class="h-9 w-9 rounded-lg border-2 border-white bg-slate-100 object-cover" />
                  </div>
                  <div class="min-w-0">
                    <p class="truncate text-slate-700">{{ o.items[0]?.product.name }}</p>
                    <p v-if="o.items.length > 1" class="text-xs text-slate-400">+ {{ o.items.length - 1 }} sản phẩm khác</p>
                  </div>
                </div>
              </td>
              <td class="whitespace-nowrap px-3 py-3 font-semibold text-slate-900">{{ money(o.total) }}</td>
              <td class="px-3 py-3 text-xs">
                <span class="font-semibold" :class="payClass(o)">{{ payLabel(o) }}</span><br />
                <span class="flex items-center gap-1 text-slate-400"><component :is="o.paymentMethod === 'COD' ? Banknote : QrCode" class="h-3 w-3" /> {{ METHOD[o.paymentMethod] }}</span>
              </td>
              <td class="px-3 py-3">
                <span class="badge whitespace-nowrap" :class="STATUS_STYLE[o.status]"><component :is="STATUS_ICON[o.status]" class="h-3.5 w-3.5" /> {{ STATUS[o.status] }}</span>
              </td>
              <td class="whitespace-nowrap px-4 py-3 text-right" @click.stop>
                <button v-if="NEXT_ACTION[o.status]" @click="changeStatus(o, NEXT_ACTION[o.status].status)" :disabled="acting" class="btn btn-soft btn-sm mr-1.5">
                  <Check class="h-3.5 w-3.5" /> {{ NEXT_ACTION[o.status].short }}
                </button>
                <button @click="printInvoice(o)" class="btn btn-ghost btn-icon-sm" title="In hóa đơn" aria-label="In hóa đơn"><Printer class="h-4 w-4" /></button>
              </td>
            </tr>
            <tr v-if="!orders.length && !loading">
              <td colspan="7" class="px-4 py-14 text-center text-slate-500">
                <ClipboardList class="mx-auto mb-2 h-8 w-8 text-slate-300" />
                Không tìm thấy đơn hàng phù hợp. <button @click="reset" class="font-semibold text-brand-600 hover:underline">Xóa bộ lọc</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="totalPages > 1" class="flex items-center justify-between text-sm">
      <span class="text-slate-500">Trang {{ filters.page }} / {{ totalPages }} · {{ total }} đơn</span>
      <div class="flex gap-2">
        <button @click="filters.page--" :disabled="filters.page <= 1" class="btn btn-secondary btn-sm">‹ Trước</button>
        <button @click="filters.page++" :disabled="filters.page >= totalPages" class="btn btn-secondary btn-sm">Sau ›</button>
      </div>
    </div>

    <!-- Ngăn chi tiết đơn hàng -->
    <Transition name="sheet">
      <div v-if="selected" class="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-sm" @click.self="selected = null">
        <div class="sheet-card flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
          <div class="flex items-start justify-between gap-3 border-b p-5">
            <div>
              <h2 class="text-lg font-bold text-slate-900">Đơn hàng #{{ selected.id }}</h2>
              <p class="text-sm text-slate-500">Đặt lúc {{ dt(selected.createdAt) }}</p>
            </div>
            <div class="flex items-center gap-2">
              <span class="badge px-3 py-1" :class="STATUS_STYLE[selected.status]"><component :is="STATUS_ICON[selected.status]" class="h-3.5 w-3.5" /> {{ STATUS[selected.status] }}</span>
              <button @click="selected = null" class="btn btn-ghost btn-icon-sm" aria-label="Đóng"><X class="h-5 w-5" /></button>
            </div>
          </div>

          <div class="scroll-thin flex-1 space-y-5 overflow-y-auto p-5">
            <p v-if="selected.status === 'CANCELLED'" class="rounded-xl bg-rose-50 p-3 text-sm font-medium text-rose-700">Đơn hàng đã bị hủy.</p>
            <div v-else class="flex items-start">
              <template v-for="(s, i) in STEPS" :key="s">
                <div class="flex w-16 shrink-0 flex-col items-center text-center text-xs">
                  <span class="flex h-8 w-8 items-center justify-center rounded-full text-white transition"
                    :class="i <= stepIndex(selected.status) ? 'bg-brand-600 shadow-md shadow-brand-600/30' : 'bg-slate-200'">
                    <Check v-if="i < stepIndex(selected.status) || selected.status === 'DELIVERED'" class="h-4 w-4" /><template v-else>{{ i + 1 }}</template>
                  </span>
                  <span class="mt-1.5" :class="i <= stepIndex(selected.status) ? 'font-semibold text-brand-700' : 'text-slate-400'">{{ STATUS[s] }}</span>
                </div>
                <div v-if="i < STEPS.length - 1" class="mt-4 h-0.5 flex-1 rounded" :class="i < stepIndex(selected.status) ? 'bg-brand-600' : 'bg-slate-200'"></div>
              </template>
            </div>

            <div class="grid gap-3 sm:grid-cols-2">
              <div class="rounded-2xl bg-slate-50 p-4 text-sm">
                <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Người nhận</p>
                <p class="font-semibold text-slate-800">{{ selected.receiver }}</p>
                <p class="text-slate-500">{{ selected.phone }}</p>
                <p class="text-slate-500">{{ selected.address }}</p>
              </div>
              <div class="rounded-2xl bg-slate-50 p-4 text-sm">
                <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Tài khoản đặt hàng</p>
                <p class="font-semibold text-slate-800">{{ selected.user?.name }}</p>
                <p class="break-all text-slate-500">{{ selected.user?.email }}</p>
                <p class="mt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Thanh toán</p>
                <p class="text-slate-700">{{ METHOD[selected.paymentMethod] }} · <span class="font-semibold" :class="payClass(selected)">{{ payLabel(selected) }}</span></p>
              </div>
            </div>

            <div>
              <h3 class="mb-2 text-sm font-bold text-slate-900">Sản phẩm ({{ selected.items.length }})</h3>
              <ul class="divide-y rounded-2xl ring-1 ring-slate-200">
                <li v-for="i in selected.items" :key="i.id" class="flex items-center gap-3 p-3">
                  <img :src="i.product.imageUrl" class="h-14 w-14 rounded-xl bg-slate-100 object-cover" />
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-semibold text-slate-800">{{ i.product.name }}</p>
                    <p class="text-xs text-slate-500">{{ i.quantity }} × {{ money(i.price) }}</p>
                  </div>
                  <b class="whitespace-nowrap text-sm">{{ money(i.price * i.quantity) }}</b>
                </li>
              </ul>
              <p class="mt-3 flex items-center justify-between text-base font-bold">
                <span>Tổng cộng</span><span class="text-xl text-rose-600">{{ money(selected.total) }}</span>
              </p>
            </div>
          </div>

          <div class="flex flex-wrap gap-3 border-t bg-slate-50 p-4">
            <button v-if="NEXT_ACTION[selected.status]" @click="changeStatus(selected, NEXT_ACTION[selected.status].status)" :disabled="acting" class="btn btn-primary">
              <Check class="h-4 w-4" /> {{ NEXT_ACTION[selected.status].label }}
            </button>
            <button v-if="CAN_CANCEL.includes(selected.status)" @click="changeStatus(selected, 'CANCELLED')" :disabled="acting" class="btn btn-danger-soft">Hủy đơn</button>
            <button @click="printInvoice(selected)" class="btn btn-secondary ml-auto"><Printer class="h-4 w-4" /> In hóa đơn</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>