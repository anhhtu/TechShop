<script setup>
import { ref, computed } from 'vue';
import { RouterLink } from 'vue-router';
import { money } from '../utils';
import { useCart } from '../stores/cart';
import { useAuth } from '../stores/auth';
import { useToast } from '../stores/toast';
import { flyToCart } from '../composables/flyToCart';
import { ShoppingCart, Check, BadgePercent } from '../icons';

const props = defineProps({ product: { type: Object, required: true } });
const cart = useCart();
const auth = useAuth();
const toast = useToast();
const img = ref(null);
const added = ref(false);

const price = computed(() => props.product.salePrice ?? props.product.price);
const discount = computed(() =>
  props.product.salePrice ? Math.round((1 - props.product.salePrice / props.product.price) * 100) : 0);
const lowStock = computed(() => props.product.stock > 0 && props.product.stock <= 5);

function add() {
  const p = props.product;
  const inCart = cart.items.find((i) => i.id === p.id)?.quantity || 0;
  if (inCart >= p.stock) {
    toast.error('Đã đạt số lượng tối đa', `Cửa hàng chỉ còn ${p.stock} sản phẩm, bạn đã có đủ trong giỏ.`);
    return;
  }
  cart.add(p);
  flyToCart(img.value);
  toast.success('Đã thêm vào giỏ hàng', p.name, { image: p.imageUrl, to: '/cart', action: 'Xem giỏ hàng' });
  added.value = true;
  setTimeout(() => (added.value = false), 1400);
}
</script>

<template>
  <article class="group card flex h-full flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-brand-600/10">
    <RouterLink :to="`/product/${product.slug}`" class="relative block aspect-square overflow-hidden bg-slate-100">
      <img ref="img" :src="product.imageUrl" :alt="product.name" loading="lazy"
        class="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
      <span v-if="discount" class="badge absolute left-3 top-3 bg-rose-500 text-white ring-rose-500 shadow">
        <BadgePercent class="h-3.5 w-3.5" /> -{{ discount }}%
      </span>
      <span v-if="lowStock" class="badge absolute right-3 top-3 bg-amber-50 text-amber-700 ring-amber-200">
        Chỉ còn {{ product.stock }}
      </span>
    </RouterLink>

    <div class="flex flex-1 flex-col p-4">
      <p class="text-xs font-semibold uppercase tracking-wide text-brand-600">{{ product.brand }}</p>
      <RouterLink :to="`/product/${product.slug}`"
        class="mt-1 line-clamp-2 min-h-[2.75rem] text-sm font-semibold leading-snug text-slate-800 transition hover:text-brand-700">
        {{ product.name }}
      </RouterLink>
      <div class="mt-3">
        <p class="text-lg font-bold text-rose-600">{{ money(price) }}</p>
        <p v-if="product.salePrice" class="text-xs text-slate-400 line-through">{{ money(product.price) }}</p>
        <p v-else class="select-none text-xs text-transparent">.</p>
      </div>
      <button v-if="!auth.isAdmin" @click="add" class="btn mt-auto w-full"
        :class="added ? 'btn-success' : 'btn-primary'">
        <component :is="added ? Check : ShoppingCart" class="h-4 w-4" />
        {{ added ? 'Đã thêm' : 'Thêm vào giỏ' }}
      </button>
    </div>
  </article>
</template>