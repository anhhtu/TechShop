<script setup>
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter, RouterLink } from 'vue-router';
import api from '../services/api';
import { money } from '../utils';
import { useCart } from '../stores/cart';
import { useAuth } from '../stores/auth';
import { useToast } from '../stores/toast';
import { flyToCart } from '../composables/flyToCart';
import ProductCard from '../components/ProductCard.vue';
import {
  ChevronRight, Minus, Plus, ShoppingCart, Zap, ShieldCheck, RotateCcw, Truck, CircleCheck, CircleAlert, ArrowLeft,
} from '../icons';

const route = useRoute();
const router = useRouter();
const cart = useCart();
const auth = useAuth();
const toast = useToast();

const product = ref(null);
const related = ref([]);
const qty = ref(1);
const error = ref('');
const imgEl = ref(null);

const price = computed(() => product.value.salePrice ?? product.value.price);
const discount = computed(() => product.value?.salePrice ? Math.round((1 - product.value.salePrice / product.value.price) * 100) : 0);
const inCart = computed(() => cart.items.find((i) => i.id === product.value?.id)?.quantity || 0);

async function load(slug) {
  product.value = null;
  related.value = [];
  error.value = '';
  qty.value = 1;
  try {
    const { data } = await api.get(`/products/${slug}`);
    if (route.params.slug !== slug) return; // khách đã chuyển sang sản phẩm khác
    product.value = data;
    const rel = await api.get('/products', { params: { category: data.category.slug, limit: 5 } });
    related.value = rel.data.items.filter((p) => p.id !== data.id).slice(0, 4);
  } catch (e) {
    if (route.params.slug === slug && !product.value) error.value = e.response?.data?.message || 'Không tìm thấy sản phẩm';
  }
}
watch(() => route.params.slug, (slug) => { if (slug) load(slug); }, { immediate: true });

const step = (d) => { qty.value = Math.min(Math.max(1, qty.value + d), product.value.stock); };

function add(goToCart = false) {
  const p = product.value;
  if (inCart.value + qty.value > p.stock) {
    toast.error('Không đủ hàng', inCart.value
      ? `Bạn đã có ${inCart.value} sản phẩm trong giỏ, cửa hàng chỉ còn ${p.stock}.`
      : `Cửa hàng chỉ còn ${p.stock} sản phẩm.`);
    return;
  }
  cart.add(p, qty.value);
  if (goToCart) { router.push('/cart'); return; }
  flyToCart(imgEl.value);
  toast.success('Đã thêm vào giỏ hàng', p.name, { image: p.imageUrl, to: '/cart', action: 'Xem giỏ hàng' });
}

const benefits = [
  { icon: ShieldCheck, text: 'Bảo hành chính hãng 12 tháng' },
  { icon: RotateCcw, text: 'Đổi trả trong 7 ngày nếu lỗi nhà sản xuất' },
  { icon: Truck, text: 'Giao hàng 1-3 ngày, miễn phí từ 500.000đ' },
];
</script>

