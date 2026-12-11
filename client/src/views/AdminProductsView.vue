<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue';
import api from '../services/api';
import { money } from '../utils';
import { useConfirm } from '../stores/confirm';
import { useToast } from '../stores/toast';
import { Plus, Search, X, Pencil, Trash2, Upload, LoaderCircle, Package } from '../icons';

const dialog = useConfirm();
const toast = useToast();
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

const products = ref([]);
const categories = ref([]);
const loading = ref(false);
const PAGE_SIZE = 12;
const filters = reactive({ q: '', category: '', stock: '', page: 1 });

async function load() {
  loading.value = true;
  try {
    products.value = (await api.get('/products', { params: { limit: 200, all: 1 } })).data.items;
  } finally {
    loading.value = false;
  }
}
onMounted(async () => {
  categories.value = (await api.get('/categories')).data;
  load();
});

const filtered = computed(() => {
  const q = norm(filters.q);
  return products.value.filter((p) => {
    if (q && !norm(`${p.name} ${p.brand}`).includes(q)) return false;
    if (filters.category && String(p.categoryId) !== String(filters.category)) return false;
    if (filters.stock === 'out' && p.stock !== 0) return false;
    if (filters.stock === 'low' && !(p.stock > 0 && p.stock <= 5)) return false;
    if (filters.stock === 'ok' && p.stock <= 5) return false;
    return true;
  });
});
const totalPages = computed(() => Math.max(1, Math.ceil(filtered.value.length / PAGE_SIZE)));
const pageItems = computed(() => filtered.value.slice((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE));
watch(() => [filters.q, filters.category, filters.stock], () => { filters.page = 1; });
watch(totalPages, (n) => { if (filters.page > n) filters.page = n; });

const stockBadge = (p) => {
  if (p.stock === 0) return { text: 'Hết hàng', cls: 'bg-rose-50 text-rose-700 ring-rose-200' };
  if (p.stock <= 5) return { text: `Sắp hết (${p.stock})`, cls: 'bg-amber-50 text-amber-700 ring-amber-200' };
  return { text: String(p.stock), cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200' };
};

// ---- Form thêm hoặc sửa ----
const showForm = ref(false);
const editingId = ref(null);
const saving = ref(false);
const error = ref('');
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

// ---- Tải ảnh lên ----
const uploading = ref(false);
const uploadError = ref('');
const dragging = ref(false);
const fileInput = ref(null);

async function uploadImage(file) {
  uploadError.value = '';
  if (!file) return;
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) { uploadError.value = 'Chỉ chấp nhận ảnh JPG, PNG, WEBP hoặc GIF'; return; }
  if (file.size > 5 * 1024 * 1024) { uploadError.value = 'Ảnh quá lớn (tối đa 5MB)'; return; }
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
    if (fileInput.value) fileInput.value.value = '';
  }
}
const onPick = (e) => uploadImage(e.target.files?.[0]);
const onDrop = (e) => { dragging.value = false; uploadImage(e.dataTransfer.files?.[0]); };
const onPaste = (e) => {
  const img = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
  if (img) { e.preventDefault(); uploadImage(img); }
};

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
    toast.success(editingId.value ? 'Đã cập nhật sản phẩm' : 'Đã thêm sản phẩm', form.name);
    await load();
  } catch (e) {
    error.value = e.response?.data?.message || 'Lưu thất bại';
  } finally {
    saving.value = false;
  }
}

async function remove(p) {
  const ok = await dialog.ask({
    title: `Xóa "${p.name}"?`,
    text: 'Sản phẩm sẽ bị xóa vĩnh viễn. Nếu sản phẩm đã có trong đơn hàng, bạn chỉ có thể đặt tồn kho về 0.',
    confirmText: 'Xóa sản phẩm',
    danger: true,
  });
  if (!ok) return;
  try {
    await api.delete(`/products/${p.id}`);
    toast.success('Đã xóa sản phẩm', p.name);
    await load();
  } catch (e) {
    toast.error('Không thể xóa', e.response?.data?.message || 'Xóa thất bại');
  }
}
</script>

