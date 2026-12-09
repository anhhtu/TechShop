<script setup>
import { RouterLink } from 'vue-router';
import { money } from '../utils';
import { useCart } from '../stores/cart';
import { useAuth } from '../stores/auth';
const auth = useAuth();

defineProps({ product: { type: Object, required: true } });
const cart = useCart();
</script>

<template>
  <div class="bg-white rounded-lg shadow hover:shadow-md transition p-3 flex flex-col">
    <RouterLink :to="`/product/${product.slug}`">
      <img :src="product.imageUrl" :alt="product.name" class="w-full aspect-square object-cover rounded" />
      <h3 class="mt-2 font-medium line-clamp-2 min-h-[3rem]">{{ product.name }}</h3>
    </RouterLink>
    <div class="mt-auto pt-2">
      <span class="text-red-600 font-bold">{{ money(product.salePrice ?? product.price) }}</span>
      <span v-if="product.salePrice" class="ml-2 text-sm text-gray-400 line-through">{{ money(product.price) }}</span>
    </div>
    <button v-if="!auth.isAdmin" @click="cart.add(product)" class="mt-2 bg-blue-600 text-white py-1.5 rounded hover:bg-blue-700">
      Thêm vào giỏ
    </button>
  </div>
</template>