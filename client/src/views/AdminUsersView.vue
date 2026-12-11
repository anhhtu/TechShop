<script setup>
import { ref, reactive, watch, onMounted } from 'vue';
import api from '../services/api';
import { useAuth } from '../stores/auth';
import { useConfirm } from '../stores/confirm';
import { useToast } from '../stores/toast';
import { money, STATUS, STATUS_STYLE } from '../utils';
import { Search, X, Eye, KeyRound, Ban, CircleCheck, Copy } from '../icons';

const auth = useAuth();
const dialog = useConfirm();
const toast = useToast();

const users = ref([]);
const total = ref(0);
const totalPages = ref(1);
const filters = reactive({ q: '', role: '', status: '', page: 1 });
const keyword = ref('');
const detail = ref(null);
const tempPassword = ref(null);

async function load() {
  const { data } = await api.get('/users', { params: { ...filters, limit: 12 } });
  users.value = data.items;
  total.value = data.total;
  totalPages.value = data.totalPages;
}
const search = () => { filters.q = keyword.value.trim(); filters.page = 1; };
watch(filters, load, { deep: true });
onMounted(load);

const initials = (name) => (name || '?').split(' ').filter(Boolean).slice(-2).map((w) => w[0]).join('').toUpperCase();
const date = (d) => new Date(d).toLocaleDateString('vi-VN');

async function update(u, data, okMsg) {
  try {
    await api.patch(`/users/${u.id}`, data);
    toast.success(okMsg, u.name);
  } catch (e) {
    toast.error('Cập nhật thất bại', e.response?.data?.message || 'Vui lòng thử lại');
  }
  await load();
}

async function toggleActive(u) {
  const lock = u.isActive;
  const ok = await dialog.ask({
    title: lock ? `Khóa tài khoản "${u.name}"?` : `Mở khóa tài khoản "${u.name}"?`,
    text: lock ? 'Người dùng sẽ bị đăng xuất và không thể đăng nhập cho đến khi được mở khóa.' : 'Người dùng sẽ có thể đăng nhập trở lại.',
    confirmText: lock ? 'Khóa tài khoản' : 'Mở khóa',
    danger: lock,
  });
  if (ok) update(u, { isActive: !u.isActive }, lock ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản');
}

async function changeRole(u, event) {
  const el = event.target;
  const role = el.value;
  const ok = await dialog.ask({
    title: `Đổi vai trò của "${u.name}"?`,
    text: `Vai trò mới: ${role === 'ADMIN' ? 'Quản trị viên (toàn quyền quản trị)' : 'Khách hàng'}.`,
    confirmText: 'Đổi vai trò',
  });
  if (!ok) { el.value = u.role; return; } // hoàn lại lựa chọn cũ
  update(u, { role }, 'Đã đổi vai trò');
}

async function resetPassword(u) {
  const ok = await dialog.ask({
    title: `Đặt lại mật khẩu cho "${u.name}"?`,
    text: 'Mật khẩu cũ sẽ không dùng được nữa. Hệ thống sẽ tạo một mật khẩu tạm cho bạn gửi lại người dùng.',
    confirmText: 'Đặt lại mật khẩu',
  });
  if (!ok) return;
  try {
    const { data } = await api.post(`/users/${u.id}/reset-password`);
    tempPassword.value = { name: u.name, email: u.email, password: data.tempPassword };
  } catch (e) {
    toast.error('Đặt lại thất bại', e.response?.data?.message || 'Vui lòng thử lại');
  }
}

async function openDetail(u) {
  try {
    detail.value = (await api.get(`/users/${u.id}`)).data;
  } catch (e) {
    toast.error('Không tải được thông tin', e.response?.data?.message || '');
  }
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast.success('Đã sao chép'); } catch { toast.error('Không sao chép được'); }
}
</script>