<template>
  <div class="space-y-4">
    <div class="card flex flex-wrap items-center gap-3 p-4">
      <div class="relative min-w-[220px] flex-1">
        <Search class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input v-model="filters.q" placeholder="Tìm theo tên hoặc thương hiệu..." class="input pl-10" />
      </div>
      <select v-model="filters.category" class="input w-auto">
        <option value="">Mọi danh mục</option>
        <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
      </select>
      <select v-model="filters.stock" class="input w-auto">
        <option value="">Mọi tồn kho</option>
        <option value="ok">Còn hàng</option>
        <option value="low">Sắp hết (≤ 5)</option>
        <option value="out">Hết hàng (đang ẩn)</option>
      </select>
      <button class="btn btn-primary" @click="openCreate"><Plus class="h-4 w-4" /> Thêm sản phẩm</button>
    </div>

    <div class="card overflow-hidden transition-opacity" :class="{ 'opacity-60': loading }">
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr><th class="px-4 py-3">Sản phẩm</th><th class="px-3 py-3">Danh mục</th><th class="px-3 py-3">Giá</th><th class="px-3 py-3">Tồn kho</th><th class="px-4 py-3 text-right">Thao tác</th></tr>
          </thead>
          <tbody class="divide-y">
            <tr v-for="p in pageItems" :key="p.id" class="transition hover:bg-slate-50/70">
              <td class="px-4 py-3">
                <div class="flex items-center gap-3">
                  <img :src="p.imageUrl" class="h-12 w-12 shrink-0 rounded-xl bg-slate-100 object-cover" />
                  <div class="min-w-0">
                    <p class="max-w-xs truncate font-semibold text-slate-800">{{ p.name }}</p>
                    <p class="text-xs text-slate-500">{{ p.brand }}</p>
                  </div>
                </div>
              </td>
              <td class="px-3 py-3"><span class="badge bg-brand-50 text-brand-700 ring-brand-200">{{ p.category.name }}</span></td>
              <td class="whitespace-nowrap px-3 py-3">
                <p class="font-semibold text-slate-900">{{ money(p.salePrice ?? p.price) }}</p>
                <p v-if="p.salePrice" class="text-xs text-slate-400 line-through">{{ money(p.price) }}</p>
              </td>
              <td class="px-3 py-3">
                <span class="badge whitespace-nowrap" :class="stockBadge(p).cls">{{ stockBadge(p).text }}</span>
                <p v-if="p.stock === 0" class="mt-0.5 text-[11px] text-slate-400">Đang ẩn khỏi cửa hàng</p>
              </td>
              <td class="whitespace-nowrap px-4 py-3 text-right">
                <button class="btn btn-soft btn-sm mr-1.5" @click="openEdit(p)"><Pencil class="h-3.5 w-3.5" /> Sửa</button>
                <button class="btn btn-danger-soft btn-icon-sm" @click="remove(p)" title="Xóa" aria-label="Xóa"><Trash2 class="h-4 w-4" /></button>
              </td>
            </tr>
            <tr v-if="!pageItems.length && !loading">
              <td colspan="5" class="px-4 py-14 text-center text-slate-500"><Package class="mx-auto mb-2 h-8 w-8 text-slate-300" />Không có sản phẩm phù hợp.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="flex items-center justify-between text-sm">
      <span class="text-slate-500">{{ filtered.length }} sản phẩm · Trang {{ filters.page }} / {{ totalPages }}</span>
      <div v-if="totalPages > 1" class="flex gap-2">
        <button @click="filters.page--" :disabled="filters.page <= 1" class="btn btn-secondary btn-sm">‹ Trước</button>
        <button @click="filters.page++" :disabled="filters.page >= totalPages" class="btn btn-secondary btn-sm">Sau ›</button>
      </div>
    </div>

    <!-- Form thêm / sửa -->
    <Transition name="modal">
      <div v-if="showForm" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" @click.self="showForm = false">
        <form @submit.prevent="save" @paste="onPaste" class="modal-card card flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden">
          <div class="flex items-center justify-between border-b px-6 py-4">
            <h2 class="text-lg font-bold text-slate-900">{{ editingId ? 'Sửa sản phẩm' : 'Thêm sản phẩm mới' }}</h2>
            <button type="button" class="btn btn-ghost btn-icon-sm" @click="showForm = false" aria-label="Đóng"><X class="h-5 w-5" /></button>
          </div>

          <div class="scroll-thin flex-1 space-y-5 overflow-y-auto p-6">
            <div class="grid gap-4 sm:grid-cols-2">
              <label class="block sm:col-span-2"><span class="mb-1 block text-xs font-semibold text-slate-600">Tên sản phẩm *</span>
                <input v-model="form.name" required placeholder="VD: MacBook Air M2 13 inch" class="input" /></label>
              <label class="block"><span class="mb-1 block text-xs font-semibold text-slate-600">Thương hiệu *</span>
                <input v-model="form.brand" required placeholder="VD: Apple" class="input" /></label>
              <label class="block"><span class="mb-1 block text-xs font-semibold text-slate-600">Danh mục *</span>
                <select v-model="form.categoryId" required class="input">
                  <option value="" disabled>Chọn danh mục</option>
                  <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
                </select></label>
              <label class="block"><span class="mb-1 block text-xs font-semibold text-slate-600">Giá gốc (VNĐ) *</span>
                <input v-model.number="form.price" type="number" min="1" required class="input" /></label>
              <label class="block"><span class="mb-1 block text-xs font-semibold text-slate-600">Giá khuyến mãi (nếu có)</span>
                <input v-model.number="form.salePrice" type="number" min="0" class="input" /></label>
              <label class="block"><span class="mb-1 block text-xs font-semibold text-slate-600">Tồn kho *</span>
                <input v-model.number="form.stock" type="number" min="0" required class="input" /></label>
            </div>

            <div>
              <p class="mb-1 text-xs font-semibold text-slate-600">Ảnh sản phẩm</p>
              <div class="flex gap-4">
                <div class="relative flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-slate-50 ring-1 ring-slate-200">
                  <img v-if="form.imageUrl" :src="form.imageUrl" class="h-full w-full object-cover" />
                  <span v-else class="px-2 text-center text-xs text-slate-400">Chưa có ảnh (dùng ảnh mẫu)</span>
                  <div v-if="uploading" class="absolute inset-0 flex items-center justify-center bg-white/80"><LoaderCircle class="h-6 w-6 animate-spin text-brand-600" /></div>
                </div>
                <div class="min-w-0 flex-1">
                  <div class="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-4 text-center text-sm transition"
                    :class="dragging ? 'border-brand-500 bg-brand-50' : 'border-slate-300 hover:border-brand-300 hover:bg-slate-50'"
                    @click="fileInput.click()" @dragover.prevent="dragging = true" @dragleave="dragging = false" @drop.prevent="onDrop">
                    <Upload class="mb-1 h-6 w-6 text-brand-500" />
                    <span class="font-medium text-slate-700">Bấm để chọn ảnh, kéo thả hoặc dán ảnh (Cmd+V)</span>
                    <span class="text-xs text-slate-400">JPG, PNG, WEBP, GIF · tối đa 5MB</span>
                  </div>
                  <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp,image/gif" class="hidden" @change="onPick" />
                  <div class="mt-2 flex items-center gap-2">
                    <input v-model="form.imageUrl" placeholder="hoặc dán link ảnh" class="input py-2" />
                    <button v-if="form.imageUrl" type="button" @click="form.imageUrl = ''" class="btn btn-danger-soft btn-sm">Xóa ảnh</button>
                  </div>
                  <p v-if="uploadError" class="mt-1 text-xs text-rose-600">{{ uploadError }}</p>
                </div>
              </div>
            </div>

            <label class="block"><span class="mb-1 block text-xs font-semibold text-slate-600">Mô tả</span>
              <textarea v-model="form.description" rows="2" class="input"></textarea></label>
            <label class="block"><span class="mb-1 block text-xs font-semibold text-slate-600">Thông số kỹ thuật (mỗi dòng một mục)</span>
              <textarea v-model="specsText" rows="5" placeholder="CPU: Intel Core i5&#10;RAM: 16GB" class="input font-mono"></textarea></label>
          </div>

          <div class="flex items-center gap-3 border-t bg-slate-50 px-6 py-4">
            <p v-if="error" class="flex-1 text-sm text-rose-600">{{ error }}</p>
            <span v-else class="flex-1"></span>
            <button type="button" class="btn btn-secondary" @click="showForm = false">Hủy</button>
            <button class="btn btn-primary" :disabled="saving || uploading">
              <LoaderCircle v-if="saving" class="h-4 w-4 animate-spin" /> {{ saving ? 'Đang lưu...' : 'Lưu sản phẩm' }}
            </button>
          </div>
        </form>
      </div>
    </Transition>
  </div>
</template>