<template>
  <div>
    <div v-if="error" class="card mx-auto max-w-md px-6 py-12 text-center">
      <span class="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-500"><CircleAlert class="h-8 w-8" /></span>
      <p class="mt-4 font-semibold text-slate-800">{{ error }}</p>
      <RouterLink to="/" class="btn btn-primary mt-5"><ArrowLeft class="h-4 w-4" /> Về trang chủ</RouterLink>
    </div>

    <div v-else-if="!product" class="grid gap-8 lg:grid-cols-2">
      <div class="skeleton aspect-square"></div>
      <div class="space-y-4"><div class="skeleton h-4 w-1/4"></div><div class="skeleton h-8"></div><div class="skeleton h-10 w-1/2"></div><div class="skeleton h-40"></div></div>
    </div>

    <template v-else>
      <nav class="mb-5 flex flex-wrap items-center gap-1.5 text-sm text-slate-500">
        <RouterLink to="/" class="hover:text-brand-600">Trang chủ</RouterLink><ChevronRight class="h-4 w-4" />
        <RouterLink :to="{ path: '/', query: { category: product.category.slug } }" class="hover:text-brand-600">{{ product.category.name }}</RouterLink><ChevronRight class="h-4 w-4" />
        <span class="max-w-xs truncate font-medium text-slate-800">{{ product.name }}</span>
      </nav>

      <div class="card grid gap-8 p-4 sm:p-6 lg:grid-cols-2">
        <div class="relative aspect-square overflow-hidden rounded-2xl bg-slate-100">
          <img ref="imgEl" :src="product.imageUrl" :alt="product.name" class="h-full w-full object-cover transition duration-700 hover:scale-110" />
          <span v-if="discount" class="badge absolute left-4 top-4 bg-rose-500 px-3 py-1 text-sm text-white ring-rose-500 shadow">Giảm {{ discount }}%</span>
        </div>

        <div class="animate-fade-up">
          <span class="badge bg-brand-50 text-brand-700 ring-brand-200">{{ product.brand }}</span>
          <h1 class="mt-3 text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl">{{ product.name }}</h1>

          <div class="mt-4 flex flex-wrap items-baseline gap-3">
            <span class="text-3xl font-extrabold text-rose-600">{{ money(price) }}</span>
            <span v-if="product.salePrice" class="text-lg text-slate-400 line-through">{{ money(product.price) }}</span>
          </div>

          <p class="mt-3 flex items-center gap-2 text-sm font-medium" :class="product.stock <= 5 ? 'text-amber-600' : 'text-emerald-600'">
            <component :is="product.stock <= 5 ? CircleAlert : CircleCheck" class="h-4 w-4" />
            {{ product.stock <= 5 ? `Chỉ còn ${product.stock} sản phẩm` : `Còn hàng (${product.stock} sản phẩm)` }}
          </p>
          <p class="mt-4 text-sm leading-relaxed text-slate-600">{{ product.description }}</p>

          <ul class="mt-5 space-y-2.5 rounded-2xl bg-slate-50 p-4">
            <li v-for="b in benefits" :key="b.text" class="flex items-center gap-3 text-sm text-slate-700">
              <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-brand-600 shadow-sm"><component :is="b.icon" class="h-4 w-4" /></span>{{ b.text }}
            </li>
          </ul>

          <div v-if="!auth.isAdmin" class="mt-6 flex flex-wrap items-center gap-3">
            <div class="flex items-center rounded-xl ring-1 ring-inset ring-slate-300">
              <button class="btn btn-ghost btn-icon-sm m-1" :disabled="qty <= 1" @click="step(-1)" aria-label="Giảm"><Minus class="h-4 w-4" /></button>
              <span class="w-10 text-center text-sm font-semibold">{{ qty }}</span>
              <button class="btn btn-ghost btn-icon-sm m-1" :disabled="qty >= product.stock" @click="step(1)" aria-label="Tăng"><Plus class="h-4 w-4" /></button>
            </div>
            <button class="btn btn-soft btn-lg flex-1" @click="add(false)"><ShoppingCart class="h-5 w-5" /> Thêm vào giỏ</button>
            <button class="btn btn-primary btn-lg flex-1" @click="add(true)"><Zap class="h-5 w-5" /> Mua ngay</button>
          </div>
        </div>
      </div>

      <section class="card mt-6 p-4 sm:p-6">
        <h2 class="text-lg font-bold text-slate-900">Thông số kỹ thuật</h2>
        <div class="mt-4 overflow-hidden rounded-xl ring-1 ring-slate-200">
          <div v-for="(v, k) in product.specs" :key="k" class="grid grid-cols-3 gap-4 px-4 py-3 text-sm odd:bg-slate-50 sm:grid-cols-4">
            <span class="font-medium text-slate-500">{{ k }}</span>
            <span class="col-span-2 text-slate-800 sm:col-span-3">{{ v }}</span>
          </div>
        </div>
      </section>

      <section v-if="related.length" class="mt-8">
        <h2 class="mb-4 text-lg font-bold text-slate-900">Sản phẩm cùng danh mục</h2>
        <div class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <ProductCard v-for="p in related" :key="p.id" :product="p" />
        </div>
      </section>
    </template>
  </div>
</template>