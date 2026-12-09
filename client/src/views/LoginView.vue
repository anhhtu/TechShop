<script setup>
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuth } from '../stores/auth';

const auth = useAuth();
const route = useRoute();
const router = useRouter();
const isRegister = ref(false);
const form = reactive({ name: '', email: 'user@techshop.com', password: 'user123' });
const error = ref('');

async function submit() {
  error.value = '';
  try {
    if (isRegister.value) await auth.register(form.name, form.email, form.password);
    else await auth.login(form.email, form.password);
    router.push(route.query.redirect || (auth.isAdmin ? '/admin' : '/'));
  } catch (e) {
    error.value = e.response?.data?.message || 'Có lỗi xảy ra';
  }
}
</script>

<template>
  <form @submit.prevent="submit" class="max-w-sm mx-auto bg-white p-6 rounded-lg shadow space-y-3">
    <h1 class="text-xl font-bold">{{ isRegister ? 'Đăng ký' : 'Đăng nhập' }}</h1>
    <input v-if="isRegister" v-model="form.name" required placeholder="Họ tên" class="w-full border rounded px-3 py-2" />
    <input v-model="form.email" type="email" required placeholder="Email" class="w-full border rounded px-3 py-2" />
    <input v-model="form.password" type="password" required placeholder="Mật khẩu" class="w-full border rounded px-3 py-2" />
    <p v-if="error" class="text-red-500 text-sm">{{ error }}</p>
    <button class="w-full bg-blue-600 text-white py-2 rounded">{{ isRegister ? 'Tạo tài khoản' : 'Đăng nhập' }}</button>
    <p class="text-sm text-center">
      <a href="#" @click.prevent="isRegister = !isRegister" class="text-blue-600">
        {{ isRegister ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký' }}
      </a>
    </p>
  </form>
</template>