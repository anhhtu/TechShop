<script setup>
import { RouterLink, RouterView, useRouter } from 'vue-router';
import { useAuth } from './stores/auth';
import { useCart } from './stores/cart';
import ChatWidget from './components/ChatWidget.vue';

const auth = useAuth();
const cart = useCart();
const router = useRouter();
const logout = () => { auth.logout(); router.push('/'); };
</script>

<template>
  <header class="bg-white shadow sticky top-0 z-40">
    <nav class="max-w-6xl mx-auto px-4 h-14 flex items-center gap-6">
      <RouterLink to="/" class="text-xl font-bold text-blue-600">TechShop</RouterLink>
      <div class="flex-1"></div>
      <RouterLink to="/cart" class="hover:text-blue-600">Giỏ hàng ({{ cart.count }})</RouterLink>
      <template v-if="auth.user">
        <RouterLink to="/orders" class="hover:text-blue-600">Đơn hàng</RouterLink>
        <RouterLink v-if="auth.isAdmin" to="/admin/products" class="hover:text-blue-600">QL sản phẩm</RouterLink>
        <RouterLink v-if="auth.isAdmin" to="/admin/orders" class="hover:text-blue-600">QL đơn hàng</RouterLink>
        <span class="text-sm text-gray-500">{{ auth.user.name }}</span>
        <button @click="logout" class="text-red-500 hover:underline">Đăng xuất</button>
      </template>
      <RouterLink v-else to="/login" class="hover:text-blue-600">Đăng nhập</RouterLink>
    </nav>
  </header>

  <main class="max-w-6xl mx-auto px-4 py-6">
    <RouterView />
  </main>

  <ChatWidget />
</template>