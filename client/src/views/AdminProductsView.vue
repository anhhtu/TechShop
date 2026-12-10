<script setup>
import { ref, reactive, onMounted } from 'vue';
import api from '../services/api';
import { money } from '../utils';

const products = ref([]);
const categories = ref([]);
const showForm = ref(false);
const editingId = ref(null);
const error = ref('');
const saving = ref(false);
const specsText = ref('');
const form = reactive(emptyForm());

function emptyForm() {
  return { name: '', brand: '', categoryId: '', price: '', salePrice: '', stock: 0, imageUrl: '', description: '' };
}

const specsToText = (s) => Object.entries(s || {}).map(([k, v]) => `${k}: ${v}`).join('\n');

function textToSpecs(text) {
  const specs = {};
  for (const line of text.split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) {
      const k = line.slice(0, i).trim();
      const v = line.slice(i + 1).trim();
      if (k && v) specs[k] = v;
    }
  }
  return specs;
}

async function load() {
  products.value = (await api.get('/products', { params: { limit: 200, all: 1 } })).data.items;
}

onMounted(async () => {
  categories.value = (await api.get('/categories')).data;
  await load();
});

function openCreate() {
  editingId.value = null;
  Object.assign(form, emptyForm());
  specsText.value = '';
  error.value = '';
  showForm.value = true;
}

function openEdit(p) {
  editingId.value = p.id;
  Object.assign(form, {
    name: p.name, brand: p.brand, categoryId: p.categoryId, price: p.price,
    salePrice: p.salePrice ?? '', stock: p.stock, imageUrl: p.imageUrl, description: p.description,
  });
  specsText.value = specsToText(p.specs);
  error.value = '';
  showForm.value = true;
}

async function save() {
  error.value = '';
  saving.value = true;
  const payload = { ...form, specs: textToSpecs(specsText.value) };
  try {
    if (editingId.value) await api.put(`/products/${editingId.value}`, payload);
    else await api.post('/products', payload);
    showForm.value = false;
    await load();
  } catch (e) {
    error.value = e.response?.data?.message || 'Lưu thất bại';
  } finally {
    saving.value = false;
  }
}

async function remove(p) {
  if (!confirm(`Xóa "${p.name}"?`)) return;
  try {
    await api.delete(`/products/${p.id}`);
    await load();
  } catch (e) {
    alert(e.response?.data?.message || 'Xóa thất bại');
  }
}
</script>

<template>
  <div class="flex justify-between items-center mb-4">
    <h1 class="text-xl font-bold">Quản lý sản phẩm</h1>
    <button @click="openCreate" class="bg-blue-600 text-white px-4 py-2 rounded">+ Thêm sản phẩm</button>
  </div>

  <div class="bg-white rounded-lg shadow overflow-x-auto">
    <table class="w-full text-sm">
      <thead class="bg-gray-100 text-left">
        <tr><th class="p-3">Ảnh</th><th>Tên</th><th>Danh mục</th><th>Giá</th><th>Tồn kho</th><th></th></tr>
      </thead>
      <tbody>
        <tr v-for="p in products" :key="p.id" class="border-t">
          <td class="p-3"><img :src="p.imageUrl" class="w-12 h-12 rounded object-cover" /></td>
          <td class="max-w-xs">{{ p.name }}<br /><span class="text-gray-500">{{ p.brand }}</span></td>
          <td>{{ p.category.name }}</td>
          <td>
            {{ money(p.salePrice ?? p.price) }}
            <span v-if="p.salePrice" class="text-gray-400 line-through ml-1">{{ money(p.price) }}</span>
          </td>
          <td :class="p.stock === 0 ? 'text-red-500 font-bold' : ''">
            {{ p.stock }}<span v-if="p.stock === 0" class="ml-1 text-xs font-normal">(đang ẩn)</span>
          </td>
          <td class="text-right pr-3 whitespace-nowrap">
            <button @click="openEdit(p)" class="text-blue-600 mr-3">Sửa</button>
            <button @click="remove(p)" class="text-red-500">Xóa</button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <div v-if="showForm" class="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4"
    @click.self="showForm = false">
    <form @submit.prevent="save"
      class="bg-white rounded-lg shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 space-y-3">
      <h2 class="text-lg font-bold">{{ editingId ? 'Sửa sản phẩm' : 'Thêm sản phẩm' }}</h2>
      <input v-model="form.name" required placeholder="Tên sản phẩm" class="w-full border rounded px-3 py-2" />
      <div class="grid grid-cols-2 gap-3">
        <input v-model="form.brand" required placeholder="Hãng" class="border rounded px-3 py-2" />
        <select v-model="form.categoryId" required class="border rounded px-3 py-2">
          <option value="" disabled>Chọn danh mục</option>
          <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
        <input v-model.number="form.price" type="number" min="1" required placeholder="Giá gốc (VNĐ)"
          class="border rounded px-3 py-2" />
        <input v-model.number="form.salePrice" type="number" min="0" placeholder="Giá khuyến mãi (nếu có)"
          class="border rounded px-3 py-2" />
        <input v-model.number="form.stock" type="number" min="0" required placeholder="Tồn kho"
          class="border rounded px-3 py-2" />
        <input v-model="form.imageUrl" placeholder="Link ảnh (bỏ trống = ảnh mẫu)"
          class="border rounded px-3 py-2" />
      </div>
      <textarea v-model="form.description" rows="2" placeholder="Mô tả"
        class="w-full border rounded px-3 py-2"></textarea>
      <textarea v-model="specsText" rows="5"
        placeholder="Thông số, mỗi dòng một mục. Ví dụ:&#10;cpu: Intel Core i5&#10;ram: 16GB"
        class="w-full border rounded px-3 py-2 font-mono text-sm"></textarea>
      <p v-if="error" class="text-red-500 text-sm">{{ error }}</p>
      <div class="flex justify-end gap-3">
        <button type="button" @click="showForm = false" class="px-4 py-2 border rounded">Hủy</button>
        <button :disabled="saving" class="px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-50">
          {{ saving ? 'Đang lưu...' : 'Lưu' }}
        </button>
      </div>
    </form>
  </div>
</template>