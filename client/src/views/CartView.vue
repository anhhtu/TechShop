<script setup>
import { ref, computed, onMounted } from 'vue';
import { RouterLink } from 'vue-router';
import api from '../services/api';
import { useCart } from '../stores/cart';
import { money } from '../utils';

const cart = useCart();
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

const hasProblem = computed(() => cart.items.some((i) => soldOut(i) || overStock(i)));
const availableTotal = computed(() =>
  cart.items.filter((i) => !soldOut(i)).reduce((s, i) => s + (i.salePrice ?? i.price) * i.quantity, 0));

const removeSoldOut = () => cart.items.filter((i) => soldOut(i)).forEach((i) => cart.remove(i.id));
const fixQuantities = () => cart.items.forEach((i) => { if (overStock(i)) i.quantity = stockOf(i); });
</script>

<template>
  <h1 class="text-xl font-bold mb-4">Giỏ hàng</h1>
  <p v-if="!cart.items.length">
    Giỏ hàng trống. <RouterLink to="/" class="text-blue-600 underline">Tiếp tục mua sắm</RouterLink>
  </p>

  <div v-else>
    <div v-if="hasProblem"
      class="bg-amber-50 border border-amber-200 text-amber-800 rounded p-3 mb-4 text-sm flex flex-wrap items-center gap-3">
      <span>Một số sản phẩm trong giỏ đã hết hàng hoặc không đủ số lượng.</span>
      <button v-if="cart.items.some((i) => soldOut(i))" @click="removeSoldOut" class="underline">Xóa sản phẩm hết hàng</button>
      <button v-if="cart.items.some((i) => overStock(i))" @click="fixQuantities" class="underline">Điều chỉnh về số lượng còn lại</button>
    </div>

    <div class="bg-white rounded-lg shadow divide-y">
      <div v-for="i in cart.items" :key="i.id" class="flex items-center gap-4 p-4" :class="{ 'opacity-60': soldOut(i) }">
        <img :src="i.imageUrl" class="w-20 h-20 rounded object-cover" />
        <div class="flex-1">
          <p v-if="soldOut(i)" class="font-medium">
            {{ i.name }}
            <span class="ml-2 text-xs bg-red-100 text-red-700 rounded px-2 py-0.5">Hết hàng</span>
          </p>
          <RouterLink v-else :to="`/product/${i.slug}`" class="font-medium">{{ i.name }}</RouterLink>
          <p class="text-red-600">{{ money(i.salePrice ?? i.price) }}</p>
          <p v-if="overStock(i)" class="text-xs text-orange-600">Chỉ còn {{ stockOf(i) }} sản phẩm</p>
        </div>
        <input type="number" min="1" v-model.number="i.quantity" :disabled="soldOut(i)"
          class="w-20 border rounded px-2 py-1 disabled:bg-gray-100" />
        <button @click="cart.remove(i.id)" class="text-red-500">Xóa</button>
      </div>

      <div class="p-4 flex items-center justify-between">
        <span class="text-lg">Tổng: <b class="text-red-600">{{ money(availableTotal) }}</b></span>
        <RouterLink v-if="!hasProblem && !checking" to="/checkout" class="bg-blue-600 text-white px-6 py-2 rounded">
          Đặt hàng
        </RouterLink>
        <button v-else disabled class="bg-gray-300 text-white px-6 py-2 rounded cursor-not-allowed">Đặt hàng</button>
      </div>
    </div>
  </div>
</template>