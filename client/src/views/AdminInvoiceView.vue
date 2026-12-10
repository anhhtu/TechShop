<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRoute, RouterLink } from 'vue-router';
import api from '../services/api';
import { money, moneyToWords, METHOD, SHOP } from '../utils';

const route = useRoute();
const order = ref(null);
const error = ref('');
const print = () => window.print();

onMounted(async () => {
  try {
    order.value = (await api.get(`/orders/${route.params.id}`)).data;
    if (route.query.print) setTimeout(() => window.print(), 400); // mở từ nút "In HĐ" thì tự bật hộp thoại in
  } catch (e) {
    error.value = e.response?.data?.message || 'Không tải được đơn hàng';
  }
});

const invoiceNo = computed(() => `HD-${String(order.value.id).padStart(6, '0')}`);
const day = (d) => new Date(d).toLocaleDateString('vi-VN');
const payText = computed(() => {
  const o = order.value;
  if (o.paymentStatus === 'PAID') return `${METHOD[o.paymentMethod]} (đã thanh toán)`;
  return o.paymentMethod === 'COD' ? 'Thanh toán khi nhận hàng' : `${METHOD[o.paymentMethod]} (chưa thanh toán)`;
});
</script>

<template>
  <p v-if="error" class="text-red-500">{{ error }}</p>

  <div v-else-if="order" class="max-w-3xl mx-auto">
    <div class="flex gap-3 mb-4 print:hidden">
      <button @click="print" class="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
        In hóa đơn / Lưu PDF
      </button>
      <RouterLink to="/admin/orders" class="border px-4 py-2 rounded bg-white hover:bg-gray-50">Quay lại</RouterLink>
      <span class="text-sm text-gray-500 self-center">Trong hộp thoại in, chọn "Lưu dưới dạng PDF" để xuất file.</span>
    </div>

    <div class="bg-white shadow p-8 print:shadow-none print:p-0 text-gray-900">
      <p v-if="order.status === 'CANCELLED'"
        class="border-2 border-red-500 text-red-600 text-center font-bold py-2 mb-4">
        ĐƠN HÀNG ĐÃ HỦY - CHỨNG TỪ NÀY KHÔNG CÓ GIÁ TRỊ
      </p>

      <div class="flex justify-between items-start border-b pb-4">
        <div>
          <p class="text-xl font-bold text-blue-700">{{ SHOP.name }}</p>
          <p class="text-sm">{{ SHOP.address }}</p>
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

      <h1 class="text-2xl font-bold text-center my-5 tracking-wide">HÓA ĐƠN BÁN HÀNG</h1>

      <div class="text-sm space-y-1 mb-4">
        <p>Người nhận: <b>{{ order.receiver }}</b></p>
        <p>Điện thoại: {{ order.phone }}</p>
        <p>Địa chỉ giao hàng: {{ order.address }}</p>
        <p v-if="order.user">Tài khoản đặt hàng: {{ order.user.name }} ({{ order.user.email }})</p>
        <p>Hình thức thanh toán: {{ payText }}</p>
      </div>

      <table class="w-full text-sm border-collapse">
        <thead>
          <tr class="bg-gray-100">
            <th class="border px-2 py-2 w-12">STT</th>
            <th class="border px-2 py-2 text-left">Tên sản phẩm</th>
            <th class="border px-2 py-2 w-16">SL</th>
            <th class="border px-2 py-2 text-right w-32">Đơn giá</th>
            <th class="border px-2 py-2 text-right w-36">Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(i, idx) in order.items" :key="i.id">
            <td class="border px-2 py-2 text-center">{{ idx + 1 }}</td>
            <td class="border px-2 py-2">{{ i.product.name }}</td>
            <td class="border px-2 py-2 text-center">{{ i.quantity }}</td>
            <td class="border px-2 py-2 text-right">{{ money(i.price) }}</td>
            <td class="border px-2 py-2 text-right">{{ money(i.price * i.quantity) }}</td>
          </tr>
          <tr class="font-bold">
            <td colspan="4" class="border px-2 py-2 text-right">Tổng cộng</td>
            <td class="border px-2 py-2 text-right">{{ money(order.total) }}</td>
          </tr>
        </tbody>
      </table>

      <p class="text-sm mt-3">Số tiền viết bằng chữ: <i>{{ moneyToWords(order.total) }}</i></p>

      <div class="grid grid-cols-2 text-center text-sm mt-10">
        <div><p class="font-semibold">Người mua hàng</p><p class="text-xs text-gray-500">(Ký, ghi rõ họ tên)</p></div>
        <div><p class="font-semibold">Người bán hàng</p><p class="text-xs text-gray-500">(Ký, đóng dấu)</p></div>
      </div>
      <div class="h-24"></div>
      <p class="text-center text-xs text-gray-500 border-t pt-3">Cảm ơn quý khách đã mua hàng tại {{ SHOP.name }}!</p>
    </div>
  </div>
</template>