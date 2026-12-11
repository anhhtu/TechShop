<script setup>
import { ref, computed, watch } from 'vue';
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router';
import { useAuth } from '../stores/auth';
import { Zap, LayoutDashboard, ClipboardList, Package, Tags, Users, Store, LogOut, Menu, X } from '../icons';

const auth = useAuth();
const route = useRoute();
const router = useRouter();
const open = ref(false);

const items = [
  { to: '/admin', label: 'Thống kê', icon: LayoutDashboard, exact: true },
  { to: '/admin/orders', label: 'Đơn hàng', icon: ClipboardList },
  { to: '/admin/products', label: 'Sản phẩm', icon: Package },
  { to: '/admin/categories', label: 'Danh mục', icon: Tags },
  { to: '/admin/users', label: 'Người dùng', icon: Users },
];
const isActive = (it) => (it.exact ? route.path === it.to : route.path.startsWith(it.to));
const title = computed(() => items.find(isActive)?.label || 'Quản trị');
const initials = computed(() =>
  (auth.user?.name || '?').split(' ').filter(Boolean).slice(-2).map((w) => w[0]).join('').toUpperCase());

watch(() => route.path, () => { open.value = false; });
function logout() { auth.logout(); router.push('/'); }
</script>

<template>
  <div class="min-h-screen bg-slate-50 lg:pl-64">
    <Transition name="fade">
      <div v-if="open" class="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm lg:hidden" @click="open = false"></div>
    </Transition>

    <aside class="fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-900 text-slate-300 transition-transform duration-300 lg:translate-x-0"
      :class="open ? 'translate-x-0' : '-translate-x-full'">
      <div class="flex h-16 items-center gap-2.5 px-5">
        <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-linear-to-br from-brand-500 to-violet-600 text-white"><Zap class="h-5 w-5" /></span>
        <div class="leading-tight">
          <p class="font-extrabold tracking-tight text-white">Tech<span class="text-brand-400">Shop</span></p>
          <p class="text-[11px] uppercase tracking-widest text-slate-500">Quản trị</p>
        </div>
        <button class="btn btn-icon-sm ml-auto text-slate-400 hover:bg-white/10 lg:hidden" @click="open = false" aria-label="Đóng"><X class="h-5 w-5" /></button>
      </div>

      <nav class="flex-1 space-y-1 px-3 py-4">
        <RouterLink v-for="it in items" :key="it.to" :to="it.to"
          class="relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition"
          :class="isActive(it) ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'">
          <span v-if="isActive(it)" class="absolute -left-3 top-2 bottom-2 w-1 rounded-r bg-brand-400"></span>
          <component :is="it.icon" class="h-5 w-5" /> {{ it.label }}
        </RouterLink>
      </nav>

      <div class="space-y-2 border-t border-white/10 p-3">
        <RouterLink to="/" class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-white/5 hover:text-white">
          <Store class="h-5 w-5" /> Xem cửa hàng
        </RouterLink>
        <div class="flex items-center gap-3 rounded-xl bg-white/5 p-2.5">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-brand-500 to-violet-600 text-xs font-bold text-white">{{ initials }}</span>
          <div class="min-w-0 flex-1 leading-tight">
            <p class="truncate text-sm font-semibold text-white">{{ auth.user?.name }}</p>
            <p class="truncate text-xs text-slate-500">{{ auth.user?.email }}</p>
          </div>
          <button @click="logout" class="btn btn-icon-sm text-slate-400 hover:bg-white/10 hover:text-white" title="Đăng xuất" aria-label="Đăng xuất">
            <LogOut class="h-5 w-5" />
          </button>
        </div>
      </div>
    </aside>

    <header class="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-white/85 px-4 backdrop-blur-lg lg:px-6">
      <button class="btn btn-ghost btn-icon lg:hidden" @click="open = true" aria-label="Mở menu"><Menu class="h-5 w-5" /></button>
      <h1 class="text-lg font-bold text-slate-900">{{ title }}</h1>
      <span class="badge ml-auto bg-brand-50 text-brand-700 ring-brand-200">Quản trị viên</span>
    </header>

    <main class="p-4 lg:p-6"><RouterView /></main>
  </div>
</template>