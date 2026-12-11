<script setup>
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuth } from '../stores/auth';
import { Zap, Mail, Lock, User, Eye, EyeOff, LogIn, LoaderCircle, CircleAlert } from '../icons';

const auth = useAuth();
const route = useRoute();
const router = useRouter();
const isRegister = ref(route.query.mode === 'register');
const showPass = ref(false);
const loading = ref(false);
const error = ref('');
const form = reactive({ name: '', email: '', password: '' });

async function submit() {
  error.value = '';
  loading.value = true;
  try {
    if (isRegister.value) await auth.register(form.name, form.email, form.password);
    else await auth.login(form.email, form.password);
    router.push(route.query.redirect || (auth.isAdmin ? '/admin' : '/'));
  } catch (e) {
    error.value = e.response?.data?.message || 'Có lỗi xảy ra, vui lòng thử lại';
  } finally {
    loading.value = false;
  }
}
const fillDemo = (email, password) => { form.email = email; form.password = password; isRegister.value = false; };
</script>

<template>
  <div class="mx-auto max-w-md py-4 sm:py-10">
    <div class="card animate-fade-up p-6 sm:p-8">
      <div class="text-center">
        <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-br from-brand-500 to-violet-600 text-white shadow-lg shadow-brand-600/30"><Zap class="h-7 w-7" /></span>
        <h1 class="mt-4 text-2xl font-extrabold text-slate-900">{{ isRegister ? 'Tạo tài khoản' : 'Chào mừng trở lại' }}</h1>
        <p class="mt-1 text-sm text-slate-500">{{ isRegister ? 'Đăng ký để mua sắm và theo dõi đơn hàng' : 'Đăng nhập để tiếp tục mua sắm' }}</p>
      </div>

      <div class="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
        <button type="button" @click="isRegister = false" class="rounded-lg py-2 transition" :class="!isRegister ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500'">Đăng nhập</button>
        <button type="button" @click="isRegister = true" class="rounded-lg py-2 transition" :class="isRegister ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500'">Đăng ký</button>
      </div>

      <form @submit.prevent="submit" class="mt-5 space-y-4">
        <div v-if="isRegister" class="relative"><User class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input v-model="form.name" required placeholder="Họ và tên" class="input pl-10" /></div>
        <div class="relative"><Mail class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input v-model="form.email" type="email" required placeholder="Email" class="input pl-10" /></div>
        <div class="relative"><Lock class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input v-model="form.password" :type="showPass ? 'text' : 'password'" required placeholder="Mật khẩu" class="input pl-10 pr-11" />
          <button type="button" @click="showPass = !showPass" class="btn btn-ghost btn-icon-sm absolute right-1.5 top-1/2 -translate-y-1/2" aria-label="Hiện hoặc ẩn mật khẩu">
            <component :is="showPass ? EyeOff : Eye" class="h-4 w-4" />
          </button></div>

        <p v-if="error" class="flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-700"><CircleAlert class="mt-0.5 h-4 w-4 shrink-0" /> {{ error }}</p>

        <button :disabled="loading" class="btn btn-primary btn-lg w-full">
          <LoaderCircle v-if="loading" class="h-5 w-5 animate-spin" /><LogIn v-else class="h-5 w-5" />
          {{ isRegister ? 'Tạo tài khoản' : 'Đăng nhập' }}
        </button>
      </form>

      <div class="mt-6 rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-500">
        Tài khoản demo:
        <button type="button" class="font-semibold text-brand-600 hover:underline" @click="fillDemo('user@techshop.com', 'user123')">Khách hàng</button> ·
        <button type="button" class="font-semibold text-brand-600 hover:underline" @click="fillDemo('admin@techshop.com', 'admin123')">Quản trị viên</button>
      </div>
    </div>
  </div>
</template>