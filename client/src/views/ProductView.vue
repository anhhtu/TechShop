<script setup>
import { ref, watch } from 'vue';
import { useRoute, RouterLink } from 'vue-router';
import api from '../services/api';
import { money } from '../utils';
import { useCart } from '../stores/cart';
import { useAuth } from '../stores/auth';

const auth = useAuth();
const route = useRoute();
const cart = useCart();
const product = ref(null);
const qty = ref(1);
const error = ref('');

async function load(slug) {
  product.value = null;
  error.value = '';
  qty.value = 1;
  try {
    const { data } = await api.get(`/products/${slug}`);
    if (route.params.slug === slug) product.value = data; // bỏ qua kết quả cũ nếu khách đã chuyển sản phẩm khác
  } catch (e) {
    if (route.params.slug === slug) error.value = e.response?.data?.message || 'Không tìm thấy sản phẩm';
  }
}

// Theo dõi slug: bấm từ sản phẩm này sang sản phẩm khác (cùng một component) vẫn tải lại dữ liệu
watch(() => route.params.slug, (slug) => { if (slug) load(slug); }, { immediate: true });
</script>

<template>
  <div v-if="error" class="text-center py-10">
    <p class="text-gray-600">{{ error }}</p>
    <RouterLink to="/" class="inline-block mt-4 bg-blue-600 text-white px-5 py-2 rounded">Về trang chủ</RouterLink>
  </div>
  <div v-else-if="product" class="grid md:grid-cols-2 gap-8 bg-white p-6 rounded-lg shadow">
    <img :src="product.imageUrl" class="w-full rounded" />
    <div>
      <p class="text-sm text-gray-500">{{ product.category.name }} · {{ product.brand }}</p>
      <h1 class="text-2xl font-bold mt-1">{{ product.name }}</h1>
      <div class="mt-3">
        <span class="text-2xl text-red-600 font-bold">{{ money(product.salePrice ?? product.price) }}</span>
        <span v-if="product.salePrice" class="ml-3 text-gray-400 line-through">{{ money(product.price) }}</span>
      </div>
      <p class="mt-2 text-sm">Còn {{ product.stock }} sản phẩm</p>
      <p class="mt-3">{{ product.description }}</p>

      <h2 class="font-semibold mt-5 mb-2">Thông số kỹ thuật</h2>
      <table class="w-full text-sm">
        <tr v-for="(v, k) in product.specs" :key="k" class="border-b">
          <td class="py-1.5 pr-4 text-gray-500 uppercase w-1/3">{{ k }}</td>
          <td>{{ v }}</td>
        </tr>
      </table>

      <div v-if="!auth.isAdmin" class="flex items-center gap-3 mt-6">
        <input type="number" min="1" :max="product.stock" v-model.number="qty" class="w-20 border rounded px-2 py-2" />
        <button @click="cart.add(product, qty)" class="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700">
          Thêm vào giỏ
        </button>
      </div>
    </div>
  </div>
</template>