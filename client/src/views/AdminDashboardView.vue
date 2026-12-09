<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue';
import { RouterLink } from 'vue-router';
import api from '../services/api';
import BaseChart from '../components/BaseChart.vue';
import { money, STATUS } from '../utils';

const fmt = (d) => d.toLocaleDateString('en-CA'); // YYYY-MM-DD theo giờ máy
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };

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
watch(filters, load, { deep: true });
onMounted(async () => {
  categories.value = (await api.get('/categories')).data;
  load();
});

// ---- Số liệu tổng quan ----
const kpis = computed(() => {
  const k = stats.value.kpi;
  return [
    { label: 'Doanh thu (đơn không hủy)', value: money(k.revenue), color: 'text-blue-600' },
    { label: 'Đã thanh toán', value: money(k.paidRevenue), color: 'text-green-600' },
    { label: 'Số đơn hàng', value: k.orders },
    { label: 'Giá trị TB mỗi đơn', value: money(k.avgOrder) },
    { label: 'Sản phẩm đã bán', value: k.itemsSold },
    { label: 'Khách hàng mới', value: k.newUsers },
  ];
});

// ---- Biểu đồ ----
const COLORS = ['#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#65a30d', '#ea580c'];
const STATUS_COLOR = { PENDING: '#f59e0b', CONFIRMED: '#2563eb', SHIPPING: '#7c3aed', DELIVERED: '#16a34a', CANCELLED: '#dc2626' };
const label = (key) => (key.length === 7 ? `${key.slice(5)}/${key.slice(0, 4)}` : `${key.slice(8)}/${key.slice(5, 7)}`);

const timeData = computed(() => ({
  labels: stats.value.series.map((s) => label(s.key)),
  datasets: [
    { type: 'bar', label: 'Doanh thu', data: stats.value.series.map((s) => s.revenue), backgroundColor: '#2563eb', yAxisID: 'y', order: 2 },
    { type: 'line', label: 'Số đơn', data: stats.value.series.map((s) => s.orders), borderColor: '#f59e0b', backgroundColor: '#f59e0b', yAxisID: 'y1', tension: 0.3, order: 1 },
  ],
}));
const timeOptions = {
  interaction: { mode: 'index', intersect: false },
  scales: {
    y: { position: 'left', ticks: { callback: (v) => `${v / 1e6}tr` } },
    y1: { position: 'right', grid: { drawOnChartArea: false }, ticks: { precision: 0 } },
  },
  plugins: {
    tooltip: {
      callbacks: {
        label: (c) => (c.dataset.yAxisID === 'y' ? `Doanh thu: ${money(c.parsed.y)}` : `Số đơn: ${c.parsed.y}`),
      },
    },
  },
};

const catData = computed(() => ({
  labels: stats.value.byCategory.map((c) => c.name),
  datasets: [{ data: stats.value.byCategory.map((c) => c.revenue), backgroundColor: COLORS }],
}));
const catOptions = {
  plugins: {
    legend: { position: 'bottom' },
    tooltip: { callbacks: { label: (c) => `${c.label}: ${money(c.parsed)}` } },
  },
};

const statusData = computed(() => {
  const keys = Object.keys(STATUS);
  return {
    labels: keys.map((k) => STATUS[k]),
    datasets: [{ data: keys.map((k) => stats.value.statusCounts[k] || 0), backgroundColor: keys.map((k) => STATUS_COLOR[k]) }],
  };
});
const statusOptions = {
  plugins: {
    legend: { position: 'bottom' },
    tooltip: { callbacks: { label: (c) => `${c.label}: ${c.parsed} đơn` } },
  },
};
</script>

