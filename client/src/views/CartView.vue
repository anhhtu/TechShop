<script setup>
import { ref, computed, onMounted } from 'vue';
import { RouterLink } from 'vue-router';
import api from '../services/api';
import { useCart } from '../stores/cart';
import { useToast } from '../stores/toast';
import { money } from '../utils';
import { Trash2, Minus, Plus, ShoppingCart, ArrowRight, ArrowLeft, CircleAlert, ShieldCheck, Truck } from '../icons';

const cart = useCart();
const toast = useToast();
const live = ref({}); // id -> { stock, price, salePrice } lấy từ server
const checked = ref(false);
const checking = ref(false);

async function check() {
  if (!cart.items.length) return;
  checking.value = true;
  try {
    const { data } = await api.get('/products/stock', { params: { ids: cart.items.map((i) => i.id).join(',') } });
    live.value = Object.fromEntries(data.map((p) => [p.id, p]));
    for (const i of cart.items) { // cập nhật giá mới nhất vào giỏ
      const p = live.value[i.id];
      if (p) { i.price = p.price; i.salePrice = p.salePrice; }
    }
    checked.value = true;
  } finally {
    checking.value = false;
  }
}
onMounted(check);

// Sản phẩm không còn trong database cũng coi là hết hàng
const stockOf = (i) => (checked.value ? (live.value[i.id]?.stock ?? 0) : Infinity);
const soldOut = (i) => stockOf(i) <= 0;
const overStock = (i) => !soldOut(i) && i.quantity > stockOf(i);
const unit = (i) => i.salePrice ?? i.price;

const hasProblem = computed(() => cart.items.some((i) => soldOut(i) || overStock(i)));
const availableTotal = computed(() => cart.items.filter((i) => !soldOut(i)).reduce((s, i) => s + unit(i) * i.quantity, 0));
const availableCount = computed(() => cart.items.filter((i) => !soldOut(i)).reduce((s, i) => s + i.quantity, 0));

function inc(i) {
  if (i.quantity < stockOf(i)) i.quantity++;
  else toast.error('Đã đạt số lượng tối đa', `Cửa hàng chỉ còn ${stockOf(i)} sản phẩm.`);
}
const dec = (i) => { if (i.quantity > 1) i.quantity--; };
const removeSoldOut = () => cart.items.filter((i) => soldOut(i)).forEach((i) => cart.remove(i.id));
const fixQuantities = () => cart.items.forEach((i) => { if (overStock(i)) i.quantity = stockOf(i); });
</script>

