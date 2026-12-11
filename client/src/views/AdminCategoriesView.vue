<script setup>
import { ref, onMounted } from 'vue';
import api from '../services/api';
import { useConfirm } from '../stores/confirm';
import { useToast } from '../stores/toast';
import { iconFor, Plus, Pencil, Trash2, Check, X, LoaderCircle } from '../icons';

const dialog = useConfirm();
const toast = useToast();
const categories = ref([]);
const newName = ref('');
const adding = ref(false);
const editingId = ref(null);
const editName = ref('');

const load = async () => { categories.value = (await api.get('/categories')).data; };
onMounted(load);

async function add() {
  const name = newName.value.trim();
  if (!name) return;
  adding.value = true;
  try {
    await api.post('/categories', { name });
    newName.value = '';
    await load();
    toast.success('Đã thêm danh mục', name);
  } catch (e) {
    toast.error('Không thể thêm', e.response?.data?.message || 'Thêm thất bại');
  } finally {
    adding.value = false;
  }
}

function startEdit(c) { editingId.value = c.id; editName.value = c.name; }
async function saveEdit(c) {
  try {
    await api.put(`/categories/${c.id}`, { name: editName.value });
    editingId.value = null;
    await load();
    toast.success('Đã cập nhật danh mục', editName.value);
  } catch (e) {
    toast.error('Không thể cập nhật', e.response?.data?.message || 'Cập nhật thất bại');
  }
}

async function remove(c) {
  const ok = await dialog.ask({ title: `Xóa danh mục "${c.name}"?`, text: 'Chỉ xóa được danh mục không còn sản phẩm nào.', confirmText: 'Xóa danh mục', danger: true });
  if (!ok) return;
  try {
    await api.delete(`/categories/${c.id}`);
    await load();
    toast.success('Đã xóa danh mục', c.name);
  } catch (e) {
    toast.error('Không thể xóa', e.response?.data?.message || 'Xóa thất bại');
  }
}
</script>

<template>
  <div class="space-y-5">
    <form @submit.prevent="add" class="card flex flex-wrap items-center gap-3 p-4">
      <input v-model="newName" placeholder="Tên danh mục mới, ví dụ: Máy ảnh" class="input min-w-[220px] flex-1" />
      <button class="btn btn-primary" :disabled="adding || !newName.trim()">
        <LoaderCircle v-if="adding" class="h-4 w-4 animate-spin" /><Plus v-else class="h-4 w-4" /> Thêm danh mục
      </button>
    </form>

    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <div v-for="(c, i) in categories" :key="c.id" class="card animate-fade-up p-5 transition hover:-translate-y-0.5 hover:shadow-lg" :style="{ animationDelay: `${i * 40}ms` }">
        <div class="flex items-start gap-4">
          <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><component :is="iconFor(c.slug)" class="h-6 w-6" /></span>
          <div class="min-w-0 flex-1">
            <div v-if="editingId === c.id" class="flex items-center gap-1.5">
              <input v-model="editName" @keyup.enter="saveEdit(c)" @keyup.esc="editingId = null" class="input py-2" autofocus />
              <button class="btn btn-success btn-icon-sm" @click="saveEdit(c)" aria-label="Lưu"><Check class="h-4 w-4" /></button>
              <button class="btn btn-secondary btn-icon-sm" @click="editingId = null" aria-label="Hủy"><X class="h-4 w-4" /></button>
            </div>
            <template v-else>
              <p class="truncate font-bold text-slate-900">{{ c.name }}</p>
              <p class="truncate text-xs text-slate-400">/{{ c.slug }}</p>
            </template>
            <span class="badge mt-2 bg-slate-50 text-slate-600">{{ c._count.products }} sản phẩm</span>
          </div>
        </div>
        <div v-if="editingId !== c.id" class="mt-4 flex gap-2 border-t pt-3">
          <button class="btn btn-soft btn-sm flex-1" @click="startEdit(c)"><Pencil class="h-3.5 w-3.5" /> Đổi tên</button>
          <button class="btn btn-danger-soft btn-sm" :disabled="c._count.products > 0" @click="remove(c)"
            :title="c._count.products > 0 ? 'Danh mục đang có sản phẩm nên không thể xóa' : 'Xóa danh mục'"><Trash2 class="h-3.5 w-3.5" /> Xóa</button>
        </div>
      </div>
    </div>
    <p class="text-xs text-slate-400">Slug (đường dẫn) được tạo tự động khi thêm và giữ nguyên khi đổi tên.</p>
  </div>
</template>