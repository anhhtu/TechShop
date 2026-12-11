<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue';
import { RouterLink } from 'vue-router';
import api from '../services/api';
import BaseChart from '../components/BaseChart.vue';
import { money, STATUS, STATUS_STYLE } from '../utils';
import { Banknote, CircleCheck, ClipboardList, Receipt, Package, CircleAlert, ArrowRight } from '../icons';

const fmt = (d) => d.toLocaleDateString('en-CA'); // YYYY-MM-DD theo giờ máy
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };
const PRESETS = [{ n: 7, label: '7 ngày' }, { n: 30, label: '30 ngày' }, { n: 90, label: '90 ngày' }, { n: 365, label: '1 năm' }];

const filters = reactive({ from: fmt(daysAgo(29)), to: fmt(new Date()), categoryId: '' });
const categories = ref([]);
const stats = ref(null);
const loading = ref(false);
const error = ref('');

async function load() {
  loading.value = true;
  error.value = '';
  try {
    stats.value = (await api.get('/stats/overview', { params: { ...filters } })).data;
  } catch (e) {
    error.value = e.response?.data?.message || 'Không tải được thống kê';
  } finally {
    loading.value = false;
  }
}

const preset = (n) => { filters.from = fmt(daysAgo(n - 1)); filters.to = fmt(new Date()); };
const activePreset = computed(() =>
  PRESETS.find((p) => filters.to === fmt(new Date()) && filters.from === fmt(daysAgo(p.n - 1)))?.n);

watch(filters, load, { deep: true });
onMounted(async () => {
  categories.value = (await api.get('/categories')).data;
  load();
});

const kpis = computed(() => {
  const k = stats.value.kpi;
  const paidPct = k.revenue ? Math.round((k.paidRevenue / k.revenue) * 100) : 0;
  return [
    { label: 'Doanh thu', hint: 'Các đơn không bị hủy', value: money(k.revenue), icon: Banknote, tone: 'bg-brand-50 text-brand-600', span: 'col-span-2 lg:col-span-2 xl:col-span-1' },
    { label: 'Đã thanh toán', hint: `${paidPct}% doanh thu`, value: money(k.paidRevenue), icon: CircleCheck, tone: 'bg-emerald-50 text-emerald-600', span: 'lg:col-span-2 xl:col-span-1' },
    { label: 'Giá trị TB mỗi đơn', hint: 'Doanh thu / số đơn', value: money(k.avgOrder), icon: Receipt, tone: 'bg-amber-50 text-amber-600', span: 'lg:col-span-2 xl:col-span-1' },
    { label: 'Số đơn hàng', hint: 'Không tính đơn hủy', value: k.orders, icon: ClipboardList, tone: 'bg-sky-50 text-sky-600', span: 'lg:col-span-3 xl:col-span-1' },
    { label: 'Sản phẩm đã bán', hint: 'Tổng số lượng', value: k.itemsSold, icon: Package, tone: 'bg-violet-50 text-violet-600', span: 'lg:col-span-3 xl:col-span-1' },
  ];
});

// Cỡ chữ giảm dần theo độ dài để số tiền lớn luôn hiển thị đủ
const valueSize = (v) => {
  const n = String(v).length;
  return n > 14 ? 'text-base' : n > 11 ? 'text-lg' : 'text-xl';
};

const maxRevenue = computed(() => Math.max(1, ...stats.value.topProducts.map((p) => p.revenue)));

// ---- Biểu đồ ----
const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16', '#f97316'];
const STATUS_COLOR = { PENDING: '#f59e0b', CONFIRMED: '#0ea5e9', SHIPPING: '#8b5cf6', DELIVERED: '#10b981', CANCELLED: '#ef4444' };
const label = (key) => (key.length === 7 ? `${key.slice(5)}/${key.slice(0, 4)}` : `${key.slice(8)}/${key.slice(5, 7)}`);