<template>
  <div class="flex flex-wrap items-end gap-3 mb-5">
    <h1 class="text-xl font-bold mr-auto">Thống kê</h1>
    <div class="flex gap-2">
      <button v-for="n in [7, 30, 90, 365]" :key="n" @click="preset(n)"
        class="px-3 py-1 rounded border bg-white hover:bg-gray-100 text-sm">{{ n === 365 ? '1 năm' : n + ' ngày' }}</button>
    </div>
    <label class="text-sm">Từ
      <input type="date" v-model="filters.from" class="border rounded px-2 py-1 bg-white" />
    </label>
    <label class="text-sm">Đến
      <input type="date" v-model="filters.to" class="border rounded px-2 py-1 bg-white" />
    </label>
    <select v-model="filters.categoryId" class="border rounded px-2 py-1.5 bg-white text-sm">
      <option value="">Tất cả danh mục</option>
      <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
    </select>
  </div>

  <p v-if="error" class="text-red-500 mb-3">{{ error }}</p>
  <p v-if="loading && !stats" class="text-gray-500">Đang tải...</p>

  <div v-if="stats" :class="{ 'opacity-60': loading }">
    <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-5">
      <div v-for="k in kpis" :key="k.label" class="bg-white rounded-lg shadow p-4">
        <p class="text-xs text-gray-500">{{ k.label }}</p>
        <p class="text-lg font-bold mt-1" :class="k.color">{{ k.value }}</p>
      </div>
    </div>

    <p v-if="!stats.kpi.orders"
      class="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded p-3 mb-5 text-sm">
      Không có đơn hàng nào trong khoảng thời gian này. Hãy chọn khoảng thời gian khác{{ filters.categoryId ? ' hoặc danh mục khác' : '' }}.
    </p>

    <div class="grid lg:grid-cols-3 gap-4 mb-4">
      <div class="bg-white rounded-lg shadow p-4 lg:col-span-2">
        <h2 class="font-semibold mb-2">Doanh thu và số đơn theo {{ stats.range.group === 'day' ? 'ngày' : 'tháng' }}</h2>
        <BaseChart type="bar" :data="timeData" :options="timeOptions" />
      </div>
      <div class="bg-white rounded-lg shadow p-4">
        <h2 class="font-semibold mb-2">Doanh thu theo danh mục</h2>
        <BaseChart type="doughnut" :data="catData" :options="catOptions" />
      </div>
    </div>

    <div class="grid lg:grid-cols-3 gap-4 mb-4">
      <div class="bg-white rounded-lg shadow p-4">
        <h2 class="font-semibold mb-2">Đơn hàng theo trạng thái</h2>
        <BaseChart type="doughnut" :data="statusData" :options="statusOptions" />
      </div>

      <div class="bg-white rounded-lg shadow p-4">
        <h2 class="font-semibold mb-2">Top 5 sản phẩm theo doanh thu</h2>
        <table class="w-full text-sm">
          <thead class="text-left text-gray-500"><tr><th class="py-1">Sản phẩm</th><th>SL</th><th class="text-right">Doanh thu</th></tr></thead>
          <tbody>
            <tr v-for="p in stats.topProducts" :key="p.name" class="border-t">
              <td class="py-1.5 pr-2">{{ p.name }}</td>
              <td>{{ p.quantity }}</td>
              <td class="text-right whitespace-nowrap">{{ money(p.revenue) }}</td>
            </tr>
            <tr v-if="!stats.topProducts.length"><td colspan="3" class="py-2 text-gray-500">Chưa có dữ liệu</td></tr>
          </tbody>
        </table>
      </div>

      <div class="bg-white rounded-lg shadow p-4">
        <h2 class="font-semibold mb-2">Sắp hết hàng (tồn ≤ 5)</h2>
        <table class="w-full text-sm">
          <tbody>
            <tr v-for="p in stats.lowStock" :key="p.id" class="border-t">
              <td class="py-1.5 pr-2"><RouterLink :to="`/product/${p.slug}`" class="hover:text-blue-600">{{ p.name }}</RouterLink></td>
              <td class="text-right font-bold" :class="p.stock === 0 ? 'text-red-500' : 'text-orange-500'">{{ p.stock }}</td>
            </tr>
            <tr v-if="!stats.lowStock.length"><td class="py-2 text-gray-500">Không có sản phẩm nào sắp hết hàng</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="bg-white rounded-lg shadow p-4">
      <div class="flex justify-between mb-2">
        <h2 class="font-semibold">Đơn hàng gần đây</h2>
        <RouterLink to="/admin/orders" class="text-sm text-blue-600">Xem tất cả</RouterLink>
      </div>
      <table class="w-full text-sm">
        <tbody>
          <tr v-for="o in stats.recentOrders" :key="o.id" class="border-t">
            <td class="py-1.5">#{{ o.id }}</td>
            <td>{{ o.receiver }}</td>
            <td>{{ new Date(o.createdAt).toLocaleString('vi-VN') }}</td>
            <td>{{ money(o.total) }}</td>
            <td class="text-right">{{ STATUS[o.status] }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="text-xs text-gray-500 mt-3">
      Doanh thu tính trên các đơn không bị hủy. Khi chọn một danh mục, chỉ tính phần hàng thuộc danh mục đó. "Khách hàng mới" và "Sắp hết hàng" không phụ thuộc bộ lọc danh mục.
    </p>
  </div>
</template>