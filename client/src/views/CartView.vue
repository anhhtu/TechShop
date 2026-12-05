<script setup>
import { RouterLink } from 'vue-router';
import { useCart } from '../stores/cart';
import { money } from '../utils';

const cart = useCart();
</script>

<template>
  <h1 class="text-xl font-bold mb-4">Giỏ hàng</h1>
  <p v-if="!cart.items.length">
    Giỏ hàng trống. <RouterLink to="/" class="text-blue-600 underline">Tiếp tục mua sắm</RouterLink>
  </p>
  <div v-else class="bg-white rounded-lg shadow divide-y">
    <div v-for="i in cart.items" :key="i.id" class="flex items-center gap-4 p-4">
      <img :src="i.imageUrl" class="w-20 h-20 rounded object-cover" />
      <div class="flex-1">
        <RouterLink :to="`/product/${i.slug}`" class="font-medium">{{ i.name }}</RouterLink>
        <p class="text-red-600">{{ money(i.salePrice ?? i.price) }}</p>
      </div>
      <input type="number" min="1" v-model.number="i.quantity" class="w-20 border rounded px-2 py-1" />
      <button @click="cart.remove(i.id)" class="text-red-500">Xóa</button>
    </div>
    <div class="p-4 flex items-center justify-between">
      <span class="text-lg">Tổng: <b class="text-red-600">{{ money(cart.total) }}</b></span>
      <RouterLink to="/checkout" class="bg-blue-600 text-white px-6 py-2 rounded">Đặt hàng</RouterLink>
    </div>
  </div>
</template>