<script setup>
import { reactive, ref } from 'vue';
import { useRouter, RouterLink } from 'vue-router';
import api from '../services/api';
import { useCart } from '../stores/cart';
import { useAuth } from '../stores/auth';
import { money } from '../utils';
import { User, Phone, MapPin, Banknote, QrCode, LoaderCircle, Check, ArrowLeft, CircleAlert } from '../icons';

const cart = useCart();
const auth = useAuth();
const router = useRouter();
const form = reactive({ receiver: auth.user?.name || '', phone: '', address: '', paymentMethod: 'COD' });
const error = ref('');
const loading = ref(false);

const METHODS = [
  { key: 'COD', icon: Banknote, title: 'Thanh toán khi nhận hàng', text: 'Trả tiền mặt cho nhân viên giao hàng' },
  { key: 'BANK_QR', icon: QrCode, title: 'Chuyển khoản qua mã QR', text: 'Quét mã và xác nhận ngay sau khi đặt hàng' },
];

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
  <div>
    <h1 class="mb-6 text-2xl font-extrabold text-slate-900">Thanh toán</h1>

    <div v-if="!cart.items.length" class="card px-6 py-14 text-center">
      <p class="text-slate-600">Giỏ hàng đang trống.</p>
      <RouterLink to="/" class="btn btn-primary mt-4">Về trang chủ</RouterLink>
    </div>

    <form v-else @submit.prevent="submit" class="grid items-start gap-6 lg:grid-cols-[1fr_24rem]">
      <div class="space-y-6">
        <section class="card space-y-4 p-5">
          <h2 class="font-bold text-slate-900">Thông tin giao hàng</h2>
          <div class="relative"><User class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input v-model="form.receiver" required placeholder="Họ tên người nhận" class="input pl-10" /></div>
          <div class="relative"><Phone class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input v-model="form.phone" required placeholder="Số điện thoại" class="input pl-10" /></div>
          <div class="relative"><MapPin class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input v-model="form.address" required placeholder="Địa chỉ giao hàng" class="input pl-10" /></div>
        </section>

        <section class="card p-5">
          <h2 class="mb-4 font-bold text-slate-900">Phương thức thanh toán</h2>
          <div class="grid gap-3 sm:grid-cols-2">
            <label v-for="m in METHODS" :key="m.key"
              class="group relative flex cursor-pointer gap-3 rounded-2xl p-4 ring-1 ring-inset transition has-[:checked]:bg-brand-50 has-[:checked]:ring-2 has-[:checked]:ring-brand-500"
              :class="form.paymentMethod === m.key ? '' : 'ring-slate-200 hover:ring-slate-300'">
              <input type="radio" v-model="form.paymentMethod" :value="m.key" class="sr-only" />
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm"><component :is="m.icon" class="h-5 w-5" /></span>
              <span class="min-w-0"><span class="block text-sm font-semibold text-slate-800">{{ m.title }}</span><span class="block text-xs text-slate-500">{{ m.text }}</span></span>
              <Check v-if="form.paymentMethod === m.key" class="absolute right-3 top-3 h-5 w-5 rounded-full bg-brand-600 p-1 text-white" />
            </label>
          </div>
        </section>
      </div>

      <aside class="card sticky top-24 p-5">
        <h2 class="font-bold text-slate-900">Đơn hàng của bạn</h2>
        <ul class="mt-4 max-h-72 space-y-3 overflow-y-auto scroll-thin pr-1">
          <li v-for="i in cart.items" :key="i.id" class="flex items-center gap-3">
            <span class="relative shrink-0">
              <img :src="i.imageUrl" class="h-14 w-14 rounded-xl object-cover bg-slate-100" />
              <span class="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-700 px-1 text-[11px] font-bold text-white">{{ i.quantity }}</span>
            </span>
            <span class="line-clamp-2 min-w-0 flex-1 text-sm text-slate-700">{{ i.name }}</span>
            <span class="text-sm font-semibold">{{ money((i.salePrice ?? i.price) * i.quantity) }}</span>
          </li>
        </ul>
        <div class="mt-4 flex items-center justify-between border-t pt-4">
          <span class="font-semibold text-slate-800">Tổng cộng</span>
          <span class="text-xl font-extrabold text-rose-600">{{ money(cart.total) }}</span>
        </div>
        <p v-if="error" class="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-700"><CircleAlert class="mt-0.5 h-4 w-4 shrink-0" /> {{ error }}</p>
        <button :disabled="loading" class="btn btn-primary btn-lg mt-5 w-full">
          <LoaderCircle v-if="loading" class="h-5 w-5 animate-spin" />
          {{ loading ? 'Đang xử lý...' : form.paymentMethod === 'BANK_QR' ? 'Tiếp tục thanh toán' : 'Xác nhận đặt hàng' }}
        </button>
        <RouterLink to="/cart" class="btn btn-ghost mt-2 w-full"><ArrowLeft class="h-4 w-4" /> Quay lại giỏ hàng</RouterLink>
      </aside>
    </form>
  </div>
</template>