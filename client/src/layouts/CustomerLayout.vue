<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router';
import { useAuth } from '../stores/auth';
import { useCart } from '../stores/cart';
import ChatWidget from '../components/ChatWidget.vue';
import { SHOP } from '../utils';
import {
  Zap, ShoppingCart, LogOut, LogIn, ClipboardList, ChevronDown, LayoutDashboard,
  Truck, ShieldCheck, RotateCcw, Banknote, Phone, Mail, MapPin,
} from '../icons';

const auth = useAuth();
const cart = useCart();
const route = useRoute();
const router = useRouter();
const scrolled = ref(false);
const menuOpen = ref(false);
const year = new Date().getFullYear();

const onScroll = () => { scrolled.value = window.scrollY > 8; };
const onDocClick = (e) => { if (!e.target.closest?.('[data-user-menu]')) menuOpen.value = false; };
onMounted(() => {
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('click', onDocClick);
});
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll);
  document.removeEventListener('click', onDocClick);
});

const links = computed(() => [
  { to: '/', label: 'Trang chủ' },
  ...(auth.user && !auth.isAdmin ? [{ to: '/orders', label: 'Đơn hàng của tôi' }] : []),
]);
const initials = computed(() =>
  (auth.user?.name || '?').split(' ').filter(Boolean).slice(-2).map((w) => w[0]).join('').toUpperCase());

