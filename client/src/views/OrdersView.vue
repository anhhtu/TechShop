<script setup>
import { ref, onMounted } from 'vue';
import { RouterLink } from 'vue-router';
import api from '../services/api';
import { money, STATUS, METHOD } from '../utils';

const STATUS_BADGE = {
  PENDING: 'bg-amber-100 text-amber-700',
  CONFIRMED: 'bg-blue-100 text-blue-700',
  SHIPPING: 'bg-violet-100 text-violet-700',
  DELIVERED: 'bg-green-100 text-green-700',
  CANCELLED: 'bg-red-100 text-red-700',
};

const orders = ref([]);
const cancelling = ref(null);
const error = ref('');
const message = ref('');

const load = async () => { orders.value = (await api.get('/orders/me')).data; };
onMounted(load);

async function cancelOrder(o) {
  if (!confirm(`Hủy đơn #${o.id}? Thao tác này không thể hoàn tác.`)) return;
  cancelling.value = o.id;
  error.value = '';
  message.value = '';
  try {
    await api.post(`/orders/${o.id}/cancel`);
    message.value = `Đã hủy đơn #${o.id}.`;
  } catch (e) {
    error.value = e.response?.data?.message || 'Hủy đơn thất bại';
  } finally {
    cancelling.value = null;
  }
  await load(); // luôn tải lại để hiển thị đúng trạng thái thực tế
}

const payLabel = (o) => {
  if (o.paymentStatus === 'PAID') return 'Đã thanh toán';
  if (o.status === 'CANCELLED') return 'Không thu tiền';
  return o.paymentMethod === 'COD' ? 'Thu tiền khi giao hàng' : 'Chưa thanh toán';
};
</script>

<template>
  <h1 class="text-xl font-bold mb-4">Đơn hàng của tôi</h1>

  <p v-if="message" class="bg-green-50 text-green-700 rounded p-3 mb-4 text-sm">{{ message }}</p>
  <p v-if="error" class="bg-red-50 text-red-700 rounded p-3 mb-4 text-sm">{{ error }}</p>

  <p v-if="!orders.length">Bạn chưa có đơn hàng nào.</p>

  <div v-for="o in orders" :key="o.id" class="bg-white rounded-lg shadow p-4 mb-4">
    <div class="flex justify-between items-center">
      <b>Đơn #{{ o.id }}</b>
      <span :class="['px-2 py-1 rounded-full text-xs font-medium', STATUS_BADGE[o.status]]">{{ STATUS[o.status] }}</span>
    </div>
    <p class="text-sm text-gray-500">{{ new Date(o.createdAt).toLocaleString('vi-VN') }}</p>
    <p class="text-sm mt-1">
      {{ METHOD[o.paymentMethod] }} ·
      <span :class="o.paymentStatus === 'PAID' ? 'text-green-600' : 'text-orange-500'">{{ payLabel(o) }}</span>
    </p>
    <ul class="mt-2 text-sm">
      <li v-for="i in o.items" :key="i.id">{{ i.product.name }} x{{ i.quantity }}: {{ money(i.price * i.quantity) }}</li>
    </ul>
    <p class="mt-2 font-bold">Tổng: <span class="text-red-600">{{ money(o.total) }}</span></p>

    <div class="flex flex-wrap items-center gap-3 mt-3">
      <RouterLink
        v-if="o.paymentMethod === 'BANK_QR' && o.paymentStatus === 'UNPAID' && o.status !== 'CANCELLED'"
        :to="`/payment/${o.id}`"
        class="bg-green-600 text-white px-4 py-1.5 rounded text-sm">
        Thanh toán ngay
      </RouterLink>
      <button v-if="o.status === 'PENDING'" @click="cancelOrder(o)" :disabled="cancelling === o.id"
        class="border border-red-300 text-red-600 px-4 py-1.5 rounded text-sm hover:bg-red-50 disabled:opacity-50">
        {{ cancelling === o.id ? 'Đang hủy...' : 'Hủy đơn' }}
      </button>
      <span v-if="o.status === 'PENDING'" class="text-xs text-gray-400">Bạn có thể hủy khi cửa hàng chưa xác nhận đơn.</span>
      <span v-else-if="o.status === 'CONFIRMED' || o.status === 'SHIPPING'" class="text-xs text-gray-400">
        Đơn đã được xác nhận, vui lòng liên hệ cửa hàng nếu cần hủy.
      </span>
    </div>
  </div>
</template>