<template>
  <div>
    <h1 class="mb-6 flex items-center gap-3 text-2xl font-extrabold text-slate-900">
      <ShoppingCart class="h-7 w-7 text-brand-600" /> Giỏ hàng
      <span v-if="cart.items.length" class="badge bg-brand-50 text-brand-700 ring-brand-200">{{ cart.count }} sản phẩm</span>
    </h1>

    <div v-if="!cart.items.length" class="card animate-fade-up px-6 py-16 text-center">
      <span class="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-brand-50 text-brand-500"><ShoppingCart class="h-10 w-10" /></span>
      <h2 class="mt-5 text-xl font-bold text-slate-800">Giỏ hàng của bạn đang trống</h2>
      <p class="mt-1 text-sm text-slate-500">Hãy chọn vài sản phẩm yêu thích nhé.</p>
      <RouterLink to="/" class="btn btn-primary btn-lg mt-6">Tiếp tục mua sắm <ArrowRight class="h-5 w-5" /></RouterLink>
    </div>

    <div v-else class="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
      <div>
        <div v-if="hasProblem" class="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <CircleAlert class="h-5 w-5 shrink-0" />
          <span class="flex-1">Một số sản phẩm trong giỏ đã hết hàng hoặc không đủ số lượng.</span>
          <button v-if="cart.items.some((i) => soldOut(i))" @click="removeSoldOut" class="btn btn-secondary btn-sm">Xóa sản phẩm hết hàng</button>
          <button v-if="cart.items.some((i) => overStock(i))" @click="fixQuantities" class="btn btn-secondary btn-sm">Điều chỉnh số lượng</button>
        </div>

        <TransitionGroup name="list" tag="div" class="space-y-3">
          <div v-for="i in cart.items" :key="i.id" class="card flex gap-4 p-4" :class="{ 'opacity-60': soldOut(i) }">
            <img :src="i.imageUrl" class="h-24 w-24 shrink-0 rounded-xl object-cover bg-slate-100" />
            <div class="flex min-w-0 flex-1 flex-col">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p v-if="soldOut(i)" class="font-semibold text-slate-800">{{ i.name }} <span class="badge ml-1 bg-rose-50 text-rose-700 ring-rose-200">Hết hàng</span></p>
                  <RouterLink v-else :to="`/product/${i.slug}`" class="line-clamp-2 font-semibold text-slate-800 transition hover:text-brand-700">{{ i.name }}</RouterLink>
                  <p class="mt-0.5 text-sm font-bold text-rose-600">{{ money(unit(i)) }}</p>
                  <p v-if="overStock(i)" class="text-xs font-medium text-amber-600">Chỉ còn {{ stockOf(i) }} sản phẩm</p>
                </div>
                <button class="btn btn-danger-soft btn-icon-sm" @click="cart.remove(i.id)" aria-label="Xóa"><Trash2 class="h-4 w-4" /></button>
              </div>
              <div class="mt-auto flex items-center justify-between pt-3">
                <div class="flex items-center rounded-xl ring-1 ring-inset ring-slate-300">
                  <button class="btn btn-ghost btn-icon-sm m-0.5" :disabled="soldOut(i) || i.quantity <= 1" @click="dec(i)" aria-label="Giảm"><Minus class="h-4 w-4" /></button>
                  <span class="w-9 text-center text-sm font-semibold">{{ i.quantity }}</span>
                  <button class="btn btn-ghost btn-icon-sm m-0.5" :disabled="soldOut(i)" @click="inc(i)" aria-label="Tăng"><Plus class="h-4 w-4" /></button>
                </div>
                <p class="font-bold text-slate-900">{{ money(unit(i) * i.quantity) }}</p>
              </div>
            </div>
          </div>
        </TransitionGroup>
        <RouterLink to="/" class="btn btn-ghost mt-4"><ArrowLeft class="h-4 w-4" /> Tiếp tục mua sắm</RouterLink>
      </div>

      <aside class="card sticky top-24 p-5">
        <h2 class="text-lg font-bold text-slate-900">Tóm tắt đơn hàng</h2>
        <dl class="mt-4 space-y-3 text-sm">
          <div class="flex justify-between"><dt class="text-slate-500">Số lượng</dt><dd class="font-medium">{{ availableCount }} sản phẩm</dd></div>
          <div class="flex justify-between border-t pt-3 text-base"><dt class="font-semibold text-slate-800">Tổng cộng</dt><dd class="text-xl font-extrabold text-rose-600">{{ money(availableTotal) }}</dd></div>
        </dl>
        <RouterLink v-if="!hasProblem && !checking" to="/checkout" class="btn btn-primary btn-lg mt-5 w-full">Tiến hành đặt hàng <ArrowRight class="h-5 w-5" /></RouterLink>
        <button v-else disabled class="btn btn-primary btn-lg mt-5 w-full">Tiến hành đặt hàng</button>
        <ul class="mt-5 space-y-2 text-xs text-slate-500">
          <li class="flex items-center gap-2"><ShieldCheck class="h-4 w-4 text-brand-500" /> Bảo hành chính hãng 12 tháng</li>
          <li class="flex items-center gap-2"><Truck class="h-4 w-4 text-brand-500" /> Miễn phí vận chuyển từ 500.000đ</li>
        </ul>
      </aside>
    </div>
  </div>
</template>