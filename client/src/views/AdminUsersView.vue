<script setup>
import { ref, reactive, watch, onMounted } from 'vue';
import api from '../services/api';
import { useAuth } from '../stores/auth';
import { money, STATUS } from '../utils';

const auth = useAuth();
const users = ref([]);
const total = ref(0);
const totalPages = ref(1);
const filters = reactive({ q: '', role: '', status: '', page: 1 });
const keyword = ref('');
const error = ref('');
const message = ref('');
const detail = ref(null);
const tempPassword = ref(null);

async function load() {
  const { data } = await api.get('/users', { params: { ...filters, limit: 12 } });
  users.value = data.items;
  total.value = data.total;
  totalPages.value = data.totalPages;
}
const search = () => { filters.q = keyword.value; filters.page = 1; };
watch(filters, load, { deep: true });
onMounted(load);

const fail = (e, fallback) => { error.value = e.response?.data?.message || fallback; message.value = ''; };
const ok = (m) => { message.value = m; error.value = ''; };

async function update(u, data, okMsg) {
  try {
    await api.patch(`/users/${u.id}`, data);
    ok(okMsg);
  } catch (e) {
    fail(e, 'Cập nhật thất bại');
  }
  await load();
}

function toggleActive(u) {
  const action = u.isActive ? 'Khóa' : 'Mở khóa';
  if (!confirm(`${action} tài khoản "${u.name}"?`)) return;
  update(u, { isActive: !u.isActive }, u.isActive ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản');
}

function changeRole(u, event) {
  const role = event.target.value;
  const name = role === 'ADMIN' ? 'Quản trị viên' : 'Khách hàng';
  if (!confirm(`Đổi vai trò của "${u.name}" thành ${name}?`)) {
    event.target.value = u.role; // hoàn lại lựa chọn cũ
    return;
  }
  update(u, { role }, 'Đã đổi vai trò');
}

async function resetPassword(u) {
  if (!confirm(`Đặt lại mật khẩu cho "${u.name}"? Mật khẩu cũ sẽ không dùng được nữa.`)) return;
  try {
    const { data } = await api.post(`/users/${u.id}/reset-password`);
    tempPassword.value = { name: u.name, email: u.email, password: data.tempPassword };
  } catch (e) {
    fail(e, 'Đặt lại mật khẩu thất bại');
  }
}

async function openDetail(u) {
  try {
    detail.value = (await api.get(`/users/${u.id}`)).data;
  } catch (e) {
    fail(e, 'Không tải được thông tin');
  }
}

const copy = (text) => navigator.clipboard?.writeText(text);
const date = (d) => new Date(d).toLocaleDateString('vi-VN');
</script>

<template>
  <div class="flex flex-wrap items-center gap-3 mb-4">
    <h1 class="text-xl font-bold mr-auto">
      Quản lý người dùng <span class="text-sm font-normal text-gray-500">({{ total }})</span>
    </h1>
    <input v-model="keyword" @keyup.enter="search" placeholder="Tìm theo tên hoặc email..."
      class="border rounded px-3 py-2 bg-white w-64" />
    <button @click="search" class="bg-blue-600 text-white px-4 py-2 rounded">Tìm</button>
    <select v-model="filters.role" @change="filters.page = 1" class="border rounded px-2 py-2 bg-white">
      <option value="">Mọi vai trò</option>
      <option value="USER">Khách hàng</option>
      <option value="ADMIN">Quản trị viên</option>
    </select>
    <select v-model="filters.status" @change="filters.page = 1" class="border rounded px-2 py-2 bg-white">
      <option value="">Mọi trạng thái</option>
      <option value="active">Đang hoạt động</option>
      <option value="locked">Đã khóa</option>
    </select>
  </div>

  <p v-if="error" class="text-red-500 mb-3">{{ error }}</p>
  <p v-if="message" class="text-green-600 mb-3">{{ message }}</p>

  <div class="bg-white rounded-lg shadow overflow-x-auto">
    <table class="w-full text-sm">
      <thead class="bg-gray-100 text-left">
        <tr>
          <th class="p-3">Người dùng</th><th>Vai trò</th><th>Đơn hàng</th>
          <th>Tổng chi tiêu</th><th>Ngày tạo</th><th>Trạng thái</th><th></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="u in users" :key="u.id" class="border-t" :class="u.isActive ? '' : 'bg-red-50'">
          <td class="p-3">
            <b>{{ u.name }}</b>
            <span v-if="u.id === auth.user.id" class="ml-1 text-xs text-gray-500">(bạn)</span><br />
            <span class="text-gray-500">{{ u.email }}</span>
          </td>
          <td>
            <select :value="u.role" :disabled="u.id === auth.user.id" @change="changeRole(u, $event)"
              class="border rounded px-2 py-1 bg-white disabled:opacity-60">
              <option value="USER">Khách hàng</option>
              <option value="ADMIN">Quản trị viên</option>
            </select>
          </td>
          <td>{{ u.orderCount }}</td>
          <td>{{ money(u.totalSpent) }}</td>
          <td>{{ date(u.createdAt) }}</td>
          <td><span :class="u.isActive ? 'text-green-600' : 'text-red-500'">{{ u.isActive ? 'Hoạt động' : 'Đã khóa' }}</span></td>
          <td class="text-right pr-3 whitespace-nowrap">
            <button @click="openDetail(u)" class="text-blue-600 mr-3">Chi tiết</button>
            <template v-if="u.id !== auth.user.id">
              <button @click="resetPassword(u)" class="text-orange-600 mr-3">Đặt lại MK</button>
              <button @click="toggleActive(u)" :class="u.isActive ? 'text-red-500' : 'text-green-600'">
                {{ u.isActive ? 'Khóa' : 'Mở khóa' }}
              </button>
            </template>
          </td>
        </tr>
        <tr v-if="!users.length"><td colspan="7" class="p-4 text-gray-500">Không tìm thấy người dùng nào.</td></tr>
      </tbody>
    </table>
  </div>

  <div v-if="totalPages > 1" class="flex justify-center gap-2 mt-4">
    <button v-for="n in totalPages" :key="n" @click="filters.page = n"
      :class="['px-3 py-1 rounded border', filters.page === n ? 'bg-blue-600 text-white border-blue-600' : 'bg-white hover:bg-gray-100']">{{ n }}</button>
  </div>

  <!-- Chi tiết người dùng -->
  <div v-if="detail" class="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" @click.self="detail = null">
    <div class="bg-white rounded-lg shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5">
      <div class="flex justify-between">
        <h2 class="text-lg font-bold">{{ detail.name }}</h2>
        <button @click="detail = null" class="text-xl leading-none">×</button>
      </div>
      <p class="text-sm text-gray-500">
        {{ detail.email }} · {{ detail.role === 'ADMIN' ? 'Quản trị viên' : 'Khách hàng' }} ·
        {{ detail.isActive ? 'Đang hoạt động' : 'Đã khóa' }}
      </p>
      <p class="text-sm text-gray-500">Tham gia: {{ date(detail.createdAt) }}</p>
      <h3 class="font-semibold mt-4 mb-2">Đơn hàng gần đây</h3>
      <p v-if="!detail.orders.length" class="text-sm text-gray-500">Chưa có đơn hàng.</p>
      <table v-else class="w-full text-sm">
        <tbody>
          <tr v-for="o in detail.orders" :key="o.id" class="border-t">
            <td class="py-1.5">#{{ o.id }}</td>
            <td>{{ date(o.createdAt) }}</td>
            <td>{{ money(o.total) }}</td>
            <td class="text-right">{{ STATUS[o.status] }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <!-- Mật khẩu tạm -->
  <div v-if="tempPassword" class="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
    <div class="bg-white rounded-lg shadow-xl w-full max-w-sm p-5">
      <h2 class="text-lg font-bold mb-2">Đã đặt lại mật khẩu</h2>
      <p class="text-sm">Tài khoản: <b>{{ tempPassword.email }}</b></p>
      <p class="text-sm mt-2">Mật khẩu tạm:</p>
      <div class="flex gap-2 mt-1">
        <code class="flex-1 bg-gray-100 rounded px-3 py-2 text-lg font-mono">{{ tempPassword.password }}</code>
        <button @click="copy(tempPassword.password)" class="border rounded px-3">Chép</button>
      </div>
      <p class="text-xs text-red-500 mt-3">Mật khẩu này chỉ hiển thị một lần. Hãy gửi cho người dùng và đóng hộp thoại này.</p>
      <button @click="tempPassword = null" class="mt-4 w-full bg-blue-600 text-white py-2 rounded">Đã ghi lại, đóng</button>
    </div>
  </div>
</template>