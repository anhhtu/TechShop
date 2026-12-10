<script setup>
import { ref, onMounted } from 'vue';
import { useRoute, RouterLink } from 'vue-router';
import QRCode from 'qrcode';
import api from '../services/api';
import { money } from '../utils';

const route = useRoute();
const order = ref(null);
const qr = ref('');
const error = ref('');
const paying = ref(false);

onMounted(async () => {
  try {
    order.value = (await api.get(`/orders/${route.params.id}`)).data;
    qr.value = await QRCode.toDataURL(
      `TECHSHOP|ORDER:${order.value.id}|AMOUNT:${order.value.total}`,
      { width: 240, margin: 1 },
    );
  } catch {
    error.value = 'Không tìm thấy đơn hàng';
  }
});

async function confirmPaid() {
  paying.value = true;
  error.value = '';
  try {
    await new Promise((r) => setTimeout(r, 1500)); // giả lập thời gian chờ ngân hàng xác nhận
    order.value = (await api.post(`/orders/${order.value.id}/pay`)).data;
  } catch (e) {
    error.value = e.response?.data?.message || 'Xác nhận thanh toán thất bại';
  } finally {
    paying.value = false;
  }
}
</script>

<template>
  <p v-if="error && !order" class="text-red-500">{{ error }}</p>

  <div v-else-if="order" class="max-w-md mx-auto bg-white rounded-lg shadow p-6 text-center">
    <template v-if="order.status === 'CANCELLED'">
      <div class="text-red-500 text-5xl mb-2">×</div>
      <h1 class="text-xl font-bold">Đơn hàng đã bị hủy</h1>
      <p class="mt-2 text-gray-600">Đơn hàng #{{ order.id }} không còn cần thanh toán.</p>
      <RouterLink to="/orders" class="inline-block mt-5 bg-blue-600 text-white px-6 py-2 rounded">Xem đơn hàng
      </RouterLink>
    </template>

    <template v-else-if="order.paymentStatus === 'PAID'">
      <div class="text-green-600 text-5xl mb-2">✓</div>
      <h1 class="text-xl font-bold">Thanh toán thành công</h1>
      <p class="mt-2">Đơn hàng #{{ order.id }} đã thanh toán {{ money(order.total) }}.</p>
      <RouterLink to="/orders" class="inline-block mt-5 bg-blue-600 text-white px-6 py-2 rounded">
        Xem đơn hàng
      </RouterLink>
    </template>

    <template v-else>
      <h1 class="text-xl font-bold">Thanh toán đơn #{{ order.id }}</h1>
      <img v-if="qr" :src="qr" class="mx-auto my-4" />
      <p class="text-2xl font-bold text-red-600">{{ money(order.total) }}</p>
      <div class="text-sm text-left bg-gray-50 rounded p-3 mt-4 space-y-1">
        <p>Ngân hàng: <b>DEMO BANK</b></p>
        <p>Số tài khoản: <b>0123456789</b></p>
        <p>Chủ tài khoản: <b>CONG TY TECHSHOP</b></p>
        <p>Nội dung: <b>TECHSHOP{{ order.id }}</b></p>
      </div>
      <p class="text-xs text-gray-400 mt-2">
        Trang thanh toán giả lập phục vụ demo, không phát sinh giao dịch thật.
      </p>
      <p v-if="error" class="text-red-500 mt-2">{{ error }}</p>
      <button @click="confirmPaid" :disabled="paying"
        class="mt-4 w-full bg-green-600 text-white py-2 rounded disabled:opacity-50">
        {{ paying ? 'Đang kiểm tra giao dịch...' : 'Tôi đã chuyển khoản' }}
      </button>
      <RouterLink to="/orders" class="block mt-3 text-sm text-gray-500 underline">Thanh toán sau</RouterLink>
    </template>
  </div>
</template>