<template>
  <div class="space-y-4">
    <div class="card flex flex-wrap items-center gap-3 p-4">
      <form @submit.prevent="search" class="relative min-w-[240px] flex-1">
        <Search class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input v-model="keyword" placeholder="Tìm theo tên hoặc email..." class="input pl-10" />
      </form>
      <button @click="search" class="btn btn-primary">Tìm kiếm</button>
      <select v-model="filters.role" @change="filters.page = 1" class="input w-auto">
        <option value="">Mọi vai trò</option><option value="USER">Khách hàng</option><option value="ADMIN">Quản trị viên</option>
      </select>
      <select v-model="filters.status" @change="filters.page = 1" class="input w-auto">
        <option value="">Mọi trạng thái</option><option value="active">Đang hoạt động</option><option value="locked">Đã khóa</option>
      </select>
      <span class="text-sm text-slate-500">{{ total }} người dùng</span>
    </div>

    <div class="card overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr><th class="px-4 py-3">Người dùng</th><th class="px-3 py-3">Vai trò</th><th class="px-3 py-3">Đơn hàng</th><th class="px-3 py-3">Tổng chi tiêu</th><th class="px-3 py-3">Ngày tạo</th><th class="px-3 py-3">Trạng thái</th><th class="px-4 py-3 text-right">Thao tác</th></tr>
          </thead>
          <tbody class="divide-y">
            <tr v-for="u in users" :key="u.id" class="transition hover:bg-slate-50/70" :class="{ 'bg-rose-50/40': !u.isActive }">
              <td class="px-4 py-3">
                <div class="flex items-center gap-3">
                  <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-brand-500 to-violet-600 text-xs font-bold text-white">{{ initials(u.name) }}</span>
                  <div class="min-w-0">
                    <p class="truncate font-semibold text-slate-800">{{ u.name }}<span v-if="u.id === auth.user.id" class="ml-1.5 text-xs font-normal text-slate-400">(bạn)</span></p>
                    <p class="truncate text-xs text-slate-500">{{ u.email }}</p>
                  </div>
                </div>
              </td>
              <td class="px-3 py-3">
                <select :value="u.role" :disabled="u.id === auth.user.id" @change="changeRole(u, $event)" class="input w-auto py-1.5 disabled:opacity-60">
                  <option value="USER">Khách hàng</option><option value="ADMIN">Quản trị viên</option>
                </select>
              </td>
              <td class="px-3 py-3">{{ u.orderCount }}</td>
              <td class="whitespace-nowrap px-3 py-3 font-semibold">{{ money(u.totalSpent) }}</td>
              <td class="whitespace-nowrap px-3 py-3 text-slate-500">{{ date(u.createdAt) }}</td>
              <td class="px-3 py-3">
                <span class="badge" :class="u.isActive ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-rose-50 text-rose-700 ring-rose-200'">{{ u.isActive ? 'Hoạt động' : 'Đã khóa' }}</span>
              </td>
              <td class="whitespace-nowrap px-4 py-3 text-right">
                <button class="btn btn-soft btn-sm mr-1.5" @click="openDetail(u)"><Eye class="h-3.5 w-3.5" /> Chi tiết</button>
                <template v-if="u.id !== auth.user.id">
                  <button class="btn btn-ghost btn-icon-sm" @click="resetPassword(u)" title="Đặt lại mật khẩu" aria-label="Đặt lại mật khẩu"><KeyRound class="h-4 w-4" /></button>
                  <button class="btn btn-icon-sm" :class="u.isActive ? 'btn-danger-soft' : 'btn-success'" @click="toggleActive(u)"
                    :title="u.isActive ? 'Khóa tài khoản' : 'Mở khóa'" :aria-label="u.isActive ? 'Khóa tài khoản' : 'Mở khóa'">
                    <component :is="u.isActive ? Ban : CircleCheck" class="h-4 w-4" />
                  </button>
                </template>
              </td>
            </tr>
            <tr v-if="!users.length"><td colspan="7" class="px-4 py-12 text-center text-slate-500">Không tìm thấy người dùng nào.</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="totalPages > 1" class="flex items-center justify-between text-sm">
      <span class="text-slate-500">Trang {{ filters.page }} / {{ totalPages }}</span>
      <div class="flex gap-2">
        <button @click="filters.page--" :disabled="filters.page <= 1" class="btn btn-secondary btn-sm">‹ Trước</button>
        <button @click="filters.page++" :disabled="filters.page >= totalPages" class="btn btn-secondary btn-sm">Sau ›</button>
      </div>
    </div>

    <!-- Chi tiết người dùng -->
    <Transition name="modal">
      <div v-if="detail" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" @click.self="detail = null">
        <div class="modal-card card max-h-[90vh] w-full max-w-lg overflow-y-auto p-6">
          <div class="flex items-start gap-4">
            <span class="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-brand-500 to-violet-600 text-lg font-bold text-white">{{ initials(detail.name) }}</span>
            <div class="min-w-0 flex-1">
              <h2 class="truncate text-lg font-bold text-slate-900">{{ detail.name }}</h2>
              <p class="truncate text-sm text-slate-500">{{ detail.email }}</p>
              <div class="mt-2 flex flex-wrap gap-2">
                <span class="badge bg-brand-50 text-brand-700 ring-brand-200">{{ detail.role === 'ADMIN' ? 'Quản trị viên' : 'Khách hàng' }}</span>
                <span class="badge" :class="detail.isActive ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-rose-50 text-rose-700 ring-rose-200'">{{ detail.isActive ? 'Đang hoạt động' : 'Đã khóa' }}</span>
              </div>
            </div>
            <button class="btn btn-ghost btn-icon-sm" @click="detail = null" aria-label="Đóng"><X class="h-5 w-5" /></button>
          </div>
          <p class="mt-3 text-xs text-slate-400">Tham gia ngày {{ date(detail.createdAt) }}</p>

          <h3 class="mb-2 mt-5 text-sm font-bold text-slate-900">Đơn hàng gần đây</h3>
          <p v-if="!detail.orders.length" class="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">Chưa có đơn hàng.</p>
          <ul v-else class="divide-y rounded-2xl ring-1 ring-slate-200">
            <li v-for="o in detail.orders" :key="o.id" class="flex items-center gap-3 px-4 py-2.5 text-sm">
              <b class="w-14 text-slate-800">#{{ o.id }}</b>
              <span class="flex-1 text-slate-500">{{ date(o.createdAt) }}</span>
              <span class="font-semibold">{{ money(o.total) }}</span>
              <span class="badge" :class="STATUS_STYLE[o.status]">{{ STATUS[o.status] }}</span>
            </li>
          </ul>
        </div>
      </div>
    </Transition>

    <!-- Mật khẩu tạm -->
    <Transition name="modal">
      <div v-if="tempPassword" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
        <div class="modal-card card w-full max-w-sm p-6">
          <span class="flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600"><KeyRound class="h-6 w-6" /></span>
          <h2 class="mt-3 text-lg font-bold text-slate-900">Đã đặt lại mật khẩu</h2>
          <p class="mt-1 text-sm text-slate-500">Tài khoản: <b class="text-slate-700">{{ tempPassword.email }}</b></p>
          <div class="mt-4 flex items-center gap-2">
            <code class="flex-1 rounded-xl bg-slate-100 px-4 py-3 font-mono text-lg font-semibold tracking-wide text-slate-800">{{ tempPassword.password }}</code>
            <button class="btn btn-secondary btn-icon" @click="copy(tempPassword.password)" title="Sao chép" aria-label="Sao chép"><Copy class="h-4 w-4" /></button>
          </div>
          <p class="mt-3 rounded-xl bg-rose-50 p-3 text-xs text-rose-700">Mật khẩu này chỉ hiển thị một lần. Hãy gửi cho người dùng rồi đóng hộp thoại này.</p>
          <button class="btn btn-primary mt-5 w-full" @click="tempPassword = null">Đã ghi lại, đóng</button>
        </div>
      </div>
    </Transition>
  </div>
</template>