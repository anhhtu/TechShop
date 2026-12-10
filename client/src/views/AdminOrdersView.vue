<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import api from '../services/api';
import { money, STATUS, METHOD } from '../utils';

const router = useRouter();

const STATUS_BADGE = {
  PENDING: 'bg-amber-100 text-amber-700',
  CONFIRMED: 'bg-blue-100 text-blue-700',
  SHIPPING: 'bg-violet-100 text-violet-700',
  DELIVERED: 'bg-green-100 text-green-700',
  CANCELLED: 'bg-red-100 text-red-700',
};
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
  { key: '', label: 'Tất cả', count: counts.value.ALL ?? 0 },
  ...Object.keys(STATUS).map((k) => ({ key: k, label: STATUS[k], count: counts.value[k] ?? 0 })),
]);
const setStatus = (key) => { filters.status = key; filters.page = 1; };
function reset() {
  keyword.value = '';
  Object.assign(filters, { q: '', status: '', payment: '', from: '', to: '', sort: 'newest', page: 1 });
}

async function changeStatus(order, status) {
  const msg = status === 'CANCELLED'
    ? `Hủy đơn #${order.id}? Tồn kho các sản phẩm sẽ được hoàn lại và không thể khôi phục đơn.`
    : `Chuyển đơn #${order.id} sang "${STATUS[status]}"?`;
  if (!confirm(msg)) return;
  acting.value = true;
  try {
    await api.patch(`/orders/${order.id}/status`, { status });
    if (selected.value?.id === order.id) selected.value = (await api.get(`/orders/${order.id}`)).data;
  } catch (e) {
    alert(e.response?.data?.message || 'Cập nhật thất bại');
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
  if (o.paymentStatus === 'PAID') return o.status === 'CANCELLED' ? 'text-orange-600 font-medium' : 'text-green-600 font-medium';
  return 'text-gray-500';
};
const stepIndex = (s) => STEPS.indexOf(s);
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
    <h1 class="text-xl font-bold">Quản lý đơn hàng</h1>
    <p class="text-sm text-gray-500">{{ total }} đơn phù hợp</p>
  </div>

  <!-- Tìm kiếm và bộ lọc -->
  <div class="bg-white rounded-lg shadow p-4 mb-4">
    <div class="flex flex-wrap items-center gap-3">
      <div class="relative flex-1 min-w-[260px]">
        <input v-model="keyword" placeholder="Tìm theo mã đơn (VD: 125) hoặc tên sản phẩm (VD: iphone)..."
          class="w-full border rounded px-3 py-2 pr-8" />
        <button v-if="keyword" @click="keyword = ''" title="Xóa"
          class="absolute right-2 top-2 text-gray-400 hover:text-gray-600">×</button>
      </div>
      <select v-model="filters.payment" @change="filters.page = 1" class="border rounded px-2 py-2 bg-white">
        <option value="">Mọi thanh toán</option>
        <option value="PAID">Đã thanh toán</option>
        <option value="UNPAID">Chưa thanh toán</option>
      </select>
      <label class="text-sm flex items-center gap-1">Từ
        <input type="date" v-model="filters.from" @change="filters.page = 1" class="border rounded px-2 py-1.5" />
      </label>
      <label class="text-sm flex items-center gap-1">Đến
        <input type="date" v-model="filters.to" @change="filters.page = 1" class="border rounded px-2 py-1.5" />
      </label>
      <select v-model="filters.sort" @change="filters.page = 1" class="border rounded px-2 py-2 bg-white">
        <option value="newest">Mới nhất</option>
        <option value="oldest">Cũ nhất</option>
        <option value="total_desc">Giá trị cao nhất</option>
        <option value="total_asc">Giá trị thấp nhất</option>
      </select>
      <button @click="reset" class="text-sm text-blue-600 hover:underline">Xóa bộ lọc</button>
    </div>
  </div>

  <!-- Thẻ trạng thái kèm số đơn -->
  <div class="flex flex-wrap gap-2 mb-4">
    <button v-for="t in tabs" :key="t.key" @click="setStatus(t.key)"
      :class="['px-3 py-1.5 rounded-full text-sm border',
               filters.status === t.key ? 'bg-blue-600 text-white border-blue-600' : 'bg-white hover:bg-gray-100']">
      {{ t.label }}
      <span :class="filters.status === t.key ? 'text-blue-100' : 'text-gray-400'">({{ t.count }})</span>
    </button>
  </div>

  <p v-if="error" class="text-red-500 mb-3">{{ error }}</p>

  <!-- Bảng đơn hàng -->
  <div class="bg-white rounded-lg shadow overflow-x-auto" :class="{ 'opacity-60': loading }">
    <table class="w-full text-sm">
      <thead class="bg-gray-50 text-left text-gray-500">
        <tr>
          <th class="p-3">Đơn hàng</th><th>Khách hàng</th><th>Sản phẩm</th>
          <th>Tổng tiền</th><th>Thanh toán</th><th>Trạng thái</th><th></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="o in orders" :key="o.id" @click="selected = o"
          class="border-t hover:bg-blue-50/40 cursor-pointer align-top">
          <td class="p-3 whitespace-nowrap">
            <b>#{{ o.id }}</b><br /><span class="text-xs text-gray-500">{{ dt(o.createdAt) }}</span>
          </td>
          <td class="py-3">
            <b>{{ o.receiver }}</b><br /><span class="text-xs text-gray-500">{{ o.phone }}</span>
          </td>
          <td class="py-3 max-w-xs">
            <div class="flex items-center gap-2">
              <div class="flex -space-x-2 shrink-0">
                <img v-for="i in o.items.slice(0, 3)" :key="i.id" :src="i.product.imageUrl"
                  class="w-9 h-9 rounded border-2 border-white object-cover bg-gray-100" />
              </div>
              <div class="min-w-0">
                <p class="truncate">{{ o.items[0]?.product.name }}</p>
                <p v-if="o.items.length > 1" class="text-xs text-gray-500">+ {{ o.items.length - 1 }} sản phẩm khác</p>
              </div>
            </div>
          </td>
          <td class="py-3 whitespace-nowrap font-medium">{{ money(o.total) }}</td>
          <td class="py-3 text-xs">
            <span :class="payClass(o)">{{ payLabel(o) }}</span><br />
            <span class="text-gray-400">{{ METHOD[o.paymentMethod] }}</span>
          </td>
          <td class="py-3">
            <span :class="['px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap', STATUS_BADGE[o.status]]">
              {{ STATUS[o.status] }}
            </span>
          </td>
          <td class="py-3 pr-3 text-right whitespace-nowrap" @click.stop>
            <button v-if="NEXT_ACTION[o.status]" @click="changeStatus(o, NEXT_ACTION[o.status].status)"
              :disabled="acting" class="text-blue-600 hover:underline mr-3 disabled:opacity-50">
              {{ NEXT_ACTION[o.status].short }}
            </button>
            <button @click="printInvoice(o)" class="text-gray-600 hover:underline">In HĐ</button>
          </td>
        </tr>
        <tr v-if="!orders.length && !loading">
          <td colspan="7" class="p-8 text-center text-gray-500">
            Không tìm thấy đơn hàng phù hợp.
            <button @click="reset" class="text-blue-600 underline">Xóa bộ lọc</button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <div v-if="totalPages > 1" class="flex items-center justify-between mt-4 text-sm">
    <span class="text-gray-500">Trang {{ filters.page }} / {{ totalPages }}</span>
    <div class="flex gap-2">
      <button @click="filters.page--" :disabled="filters.page <= 1"
        class="px-3 py-1.5 border rounded bg-white disabled:opacity-40">‹ Trước</button>
      <button @click="filters.page++" :disabled="filters.page >= totalPages"
        class="px-3 py-1.5 border rounded bg-white disabled:opacity-40">Sau ›</button>
    </div>
  </div>

  <!-- Khung chi tiết đơn hàng -->
  <div v-if="selected" class="fixed inset-0 bg-black/40 z-50 flex justify-end" @click.self="selected = null">
    <div class="bg-white w-full max-w-lg h-full overflow-y-auto p-5">
      <div class="flex items-start justify-between">
        <div>
          <h2 class="text-lg font-bold">Đơn hàng #{{ selected.id }}</h2>
          <p class="text-sm text-gray-500">Đặt lúc {{ dt(selected.createdAt) }}</p>
        </div>
        <div class="flex items-center gap-3">
          <span :class="['px-2 py-1 rounded-full text-xs font-medium', STATUS_BADGE[selected.status]]">
            {{ STATUS[selected.status] }}
          </span>
          <button @click="selected = null" class="text-2xl leading-none text-gray-400 hover:text-gray-600">×</button>
        </div>
      </div>

      <!-- Tiến trình đơn hàng -->
      <p v-if="selected.status === 'CANCELLED'"
        class="mt-4 bg-red-50 text-red-700 text-sm rounded p-3">Đơn hàng đã bị hủy.</p>
      <div v-else class="flex items-center my-5">
        <template v-for="(s, i) in STEPS" :key="s">
          <div class="flex flex-col items-center text-xs w-16 shrink-0">
            <div :class="['w-7 h-7 rounded-full flex items-center justify-center text-white',
                          i <= stepIndex(selected.status) ? 'bg-blue-600' : 'bg-gray-300']">
              {{ i < stepIndex(selected.status) || selected.status === 'DELIVERED' ? '✓' : i + 1 }}
            </div>
            <span class="mt-1 text-center"
              :class="i <= stepIndex(selected.status) ? 'text-blue-700 font-medium' : 'text-gray-400'">{{ STATUS[s] }}</span>
          </div>
          <div v-if="i < STEPS.length - 1"
            :class="['flex-1 h-0.5 -mt-5', i < stepIndex(selected.status) ? 'bg-blue-600' : 'bg-gray-300']"></div>
        </template>
      </div>

      <div class="grid grid-cols-2 gap-4 text-sm mt-4">
        <div>
          <h3 class="font-semibold mb-1">Người nhận</h3>
          <p>{{ selected.receiver }}</p>
          <p class="text-gray-500">{{ selected.phone }}</p>
          <p class="text-gray-500">{{ selected.address }}</p>
        </div>
        <div>
          <h3 class="font-semibold mb-1">Tài khoản đặt hàng</h3>
          <p>{{ selected.user?.name }}</p>
          <p class="text-gray-500 break-all">{{ selected.user?.email }}</p>
        </div>
        <div class="col-span-2">
          <h3 class="font-semibold mb-1">Thanh toán</h3>
          <p>{{ METHOD[selected.paymentMethod] }} · <span :class="payClass(selected)">{{ payLabel(selected) }}</span></p>
        </div>
      </div>

      <h3 class="font-semibold mt-5 mb-2 text-sm">Sản phẩm ({{ selected.items.length }})</h3>
      <div class="divide-y border rounded">
        <div v-for="i in selected.items" :key="i.id" class="flex items-center gap-3 p-3 text-sm">
          <img :src="i.product.imageUrl" class="w-12 h-12 rounded object-cover bg-gray-100" />
          <div class="flex-1 min-w-0">
            <p class="truncate font-medium">{{ i.product.name }}</p>
            <p class="text-gray-500">{{ i.quantity }} × {{ money(i.price) }}</p>
          </div>
          <b class="whitespace-nowrap">{{ money(i.price * i.quantity) }}</b>
        </div>
      </div>
      <p class="flex justify-between text-lg font-bold mt-3">
        <span>Tổng cộng</span><span class="text-red-600">{{ money(selected.total) }}</span>
      </p>

      <div class="flex flex-wrap gap-3 mt-6">
        <button v-if="NEXT_ACTION[selected.status]" @click="changeStatus(selected, NEXT_ACTION[selected.status].status)"
          :disabled="acting" class="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50">
          {{ NEXT_ACTION[selected.status].label }}
        </button>
        <button v-if="CAN_CANCEL.includes(selected.status)" @click="changeStatus(selected, 'CANCELLED')"
          :disabled="acting" class="border border-red-300 text-red-600 px-4 py-2 rounded hover:bg-red-50 disabled:opacity-50">
          Hủy đơn
        </button>
        <button @click="printInvoice(selected)" class="border px-4 py-2 rounded hover:bg-gray-50">In hóa đơn</button>
      </div>
    </div>
  </div>
</template>