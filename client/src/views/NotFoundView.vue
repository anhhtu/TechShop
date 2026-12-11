<script setup>
import { RouterLink } from 'vue-router';
import { CircleAlert, ArrowLeft } from '../icons';
</script>

<template>
  <div class="mx-auto max-w-md py-16 text-center">
    <span class="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-brand-50 text-brand-600"><CircleAlert class="h-10 w-10" /></span>
    <h1 class="mt-6 text-3xl font-extrabold text-slate-900">Không tìm thấy trang</h1>
    <p class="mt-2 text-slate-500">Đường dẫn bạn truy cập không tồn tại hoặc đã được di chuyển.</p>
    <RouterLink to="/" class="btn btn-primary btn-lg mt-6"><ArrowLeft class="h-5 w-5" /> Về trang chủ</RouterLink>
  </div>
</template>