<script setup>
import { ref, onMounted } from 'vue';
import api from '../services/api';

const categories = ref([]);
const newName = ref('');
const editingId = ref(null);
const editName = ref('');
const error = ref('');
const message = ref('');

const load = async () => { categories.value = (await api.get('/categories')).data; };
onMounted(load);

const fail = (e, fallback) => { error.value = e.response?.data?.message || fallback; message.value = ''; };
const ok = (m) => { message.value = m; error.value = ''; };

async function add() {
  if (!newName.value.trim()) return;
  try {
    await api.post('/categories', { name: newName.value });
    newName.value = '';
    await load();
    ok('Đã thêm danh mục');
  } catch (e) {
    fail(e, 'Thêm thất bại');
  }
}

function startEdit(c) {
  editingId.value = c.id;
  editName.value = c.name;
  error.value = '';
  message.value = '';
}

async function saveEdit(c) {
  try {
    await api.put(`/categories/${c.id}`, { name: editName.value });
    editingId.value = null;
    await load();
    ok('Đã cập nhật danh mục');
  } catch (e) {
    fail(e, 'Cập nhật thất bại');
  }
}

async function remove(c) {
  if (!confirm(`Xóa danh mục "${c.name}"?`)) return;
  try {
    await api.delete(`/categories/${c.id}`);
    await load();
    ok('Đã xóa danh mục');
  } catch (e) {
    fail(e, 'Xóa thất bại');
  }
}
</script>

<template>
  <h1 class="text-xl font-bold mb-4">Quản lý danh mục</h1>

  <div class="bg-white rounded-lg shadow p-4 mb-4 flex gap-3">
    <input v-model="newName" @keyup.enter="add" placeholder="Tên danh mục mới, ví dụ: Máy ảnh"
      class="flex-1 border rounded px-3 py-2" />
    <button @click="add" class="bg-blue-600 text-white px-4 rounded">+ Thêm</button>
  </div>

  <p v-if="error" class="text-red-500 mb-3">{{ error }}</p>
  <p v-if="message" class="text-green-600 mb-3">{{ message }}</p>

  <div class="bg-white rounded-lg shadow overflow-x-auto">
    <table class="w-full text-sm">
      <thead class="bg-gray-100 text-left">
        <tr><th class="p-3">Tên danh mục</th><th>Slug</th><th>Số sản phẩm</th><th></th></tr>
      </thead>
      <tbody>
        <tr v-for="c in categories" :key="c.id" class="border-t">
          <td class="p-3">
            <input v-if="editingId === c.id" v-model="editName" @keyup.enter="saveEdit(c)"
              @keyup.esc="editingId = null" class="border rounded px-2 py-1 w-full max-w-xs" />
            <span v-else class="font-medium">{{ c.name }}</span>
          </td>
          <td class="text-gray-500">{{ c.slug }}</td>
          <td>{{ c._count.products }}</td>
          <td class="text-right pr-3 whitespace-nowrap">
            <template v-if="editingId === c.id">
              <button @click="saveEdit(c)" class="text-blue-600 mr-3">Lưu</button>
              <button @click="editingId = null" class="text-gray-500">Hủy</button>
            </template>
            <template v-else>
              <button @click="startEdit(c)" class="text-blue-600 mr-3">Sửa</button>
              <button @click="remove(c)" :disabled="c._count.products > 0"
                :title="c._count.products > 0 ? 'Danh mục đang có sản phẩm nên không thể xóa' : ''"
                class="text-red-500 disabled:opacity-30 disabled:cursor-not-allowed">Xóa</button>
            </template>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <p class="text-xs text-gray-500 mt-3">Slug được tạo tự động khi thêm và giữ nguyên khi đổi tên.</p>
</template>