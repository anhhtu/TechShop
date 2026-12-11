<script setup>
import { ref, onMounted } from 'vue';
import { useRoute, RouterLink } from 'vue-router';
import QRCode from 'qrcode';
import api from '../services/api';
import { money } from '../utils';
import { CircleCheck, Ban, LoaderCircle, CircleAlert } from '../icons';

const route = useRoute();
const order = ref(null);
const qr = ref('');
const error = ref('');
const paying = ref(false);

onMounted(async () => {
  try {
    order.value = (await api.get(`/orders/${route.params.id}`)).data;
    qr.value = await QRCode.toDataURL(`TECHSHOP|ORDER:${order.value.id}|AMOUNT:${order.value.total}`, { width: 260, margin: 1 });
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
  <div>
    <p v-if="error && !order" class="mx-auto max-w-md rounded-xl bg-rose-50 p-4 text-center text-rose-700">{{ error }}</p>

    <div v-else-if="order" class="card animate-fade-up mx-auto max-w-md p-6 text-center">
      <template v-if="order.status === 'CANCELLED'">
        <span class="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-rose-50 text-rose-500"><Ban class="h-8 w-8" /></span>
        <h1 class="mt-4 text-xl font-extrabold text-slate-900">Đơn hàng đã bị hủy</h1>
        <p class="mt-2 text-sm text-slate-500">Đơn hàng #{{ order.id }} không còn cần thanh toán.</p>
        <RouterLink to="/orders" class="btn btn-primary mt-6">Xem đơn hàng</RouterLink>
      </template>

      <template v-else-if="order.paymentStatus === 'PAID'">
        <span class="mx-auto flex h-20 w-20 animate-pop-in items-center justify-center rounded-full bg-emerald-50 text-emerald-500"><CircleCheck class="h-12 w-12" /></span>
        <h1 class="mt-4 text-xl font-extrabold text-slate-900">Thanh toán thành công</h1>
        <p class="mt-2 text-sm text-slate-500">Đơn hàng #{{ order.id }} đã thanh toán <b class="text-slate-800">{{ money(order.total) }}</b>.</p>
        <RouterLink to="/orders" class="btn btn-primary btn-lg mt-6">Xem đơn hàng</RouterLink>
      </template>

      <template v-else>
        <h1 class="text-xl font-extrabold text-slate-900">Thanh toán đơn #{{ order.id }}</h1>
        <div class="mx-auto mt-4 w-fit rounded-2xl bg-white p-3 shadow-soft ring-1 ring-slate-200">
          <img v-if="qr" :src="qr" class="h-60 w-60" alt="Mã QR thanh toán" />
          <div v-else class="skeleton h-60 w-60"></div>
        </div>
        <p class="mt-4 text-3xl font-extrabold text-rose-600">{{ money(order.total) }}</p>
        <dl class="mt-4 space-y-2 rounded-2xl bg-slate-50 p-4 text-left text-sm">
          <div class="flex justify-between"><dt class="text-slate-500">Ngân hàng</dt><dd class="font-semibold">DEMO BANK</dd></div>
          <div class="flex justify-between"><dt class="text-slate-500">Số tài khoản</dt><dd class="font-semibold">0123456789</dd></div>
          <div class="flex justify-between"><dt class="text-slate-500">Chủ tài khoản</dt><dd class="font-semibold">CONG TY TECHSHOP</dd></div>
          <div class="flex justify-between"><dt class="text-slate-500">Nội dung</dt><dd class="font-semibold">TECHSHOP{{ order.id }}</dd></div>
        </dl>
        <p class="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-400"><CircleAlert class="h-3.5 w-3.5" /> Trang thanh toán giả lập phục vụ demo, không phát sinh giao dịch thật.</p>
        <p v-if="error" class="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{{ error }}</p>
        <button @click="confirmPaid" :disabled="paying" class="btn btn-success btn-lg mt-5 w-full">
          <LoaderCircle v-if="paying" class="h-5 w-5 animate-spin" />
          {{ paying ? 'Đang kiểm tra giao dịch...' : 'Tôi đã chuyển khoản' }}
        </button>
        <RouterLink to="/orders" class="btn btn-ghost mt-2 w-full">Thanh toán sau</RouterLink>
      </template>
    </div>
  </div>
</template>