const timeData = computed(() => ({
  labels: stats.value.series.map((s) => label(s.key)),
  datasets: [
    { type: 'bar', label: 'Doanh thu', data: stats.value.series.map((s) => s.revenue), backgroundColor: '#6366f1', borderRadius: 6, yAxisID: 'y', order: 2 },
    { type: 'line', label: 'Số đơn', data: stats.value.series.map((s) => s.orders), borderColor: '#f59e0b', backgroundColor: '#f59e0b', yAxisID: 'y1', tension: 0.35, pointRadius: 2, order: 1 },
  ],
}));
const timeOptions = {
  interaction: { mode: 'index', intersect: false },
  scales: {
    x: { grid: { display: false } },
    y: { position: 'left', ticks: { callback: (v) => `${v / 1e6}tr` }, grid: { color: '#f1f5f9' } },
    y1: { position: 'right', grid: { drawOnChartArea: false }, ticks: { precision: 0 } },
  },
  plugins: {
    tooltip: {
      callbacks: { label: (c) => (c.dataset.yAxisID === 'y' ? `Doanh thu: ${money(c.parsed.y)}` : `Số đơn: ${c.parsed.y}`) },
    },
  },
};

const catData = computed(() => ({
  labels: stats.value.byCategory.map((c) => c.name),
  datasets: [{ data: stats.value.byCategory.map((c) => c.revenue), backgroundColor: COLORS, borderWidth: 2, borderColor: '#fff' }],
}));
const catOptions = {
  cutout: '62%',
  plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => `${c.label}: ${money(c.parsed)}` } } },
};

const statusData = computed(() => {
  const keys = Object.keys(STATUS);
  return {
    labels: keys.map((k) => STATUS[k]),
    datasets: [{ data: keys.map((k) => stats.value.statusCounts[k] || 0), backgroundColor: keys.map((k) => STATUS_COLOR[k]), borderWidth: 2, borderColor: '#fff' }],
  };
});
const statusOptions = {
  cutout: '62%',
  plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => `${c.label}: ${c.parsed} đơn` } } },
};
</script>

