<script setup>
import { ref, reactive, computed, watch, onMounted, onActivated, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import api from '../services/api';
import ProductCard from '../components/ProductCard.vue';
import FilterPanel from '../components/FilterPanel.vue';
import {
  iconFor, Search, X, SlidersHorizontal, ChevronDown, ChevronLeft, ChevronRight,
  Truck, ShieldCheck, RotateCcw, Headset, LayoutGrid, Zap,
} from '../icons';

defineOptions({ name: 'HomeView' });

const route = useRoute();
const categories = ref([]);
const brandsList = ref([]);
const products = ref([]);
const total = ref(0);
const totalPages = ref(1);
const loading = ref(false);
const showFilters = ref(false);
const keyword = ref('');
const gridTop = ref(null);

const filters = reactive({ q: '', category: '', brands: [], minM: '', maxM: '', onSale: false, sort: 'newest', page: 1 });

// Từ breadcrumb ở trang chi tiết: /?category=laptop
watch(() => route.query.category, (c) => {
  if (route.path === '/') filters.category = typeof c === 'string' ? c : '';
}, { immediate: true });

const params = computed(() => ({
  q: filters.q || undefined,
  category: filters.category || undefined,
  brand: filters.brands.length ? filters.brands.join(',') : undefined,
  minPrice: filters.minM !== '' ? Math.round(Number(filters.minM) * 1e6) : undefined,
  maxPrice: filters.maxM !== '' ? Math.round(Number(filters.maxM) * 1e6) : undefined,
  onSale: filters.onSale ? 1 : undefined,
  sort: filters.sort,
  page: filters.page,
  limit: 12,
}));

// Đổi bất kỳ bộ lọc nào (trừ số trang) thì quay về trang 1. Phải khai báo TRƯỚC watcher tải dữ liệu.
watch(() => JSON.stringify({ ...filters, page: 0 }), () => { filters.page = 1; });

let seq = 0;
async function load() {
  const mine = ++seq;
  loading.value = true;
  try {
    const { data } = await api.get('/products', { params: params.value });
    if (mine !== seq) return; // bỏ kết quả cũ nếu đã có yêu cầu mới hơn
    products.value = data.items;
    total.value = data.total;
    totalPages.value = Math.max(1, data.totalPages);
    if (filters.page > totalPages.value) filters.page = totalPages.value;
  } catch {
    if (mine === seq) { products.value = []; total.value = 0; }
  } finally {
    if (mine === seq) loading.value = false;
  }
}
watch(params, load);

async function loadBrands() {
  const { data } = await api.get('/products/filters', { params: { category: filters.category || undefined } });
  brandsList.value = data.brands;
}
// Đổi danh mục thì bỏ các thương hiệu đã chọn (thương hiệu của danh mục cũ không còn phù hợp)
watch(() => filters.category, () => { filters.brands = []; loadBrands(); });

onMounted(async () => {
  categories.value = (await api.get('/categories')).data;
  loadBrands();
  load();
});
// Quay lại trang chủ từ trang chi tiết: giữ nguyên bộ lọc nhưng làm mới dữ liệu (tồn kho có thể đã đổi)
let first = true;
onActivated(() => {
  if (first) { first = false; return; }
  load();
  loadBrands();
});

const submitSearch = () => { filters.q = keyword.value.trim(); };
const clearSearch = () => { keyword.value = ''; filters.q = ''; };
const selectCategory = (slug) => { filters.category = slug; };
function resetFilters() {
  keyword.value = '';
  Object.assign(filters, { q: '', category: '', brands: [], minM: '', maxM: '', onSale: false, sort: 'newest', page: 1 });
}
function goPage(n) {
  filters.page = n;
  nextTick(() => gridTop.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

const priceLabel = computed(() => {
  const a = filters.minM, b = filters.maxM;
  if (a === '' && b === '') return '';
  if (a === '') return `Dưới ${b} triệu`;
  if (b === '') return `Trên ${a} triệu`;
  return `${a} - ${b} triệu`;
});
const chips = computed(() => [
  ...(filters.q ? [{ key: 'q', label: `Từ khóa: ${filters.q}`, remove: clearSearch }] : []),
  ...filters.brands.map((b) => ({ key: `b-${b}`, label: b, remove: () => { filters.brands = filters.brands.filter((x) => x !== b); } })),
  ...(priceLabel.value ? [{ key: 'price', label: `Giá: ${priceLabel.value}`, remove: () => { filters.minM = ''; filters.maxM = ''; } }] : []),
  ...(filters.onSale ? [{ key: 'sale', label: 'Đang khuyến mãi', remove: () => { filters.onSale = false; } }] : []),
]);
const activeCount = computed(() => chips.value.length);

const pageList = computed(() => {
  const n = totalPages.value;
  const c = filters.page;
  const nums = [...new Set([1, n, c - 1, c, c + 1])].filter((x) => x >= 1 && x <= n).sort((a, b) => a - b);
  const out = [];
  let prev = 0;
  for (const x of nums) {
    if (x - prev > 1) out.push({ gap: true, key: `g${x}` });
    out.push({ n: x, key: `p${x}` });
    prev = x;
  }
  return out;
});

const PILL = 'inline-flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold ring-1 ring-inset transition active:scale-95 ';
const pill = (on) => PILL + (on
  ? 'bg-brand-600 text-white shadow-md shadow-brand-600/25 ring-brand-600'
  : 'bg-white text-slate-600 ring-slate-200 hover:text-brand-700 hover:ring-brand-300');

const perks = [
  { icon: Truck, title: 'Giao nhanh 1-3 ngày', text: 'Miễn phí từ 500.000đ' },
  { icon: ShieldCheck, title: 'Chính hãng 100%', text: 'Bảo hành 12 tháng' },
  { icon: RotateCcw, title: 'Đổi trả 7 ngày', text: 'Nếu lỗi nhà sản xuất' },
  { icon: Headset, title: 'Trợ lý AI tư vấn', text: 'Hỏi đáp mọi lúc' },
];
</script>

<template>
  <div>
    <!-- Banner và tìm kiếm -->
    <section class="relative overflow-hidden rounded-3xl bg-linear-to-br from-brand-700 via-brand-600 to-violet-600 px-6 py-10 text-white shadow-xl shadow-brand-600/20 sm:px-10 sm:py-14">
      <div class="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl"></div>
      <div class="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-fuchsia-400/20 blur-3xl"></div>
      <div class="relative max-w-2xl animate-fade-up">
        <span class="badge bg-white/15 text-white ring-white/25"><Zap class="h-3.5 w-3.5" /> Hàng chính hãng · Bảo hành 12 tháng</span>
        <h1 class="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">Công nghệ đỉnh cao,<br class="hidden sm:block" /> giá tốt mỗi ngày</h1>
        <p class="mt-3 text-sm text-brand-100 sm:text-base">Laptop, điện thoại, máy tính bảng, tai nghe và phụ kiện, kèm trợ lý AI giúp bạn chọn đúng sản phẩm.</p>
        <form @submit.prevent="submitSearch" class="mt-6 flex max-w-xl items-center gap-2 rounded-2xl bg-white p-1.5 shadow-xl">
          <Search class="ml-3 h-5 w-5 shrink-0 text-slate-400" />
          <input v-model="keyword" placeholder="Tìm laptop, iPhone, tai nghe..."
            class="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none" />
          <button v-if="keyword" type="button" @click="clearSearch" class="btn btn-ghost btn-icon-sm" aria-label="Xóa"><X class="h-4 w-4" /></button>
          <button class="btn btn-primary">Tìm kiếm</button>
        </form>
      </div>
    </section>

    <div class="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div v-for="p in perks" :key="p.title" class="card flex items-center gap-3 p-3.5">
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><component :is="p.icon" class="h-5 w-5" /></span>
        <div class="min-w-0 leading-tight"><p class="truncate text-sm font-semibold text-slate-800">{{ p.title }}</p><p class="truncate text-xs text-slate-500">{{ p.text }}</p></div>
      </div>
    </div>

    <!-- Danh mục -->
    <div class="scroll-thin -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
      <button @click="selectCategory('')" :class="pill(filters.category === '')"><LayoutGrid class="h-4 w-4" /> Tất cả</button>
      <button v-for="c in categories" :key="c.id" @click="selectCategory(c.slug)" :class="pill(filters.category === c.slug)">
        <component :is="iconFor(c.slug)" class="h-4 w-4" /> {{ c.name }}
      </button>
    </div>

    <div class="mt-4 grid gap-6 lg:grid-cols-[17rem_1fr]">
      <aside class="hidden lg:block">
        <div class="card sticky top-24 p-5"><FilterPanel :filters="filters" :brands="brandsList" @reset="resetFilters" /></div>
      </aside>

      <section ref="gridTop" class="scroll-mt-24 min-w-0">
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <button class="btn btn-secondary lg:hidden" @click="showFilters = true">
            <SlidersHorizontal class="h-4 w-4" /> Bộ lọc
            <span v-if="activeCount" class="badge bg-brand-600 text-white ring-brand-600">{{ activeCount }}</span>
          </button>
          <p class="text-sm text-slate-500"><b class="text-slate-800">{{ total }}</b> sản phẩm</p>
          <div class="ml-auto flex items-center gap-2">
            <span class="hidden text-sm text-slate-500 sm:inline">Sắp xếp</span>
            <div class="relative">
              <select v-model="filters.sort" class="input w-auto appearance-none pr-9">
                <option value="newest">Mới nhất</option>
                <option value="price_asc">Giá tăng dần</option>
                <option value="price_desc">Giá giảm dần</option>
              </select>
              <ChevronDown class="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>
        </div>

        <div v-if="chips.length" class="mb-4 flex flex-wrap items-center gap-2">
          <button v-for="c in chips" :key="c.key" @click="c.remove()"
            class="badge cursor-pointer bg-brand-50 text-brand-700 ring-brand-200 transition hover:bg-brand-100">
            {{ c.label }} <X class="h-3 w-3" />
          </button>
          <button @click="resetFilters" class="text-xs font-semibold text-slate-500 hover:text-rose-600">Xóa tất cả</button>
        </div>

        <div v-if="loading && !products.length" class="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          <div v-for="n in 8" :key="n" class="card overflow-hidden">
            <div class="skeleton aspect-square rounded-none"></div>
            <div class="space-y-2 p-4"><div class="skeleton h-3 w-1/3"></div><div class="skeleton h-4"></div><div class="skeleton h-5 w-1/2"></div><div class="skeleton h-10"></div></div>
          </div>
        </div>

        <div v-else-if="!products.length" class="card animate-fade-up px-6 py-14 text-center">
          <span class="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-400"><Search class="h-8 w-8" /></span>
          <h3 class="mt-4 text-lg font-bold text-slate-800">Không tìm thấy sản phẩm phù hợp</h3>
          <p class="mt-1 text-sm text-slate-500">Hãy thử đổi từ khóa hoặc nới lỏng bộ lọc.</p>
          <button class="btn btn-primary mt-5" @click="resetFilters">Xóa bộ lọc</button>
        </div>

        <div v-else class="grid grid-cols-2 gap-3 transition-opacity sm:gap-4 md:grid-cols-3 xl:grid-cols-4" :class="{ 'opacity-60': loading }">
          <div v-for="(p, i) in products" :key="p.id" class="animate-fade-up" :style="{ animationDelay: `${i * 45}ms` }">
            <ProductCard :product="p" />
          </div>
        </div>

        <nav v-if="totalPages > 1" class="mt-8 flex flex-wrap items-center justify-center gap-1.5">
          <button class="btn btn-secondary btn-icon-sm" :disabled="filters.page <= 1" @click="goPage(filters.page - 1)" aria-label="Trang trước"><ChevronLeft class="h-4 w-4" /></button>
          <template v-for="p in pageList" :key="p.key">
            <span v-if="p.gap" class="px-1 text-slate-400">…</span>
            <button v-else class="btn btn-icon-sm min-w-9 text-sm" :class="p.n === filters.page ? 'btn-primary' : 'btn-secondary'" @click="goPage(p.n)">{{ p.n }}</button>
          </template>
          <button class="btn btn-secondary btn-icon-sm" :disabled="filters.page >= totalPages" @click="goPage(filters.page + 1)" aria-label="Trang sau"><ChevronRight class="h-4 w-4" /></button>
        </nav>
      </section>
    </div>

    <!-- Bộ lọc dạng ngăn kéo trên điện thoại -->
    <Transition name="fade"><div v-if="showFilters" class="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm lg:hidden" @click="showFilters = false"></div></Transition>
    <Transition name="drawer">
      <div v-if="showFilters" class="fixed inset-y-0 left-0 z-50 flex w-80 max-w-[85vw] flex-col bg-white shadow-2xl lg:hidden">
        <div class="flex items-center justify-between border-b p-4">
          <h2 class="font-bold text-slate-900">Bộ lọc sản phẩm</h2>
          <button class="btn btn-ghost btn-icon-sm" @click="showFilters = false" aria-label="Đóng"><X class="h-5 w-5" /></button>
        </div>
        <div class="scroll-thin flex-1 overflow-y-auto p-4"><FilterPanel :filters="filters" :brands="brandsList" @reset="resetFilters" /></div>
        <div class="border-t p-4"><button class="btn btn-primary w-full" @click="showFilters = false">Xem {{ total }} sản phẩm</button></div>
      </div>
    </Transition>
  </div>
</template>