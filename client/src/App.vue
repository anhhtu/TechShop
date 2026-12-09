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
    <nav class="max-w-6xl mx-auto px-4 min-h-14 py-2 flex flex-wrap items-center gap-x-5 gap-y-1">
      <RouterLink to="/" class="text-xl font-bold text-blue-600">TechShop</RouterLink>
      <div class="flex-1"></div>
      <!-- Menu quản trị -->
      <template v-if="auth.isAdmin">
        <RouterLink to="/admin" class="hover:text-blue-600">Thống kê</RouterLink>
        <RouterLink to="/admin/orders" class="hover:text-blue-600">QL đơn hàng</RouterLink>
        <RouterLink to="/admin/products" class="hover:text-blue-600">QL sản phẩm</RouterLink>
        <RouterLink to="/admin/categories" class="hover:text-blue-600">QL danh mục</RouterLink>
        <RouterLink to="/admin/users" class="hover:text-blue-600">QL người dùng</RouterLink>
        <RouterLink to="/" class="text-gray-500 hover:text-blue-600">Xem cửa hàng</RouterLink>
      </template>

      <!-- Menu khách -->
      <template v-else>
        <RouterLink to="/cart" class="hover:text-blue-600">Giỏ hàng ({{ cart.count }})</RouterLink>
        <RouterLink v-if="auth.user" to="/orders" class="hover:text-blue-600">Đơn hàng</RouterLink>
      </template>

      <template v-if="auth.user">
        <span class="text-sm text-gray-500">
          {{ auth.user.name }}
          <span v-if="auth.isAdmin" class="ml-1 text-xs bg-blue-100 text-blue-700 rounded px-1.5 py-0.5">Admin</span>
        </span>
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