<template>
  <div class="space-y-5">
    <div class="card flex flex-wrap items-center gap-3 p-4">
      <div class="flex rounded-xl bg-slate-100 p-1">
        <button v-for="p in PRESETS" :key="p.n" @click="preset(p.n)"
          class="rounded-lg px-3.5 py-1.5 text-sm font-semibold transition"
          :class="activePreset === p.n ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'">{{ p.label }}</button>
      </div>
      <label class="flex items-center gap-2 text-sm text-slate-500">Từ <input type="date" v-model="filters.from" class="input w-auto" /></label>
      <label class="flex items-center gap-2 text-sm text-slate-500">Đến <input type="date" v-model="filters.to" class="input w-auto" /></label>
      <select v-model="filters.categoryId" class="input w-auto sm:ml-auto">
        <option value="">Tất cả danh mục</option>
        <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
      </select>
    </div>

    <p v-if="error" class="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{{ error }}</p>

    <div v-if="loading && !stats" class="grid grid-cols-2 gap-4 lg:grid-cols-6 xl:grid-cols-5">
      <div v-for="n in 5" :key="n" class="skeleton h-28" :class="n === 1 ? 'col-span-2 lg:col-span-2 xl:col-span-1' : n <= 3 ? 'lg:col-span-2 xl:col-span-1' : 'lg:col-span-3 xl:col-span-1'"></div>
    </div>

    <div v-if="stats" class="space-y-5 transition-opacity" :class="{ 'opacity-60': loading }">
      <div class="grid grid-cols-2 gap-4 lg:grid-cols-6 xl:grid-cols-5">
        <div v-for="(k, i) in kpis" :key="k.label" :class="k.span"
          class="card animate-fade-up p-4 transition hover:-translate-y-0.5 hover:shadow-lg" :style="{ animationDelay: `${i * 60}ms` }">
          <span class="flex h-10 w-10 items-center justify-center rounded-xl" :class="k.tone"><component :is="k.icon" class="h-5 w-5" /></span>
          <p class="mt-3 text-xs font-medium text-slate-500">{{ k.label }}</p>
          <p class="truncate font-extrabold text-slate-900" :class="valueSize(k.value)" :title="String(k.value)">{{ k.value }}</p>
          <p class="truncate text-xs text-slate-400">{{ k.hint }}</p>
        </div>
      </div>

      <p v-if="!stats.kpi.orders" class="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        <CircleAlert class="h-4 w-4 shrink-0" />
        Không có đơn hàng nào trong khoảng thời gian này. Hãy chọn khoảng thời gian{{ filters.categoryId ? ' hoặc danh mục' : '' }} khác.
      </p>

      <div class="grid gap-5 lg:grid-cols-3">
        <div class="card p-5 lg:col-span-2">
          <h2 class="font-bold text-slate-900">Doanh thu và số đơn theo {{ stats.range.group === 'day' ? 'ngày' : 'tháng' }}</h2>
          <p class="mb-3 text-xs text-slate-400">Cột: doanh thu · Đường: số đơn hàng</p>
          <BaseChart type="bar" :data="timeData" :options="timeOptions" />
        </div>
        <div class="card p-5">
          <h2 class="font-bold text-slate-900">Doanh thu theo danh mục</h2>
          <p class="mb-3 text-xs text-slate-400">Tỷ trọng đóng góp doanh thu</p>
          <BaseChart type="doughnut" :data="catData" :options="catOptions" />
        </div>
      </div>

      <div class="grid gap-5 lg:grid-cols-3">
        <div class="card p-5">
          <h2 class="font-bold text-slate-900">Đơn hàng theo trạng thái</h2>
          <p class="mb-3 text-xs text-slate-400">Tất cả đơn trong kỳ, kể cả đơn hủy</p>
          <BaseChart type="doughnut" :data="statusData" :options="statusOptions" />
        </div>

        <div class="card p-5">
          <h2 class="font-bold text-slate-900">Top 5 sản phẩm theo doanh thu</h2>
          <ol class="mt-4 space-y-4">
            <li v-for="(p, i) in stats.topProducts" :key="p.name" class="flex items-start gap-3">
              <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
                :class="i === 0 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'">{{ i + 1 }}</span>
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-semibold text-slate-800">{{ p.name }}</p>
                <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div class="h-full rounded-full bg-linear-to-r from-brand-500 to-violet-500 transition-all duration-700" :style="{ width: `${(p.revenue / maxRevenue) * 100}%` }"></div>
                </div>
                <p class="mt-1 text-xs text-slate-500">{{ p.quantity }} đã bán · <b class="text-slate-700">{{ money(p.revenue) }}</b></p>
              </div>
            </li>
            <li v-if="!stats.topProducts.length" class="text-sm text-slate-400">Chưa có dữ liệu</li>
          </ol>
        </div>

        <div class="card p-5">
          <div class="flex items-center justify-between">
            <h2 class="font-bold text-slate-900">Sắp hết hàng</h2>
            <RouterLink to="/admin/products" class="text-xs font-semibold text-brand-600 hover:underline">Nhập hàng</RouterLink>
          </div>
          <p class="text-xs text-slate-400">Tồn kho từ 5 trở xuống</p>
          <ul class="mt-3 divide-y">
            <li v-for="p in stats.lowStock" :key="p.id" class="flex items-center gap-3 py-2.5">
              <span class="min-w-0 flex-1 truncate text-sm text-slate-700">{{ p.name }}</span>
              <span class="badge" :class="p.stock === 0 ? 'bg-rose-50 text-rose-700 ring-rose-200' : 'bg-amber-50 text-amber-700 ring-amber-200'">
                {{ p.stock === 0 ? 'Hết hàng' : `Còn ${p.stock}` }}
              </span>
            </li>
            <li v-if="!stats.lowStock.length" class="py-3 text-sm text-slate-400">Không có sản phẩm nào sắp hết hàng</li>
          </ul>
        </div>
      </div>

      <div class="card overflow-hidden">
        <div class="flex items-center justify-between px-5 py-4">
          <h2 class="font-bold text-slate-900">Đơn hàng gần đây</h2>
          <RouterLink to="/admin/orders" class="btn btn-soft btn-sm">Xem tất cả <ArrowRight class="h-4 w-4" /></RouterLink>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <tbody class="divide-y">
              <tr v-for="o in stats.recentOrders" :key="o.id" class="transition hover:bg-slate-50/70">
                <td class="px-5 py-3 font-semibold text-slate-800">#{{ o.id }}</td>
                <td class="px-3 py-3 text-slate-700">{{ o.receiver }}</td>
                <td class="px-3 py-3 text-slate-500">{{ new Date(o.createdAt).toLocaleString('vi-VN') }}</td>
                <td class="px-3 py-3 font-semibold">{{ money(o.total) }}</td>
                <td class="px-5 py-3 text-right"><span class="badge" :class="STATUS_STYLE[o.status]">{{ STATUS[o.status] }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <p class="text-xs text-slate-400">Doanh thu tính trên các đơn không bị hủy. Khi chọn một danh mục, chỉ tính phần hàng thuộc danh mục đó. Mục "Sắp hết hàng" không phụ thuộc bộ lọc danh mục.</p>
    </div>
  </div>
</template>