<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRoute, RouterLink } from 'vue-router';
import api from '../services/api';
import { money, moneyToWords, METHOD, SHOP } from '../utils';
import { Printer, ArrowLeft, CircleAlert } from '../icons';

const route = useRoute();
const order = ref(null);
const error = ref('');

onMounted(async () => {
  try {
    order.value = (await api.get(`/orders/${route.params.id}`)).data;
    if (route.query.print) setTimeout(() => window.print(), 400); // mở từ nút "In HĐ" thì tự bật hộp thoại in
  } catch (e) {
    error.value = e.response?.data?.message || 'Không tải được đơn hàng';
  }
});

const print = () => window.print();
const invoiceNo = computed(() => `HD-${String(order.value.id).padStart(6, '0')}`);
const day = (d) => new Date(d).toLocaleDateString('vi-VN');
const payText = computed(() => {
  const o = order.value;
  if (o.paymentStatus === 'PAID') return `${METHOD[o.paymentMethod]} (đã thanh toán)`;
  return o.paymentMethod === 'COD' ? 'Thanh toán khi nhận hàng' : `${METHOD[o.paymentMethod]} (chưa thanh toán)`;
});
</script>

<template>
  <div class="mx-auto max-w-3xl p-4 print:p-0">
    <div v-if="error" class="card mt-10 p-8 text-center">
      <CircleAlert class="mx-auto h-10 w-10 text-rose-500" />
      <p class="mt-3 font-semibold text-slate-800">{{ error }}</p>
      <RouterLink to="/admin/orders" class="btn btn-primary mt-4"><ArrowLeft class="h-4 w-4" /> Quay lại</RouterLink>
    </div>

    <template v-else-if="order">
      <div class="mb-4 flex flex-wrap items-center gap-3 print:hidden">
        <RouterLink to="/admin/orders" class="btn btn-secondary"><ArrowLeft class="h-4 w-4" /> Quay lại</RouterLink>
        <button @click="print" class="btn btn-primary"><Printer class="h-4 w-4" /> In hóa đơn / Lưu PDF</button>
        <span class="text-xs text-slate-500">Trong hộp thoại in, chọn "Lưu dưới dạng PDF" để xuất file.</span>
      </div>

      <div class="rounded-2xl bg-white p-8 text-slate-900 shadow-soft ring-1 ring-slate-900/5 print:rounded-none print:p-0 print:shadow-none print:ring-0">
        <p v-if="order.status === 'CANCELLED'" class="mb-4 border-2 border-red-500 py-2 text-center font-bold text-red-600">
          ĐƠN HÀNG ĐÃ HỦY - CHỨNG TỪ NÀY KHÔNG CÓ GIÁ TRỊ
        </p>

        <div class="flex items-start justify-between gap-6 border-b-2 border-slate-900 pb-4">
          <div>
            <p class="text-2xl font-extrabold tracking-tight">{{ SHOP.name }}</p>
            <p class="mt-1 text-sm">{{ SHOP.address }}</p>
            <p class="text-sm">Điện thoại: {{ SHOP.phone }} · Email: {{ SHOP.email }}</p>
            <p class="text-sm">Mã số thuế: {{ SHOP.taxCode }}</p>
          </div>
          <div class="text-right text-sm">
            <p>Số: <b>{{ invoiceNo }}</b></p>
            <p>Mã đơn hàng: <b>#{{ order.id }}</b></p>
            <p>Ngày đặt hàng: {{ day(order.createdAt) }}</p>
            <p>Ngày in: {{ day(new Date()) }}</p>
          </div>
        </div>

        <h1 class="my-6 text-center text-2xl font-extrabold tracking-widest">HÓA ĐƠN BÁN HÀNG</h1>

        <div class="mb-5 grid gap-1 text-sm">
          <p>Người nhận: <b>{{ order.receiver }}</b></p>
          <p>Điện thoại: {{ order.phone }}</p>
          <p>Địa chỉ giao hàng: {{ order.address }}</p>
          <p v-if="order.user">Tài khoản đặt hàng: {{ order.user.name }} ({{ order.user.email }})</p>
          <p>Hình thức thanh toán: {{ payText }}</p>
        </div>

        <table class="w-full border-collapse text-sm">
          <thead>
            <tr class="bg-slate-100">
              <th class="w-12 border border-slate-300 px-2 py-2">STT</th>
              <th class="border border-slate-300 px-2 py-2 text-left">Tên sản phẩm</th>
              <th class="w-16 border border-slate-300 px-2 py-2">SL</th>
              <th class="w-32 border border-slate-300 px-2 py-2 text-right">Đơn giá</th>
              <th class="w-36 border border-slate-300 px-2 py-2 text-right">Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(i, idx) in order.items" :key="i.id">
              <td class="border border-slate-300 px-2 py-2 text-center">{{ idx + 1 }}</td>
              <td class="border border-slate-300 px-2 py-2">{{ i.product.name }}</td>
              <td class="border border-slate-300 px-2 py-2 text-center">{{ i.quantity }}</td>
              <td class="border border-slate-300 px-2 py-2 text-right">{{ money(i.price) }}</td>
              <td class="border border-slate-300 px-2 py-2 text-right">{{ money(i.price * i.quantity) }}</td>
            </tr>
            <tr class="font-bold">
              <td colspan="4" class="border border-slate-300 px-2 py-2 text-right">Tổng cộng</td>
              <td class="border border-slate-300 px-2 py-2 text-right">{{ money(order.total) }}</td>
            </tr>
          </tbody>
        </table>

        <p class="mt-3 text-sm">Số tiền viết bằng chữ: <i>{{ moneyToWords(order.total) }}</i></p>

        <div class="mt-10 grid grid-cols-2 text-center text-sm">
          <div><p class="font-semibold">Người mua hàng</p><p class="text-xs text-slate-500">(Ký, ghi rõ họ tên)</p></div>
          <div><p class="font-semibold">Người bán hàng</p><p class="text-xs text-slate-500">(Ký, đóng dấu)</p></div>
        </div>
        <div class="h-24"></div>
        <p class="border-t pt-3 text-center text-xs text-slate-500">Cảm ơn quý khách đã mua hàng tại {{ SHOP.name }}!</p>
      </div>
    </template>
  </div>
</template>