function logout() {
  menuOpen.value = false;
  auth.logout();
  router.push('/');
}
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <header class="sticky top-0 z-40 border-b transition duration-300"
      :class="scrolled ? 'border-slate-200 bg-white/85 shadow-sm backdrop-blur-lg' : 'border-transparent bg-white'">
      <div class="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
        <RouterLink to="/" class="flex items-center gap-2.5">
          <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-linear-to-br from-brand-500 to-violet-600 text-white shadow-md shadow-brand-600/30">
            <Zap class="h-5 w-5" />
          </span>
          <span class="text-lg font-extrabold tracking-tight text-slate-900">Tech<span class="text-brand-600">Shop</span></span>
        </RouterLink>

        <nav class="ml-6 hidden items-center gap-1 md:flex">
          <RouterLink v-for="l in links" :key="l.to" :to="l.to"
            class="rounded-lg px-3 py-2 text-sm font-medium transition"
            :class="route.path === l.to ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'">
            {{ l.label }}
          </RouterLink>
        </nav>

        <div class="ml-auto flex items-center gap-2">
          <RouterLink v-if="!auth.isAdmin" to="/cart" data-cart-target aria-label="Giỏ hàng" class="btn btn-ghost btn-icon relative">
            <ShoppingCart class="h-5 w-5" />
            <span v-if="cart.count" :key="cart.count"
              class="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 animate-pop-in items-center justify-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white ring-2 ring-white">
              {{ cart.count > 99 ? '99+' : cart.count }}
            </span>
          </RouterLink>

          <div v-if="auth.user" class="relative" data-user-menu>
            <button @click="menuOpen = !menuOpen"
              class="flex items-center gap-2 rounded-xl py-1.5 pl-1.5 pr-2.5 transition hover:bg-slate-100">
              <span class="flex h-8 w-8 items-center justify-center rounded-full bg-linear-to-br from-brand-500 to-violet-600 text-xs font-bold text-white">{{ initials }}</span>
              <span class="hidden max-w-[8rem] truncate text-sm font-medium text-slate-700 sm:block">{{ auth.user.name }}</span>
              <ChevronDown class="h-4 w-4 text-slate-400 transition" :class="{ 'rotate-180': menuOpen }" />
            </button>
            <Transition name="panel">
              <div v-if="menuOpen" @click="menuOpen = false"
                class="absolute right-0 mt-2 w-60 origin-top-right rounded-2xl bg-white p-1.5 shadow-xl ring-1 ring-slate-900/10">
                <div class="px-3 py-2">
                  <p class="truncate text-sm font-semibold text-slate-800">{{ auth.user.name }}</p>
                  <p class="truncate text-xs text-slate-500">{{ auth.user.email }}</p>
                </div>
                <div class="my-1 h-px bg-slate-100"></div>
                <RouterLink v-if="auth.isAdmin" to="/admin"
                  class="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50">
                  <LayoutDashboard class="h-4 w-4 text-slate-400" /> Trang quản trị
                </RouterLink>
                <RouterLink v-else to="/orders"
                  class="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50">
                  <ClipboardList class="h-4 w-4 text-slate-400" /> Đơn hàng của tôi
                </RouterLink>
                <button @click="logout"
                  class="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-rose-600 transition hover:bg-rose-50">
                  <LogOut class="h-4 w-4" /> Đăng xuất
                </button>
              </div>
            </Transition>
          </div>
          <template v-else>
            <RouterLink to="/login" class="btn btn-secondary btn-sm"><LogIn class="h-4 w-4" /> Đăng nhập</RouterLink>
            <RouterLink :to="{ path: '/login', query: { mode: 'register' } }" class="btn btn-primary btn-sm hidden sm:inline-flex">Đăng ký</RouterLink>
          </template>
        </div>
      </div>
    </header>

    <main class="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:py-8">
      <RouterView v-slot="{ Component }">
        <Transition name="page" mode="out-in">
          <KeepAlive include="HomeView">
            <component :is="Component" />
          </KeepAlive>
        </Transition>
      </RouterView>
    </main>

    <footer class="mt-8 border-t bg-white">
      <div class="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div class="lg:col-span-2">
          <div class="flex items-center gap-2.5">
            <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-linear-to-br from-brand-500 to-violet-600 text-white"><Zap class="h-5 w-5" /></span>
            <span class="text-lg font-extrabold text-slate-900">Tech<span class="text-brand-600">Shop</span></span>
          </div>
          <p class="mt-3 max-w-sm text-sm text-slate-500">Cửa hàng công nghệ chính hãng: laptop, điện thoại, máy tính bảng, tai nghe, đồng hồ thông minh và phụ kiện, kèm trợ lý AI tư vấn nhanh.</p>
        </div>
        <div>
          <h4 class="text-sm font-bold text-slate-900">Chính sách</h4>
          <ul class="mt-3 space-y-2 text-sm text-slate-500">
            <li class="flex items-center gap-2"><ShieldCheck class="h-4 w-4 text-brand-500" /> Bảo hành chính hãng 12 tháng</li>
            <li class="flex items-center gap-2"><RotateCcw class="h-4 w-4 text-brand-500" /> Đổi trả trong 7 ngày</li>
            <li class="flex items-center gap-2"><Truck class="h-4 w-4 text-brand-500" /> Miễn phí vận chuyển từ 500.000đ</li>
            <li class="flex items-center gap-2"><Banknote class="h-4 w-4 text-brand-500" /> Thanh toán COD hoặc chuyển khoản QR</li>
          </ul>
        </div>
        <div>
          <h4 class="text-sm font-bold text-slate-900">Liên hệ</h4>
          <ul class="mt-3 space-y-2 text-sm text-slate-500">
            <li class="flex items-start gap-2"><MapPin class="mt-0.5 h-4 w-4 shrink-0 text-brand-500" /> {{ SHOP.address }}</li>
            <li class="flex items-center gap-2"><Phone class="h-4 w-4 text-brand-500" /> {{ SHOP.phone }}</li>
            <li class="flex items-center gap-2"><Mail class="h-4 w-4 text-brand-500" /> {{ SHOP.email }}</li>
          </ul>
        </div>
      </div>
      <p class="border-t py-4 text-center text-xs text-slate-400">© {{ year }} {{ SHOP.name }}. Sản phẩm đồ án tốt nghiệp, dữ liệu mang tính minh họa.</p>
    </footer>

    <ChatWidget />
  </div>
</template>