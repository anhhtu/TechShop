<script setup>
import { ref, reactive, watch, onMounted } from 'vue';
import api from '../services/api';
import ProductCard from '../components/ProductCard.vue';

const categories = ref([]);
const products = ref([]);
const loading = ref(false);
const totalPages = ref(1);
const keyword = ref('');
const filters = reactive({ category: '', q: '', sort: 'newest', page: 1 });

async function load() {
  loading.value = true;
  try {
    const { data } = await api.get('/products', { params: { ...filters, limit: 12 } });
    products.value = data.items;
    totalPages.value = data.totalPages;
  } finally {
    loading.value = false;
  }
}

const pick = (slug) => { filters.category = slug; filters.page = 1; };
const search = () => { filters.q = keyword.value; filters.page = 1; };
const chip = (on) => [
  'px-3 py-1 rounded-full border',
  on ? 'bg-blue-600 text-white border-blue-600' : 'bg-white hover:bg-gray-100',
];

watch(filters, load, { deep: true });
onMounted(async () => {
  categories.value = (await api.get('/categories')).data;
  load();
});
</script>

<template>
  <div>
    <div class="flex flex-wrap gap-2 mb-4">
      <button @click="pick('')" :class="chip(filters.category === '')">Tất cả</button>
      <button v-for="c in categories" :key="c.id" @click="pick(c.slug)"
        :class="chip(filters.category === c.slug)">{{ c.name }}</button>
    </div>

    <div class="flex gap-3 mb-6">
      <input v-model="keyword" @keyup.enter="search" placeholder="Tìm sản phẩm, hãng..."
        class="flex-1 border rounded px-3 py-2 bg-white" />
      <button @click="search" class="bg-blue-600 text-white px-4 rounded">Tìm</button>
      <select v-model="filters.sort" @change="filters.page = 1" class="border rounded px-2 bg-white">
        <option value="newest">Mới nhất</option>
        <option value="price_asc">Giá tăng dần</option>
        <option value="price_desc">Giá giảm dần</option>
      </select>
    </div>

    <p v-if="loading" class="text-gray-500">Đang tải...</p>
    <p v-else-if="!products.length" class="text-gray-500">Không tìm thấy sản phẩm.</p>
    <div v-else class="grid grid-cols-2 md:grid-cols-4 gap-4">
      <ProductCard v-for="p in products" :key="p.id" :product="p" />
    </div>

    <div v-if="totalPages > 1" class="flex justify-center gap-2 mt-6">
      <button v-for="n in totalPages" :key="n" @click="filters.page = n" :class="chip(filters.page === n)">{{ n }}</button>
    </div>
  </div>
</template>