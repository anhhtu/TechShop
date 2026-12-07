<script setup>
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import api from '../services/api';
import { useCart } from '../stores/cart';
import { useAuth } from '../stores/auth';
import { money } from '../utils';

const cart = useCart();
const auth = useAuth();
const router = useRouter();
const form = reactive({
  receiver: auth.user?.name || '', phone: '', address: '', paymentMethod: 'COD',
});
const error = ref('');
const loading = ref(false);

async function submit() {
  error.value = '';
  loading.value = true;
  try {
    const { data } = await api.post('/orders', {
      ...form,
      items: cart.items.map((i) => ({ productId: i.id, quantity: i.quantity })),
    });
    cart.clear();
    router.push(data.paymentMethod === 'BANK_QR' ? `/payment/${data.id}` : '/orders');
  } catch (e) {
    error.value = e.response?.data?.message || 'Đặt hàng thất bại';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <h1 class="text-xl font-bold mb-4">Thanh toán</h1>
  <p v-if="!cart.items.length">Giỏ hàng trống.</p>
  <form v-else @submit.prevent="submit" class="grid md:grid-cols-2 gap-6">
    <div class="bg-white p-5 rounded-lg shadow space-y-3">
      <input v-model="form.receiver" required placeholder="Họ tên người nhận" class="w-full border rounded px-3 py-2" />
      <input v-model="form.phone" required placeholder="Số điện thoại" class="w-full border rounded px-3 py-2" />
      <input v-model="form.address" required placeholder="Địa chỉ giao hàng" class="w-full border rounded px-3 py-2" />
      <div class="space-y-2 pt-2">
        <p class="font-medium">Phương thức thanh toán</p>
        <label class="flex items-center gap-2">
          <input type="radio" value="COD" v-model="form.paymentMethod" /> Thanh toán khi nhận hàng (COD)
        </label>
        <label class="flex items-center gap-2">
          <input type="radio" value="BANK_QR" v-model="form.paymentMethod" /> Chuyển khoản qua mã QR (giả lập)
        </label>
      </div>
    </div>
    <div class="bg-white p-5 rounded-lg shadow">
      <div v-for="i in cart.items" :key="i.id" class="flex justify-between py-1 text-sm">
        <span>{{ i.name }} x{{ i.quantity }}</span>
        <span>{{ money((i.salePrice ?? i.price) * i.quantity) }}</span>
      </div>
      <p class="border-t mt-3 pt-3 font-bold">Tổng cộng: <span class="text-red-600">{{ money(cart.total) }}</span></p>
      <p v-if="error" class="text-red-500 mt-2">{{ error }}</p>
      <button :disabled="loading" class="mt-4 w-full bg-blue-600 text-white py-2 rounded disabled:opacity-50">
        {{ loading ? 'Đang xử lý...' : form.paymentMethod === 'BANK_QR' ? 'Tiếp tục thanh toán' : 'Xác nhận đặt hàng' }}
      </button>
    </div>
  </form>
</template>