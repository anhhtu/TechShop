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
const uploading = ref(false);
const uploadError = ref('');
const dragging = ref(false);
const fileInput = ref(null);

async function uploadImage(file) {
  uploadError.value = '';
  if (!file) return;
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
    uploadError.value = 'Chỉ chấp nhận ảnh JPG, PNG, WEBP hoặc GIF';
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    uploadError.value = 'Ảnh quá lớn (tối đa 5MB)';
    return;
  }
  uploading.value = true;
  try {
    const fd = new FormData();
    fd.append('image', file);
    const { data } = await api.post('/uploads/product-image', fd);
    form.imageUrl = data.url;
  } catch (e) {
    uploadError.value = e.response?.data?.message || 'Tải ảnh thất bại';
  } finally {
    uploading.value = false;
    if (fileInput.value) fileInput.value.value = ''; // cho phép chọn lại cùng một file
  }
}

const onPick = (e) => uploadImage(e.target.files?.[0]);
const onDrop = (e) => { dragging.value = false; uploadImage(e.dataTransfer.files?.[0]); };
// Dán ảnh từ clipboard: chỉ xử lý khi clipboard có ảnh, dán chữ vào các ô nhập vẫn bình thường
const onPaste = (e) => {
  const img = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
  if (img) { e.preventDefault(); uploadImage(img); }
};
const clearImage = () => { form.imageUrl = ''; };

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
  uploadError.value = '';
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
  uploadError.value = '';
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
    <form @submit.prevent="save" @paste="onPaste"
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
      </div>
      <!-- Ảnh sản phẩm -->
      <div>
        <p class="text-sm font-medium mb-1">Ảnh sản phẩm</p>
        <div class="flex gap-3 items-start">
          <div class="w-28 h-28 shrink-0 rounded border bg-gray-50 flex items-center justify-center overflow-hidden relative">
            <img v-if="form.imageUrl" :src="form.imageUrl" class="w-full h-full object-cover" />
            <span v-else class="text-xs text-gray-400 text-center px-2">Chưa có ảnh (sẽ dùng ảnh mẫu)</span>
            <div v-if="uploading" class="absolute inset-0 bg-white/80 flex items-center justify-center text-xs">Đang tải...</div>
          </div>
          <div class="flex-1 min-w-0">
            <div class="border-2 border-dashed rounded p-3 text-sm text-center cursor-pointer"
              :class="dragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-300'"
              @click="fileInput.click()" @dragover.prevent="dragging = true" @dragleave="dragging = false"
              @drop.prevent="onDrop">
              Bấm để chọn ảnh, kéo thả vào đây, hoặc dán ảnh (Cmd+V)
              <p class="text-xs text-gray-400 mt-1">JPG, PNG, WEBP, GIF · tối đa 5MB</p>
            </div>
            <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp,image/gif"
              class="hidden" @change="onPick" />
            <div class="flex items-center gap-2 mt-2">
              <input v-model="form.imageUrl" placeholder="hoặc dán link ảnh" class="flex-1 min-w-0 border rounded px-2 py-1 text-sm" />
              <button v-if="form.imageUrl" type="button" @click="clearImage"
                class="text-sm text-red-500 whitespace-nowrap">Xóa ảnh</button>
            </div>
            <p v-if="uploadError" class="text-xs text-red-500 mt-1">{{ uploadError }}</p>
          </div>
        </div>
      </div>
      <textarea v-model="form.description" rows="2" placeholder="Mô tả"
        class="w-full border rounded px-3 py-2"></textarea>
      <textarea v-model="specsText" rows="5"
        placeholder="Thông số, mỗi dòng một mục. Ví dụ:&#10;cpu: Intel Core i5&#10;ram: 16GB"
        class="w-full border rounded px-3 py-2 font-mono text-sm"></textarea>
      <p v-if="error" class="text-red-500 text-sm">{{ error }}</p>
      <div class="flex justify-end gap-3">
        <button type="button" @click="showForm = false" class="px-4 py-2 border rounded">Hủy</button>
        <button :disabled="saving || uploading" class="px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-50">
          {{ saving ? 'Đang lưu...' : 'Lưu' }}
        </button>
      </div>
    </form>
  </div>
</template>