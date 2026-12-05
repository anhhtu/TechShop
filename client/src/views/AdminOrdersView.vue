<script setup>
import { ref, onMounted } from 'vue';
import api from '../services/api';
import { money, STATUS } from '../utils';

const orders = ref([]);
onMounted(async () => { orders.value = (await api.get('/orders')).data; });
const setStatus = (o) => api.patch(`/orders/${o.id}/status`, { status: o.status });
</script>

<template>
  <h1 class="text-xl font-bold mb-4">Quản lý đơn hàng</h1>
  <div class="bg-white rounded-lg shadow overflow-x-auto">
    <table class="w-full text-sm">
      <thead class="bg-gray-100 text-left">
        <tr><th class="p-3">Mã</th><th>Khách</th><th>Sản phẩm</th><th>Tổng</th><th>Trạng thái</th></tr>
      </thead>
      <tbody>
        <tr v-for="o in orders" :key="o.id" class="border-t">
          <td class="p-3">#{{ o.id }}</td>
          <td>{{ o.receiver }}<br /><span class="text-gray-500">{{ o.phone }}</span></td>
          <td>{{ o.items.map((i) => `${i.product.name} x${i.quantity}`).join(', ') }}</td>
          <td>{{ money(o.total) }}</td>
          <td>
            <select v-model="o.status" @change="setStatus(o)" class="border rounded px-2 py-1">
              <option v-for="(t, k) in STATUS" :key="k" :value="k">{{ t }}</option>
            </select>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>