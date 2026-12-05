<script setup>
import { ref, onMounted } from 'vue';
import api from '../services/api';
import { money, STATUS } from '../utils';

const orders = ref([]);
onMounted(async () => { orders.value = (await api.get('/orders/me')).data; });
</script>

<template>
  <h1 class="text-xl font-bold mb-4">Đơn hàng của tôi</h1>
  <p v-if="!orders.length">Bạn chưa có đơn hàng nào.</p>
  <div v-for="o in orders" :key="o.id" class="bg-white rounded-lg shadow p-4 mb-4">
    <div class="flex justify-between">
      <b>Đơn #{{ o.id }}</b>
      <span class="text-blue-600">{{ STATUS[o.status] }}</span>
    </div>
    <p class="text-sm text-gray-500">{{ new Date(o.createdAt).toLocaleString('vi-VN') }}</p>
    <ul class="mt-2 text-sm">
      <li v-for="i in o.items" :key="i.id">{{ i.product.name }} x{{ i.quantity }}: {{ money(i.price * i.quantity) }}</li>
    </ul>
    <p class="mt-2 font-bold">Tổng: <span class="text-red-600">{{ money(o.total) }}</span></p>
  </div>
</template>