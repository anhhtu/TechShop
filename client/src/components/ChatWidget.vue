<script setup>
import { ref, nextTick, onMounted } from 'vue';
import { RouterLink } from 'vue-router';
import api from '../services/api';
import { money } from '../utils';
import { MessageCircle, Bot, X, Send, Sparkles, RefreshCw, ArrowRight } from '../icons';

const GREETING = 'Xin chào! Mình là trợ lý AI của TechShop. Mình có thể tư vấn sản phẩm, so sánh cấu hình, giải thích thuật ngữ và tra cứu đơn hàng giúp bạn. Bạn cần mình hỗ trợ gì ạ?';
const nowTime = () => new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
const fresh = () => [{ role: 'bot', text: GREETING, products: [], time: nowTime() }];

const open = ref(false);
const teaser = ref(false);
const input = ref('');
const loading = ref(false);
const box = ref(null);
const inputEl = ref(null);
const messages = ref(fresh());

const suggestions = [
  'Cửa hàng có bao nhiêu sản phẩm?',
  'So sánh iPhone 15 và Galaxy S24',
  'IP67 nghĩa là gì?',
  'Laptop cho sinh viên IT tầm 20 triệu',
];

onMounted(() => { setTimeout(() => { if (!open.value) teaser.value = true; }, 3500); });

const scroll = () => nextTick(() => box.value?.scrollTo({ top: box.value.scrollHeight, behavior: 'smooth' }));
function toggle() {
  open.value = !open.value;
  teaser.value = false;
  if (open.value) nextTick(() => { scroll(); inputEl.value?.focus(); });
}
function reset() { messages.value = fresh(); input.value = ''; }

async function send(text) {
  const msg = (text ?? input.value).trim();
  if (!msg || loading.value) return;
  const history = messages.value.map((m) => ({ role: m.role, text: m.text }));
  messages.value.push({ role: 'user', text: msg, products: [], time: nowTime() });
  input.value = '';
  loading.value = true;
  scroll();
  try {
    const { data } = await api.post('/chat', { message: msg, history });
    messages.value.push({ role: 'bot', text: data.reply, products: data.products || [], time: nowTime() });
  } catch (e) {
    messages.value.push({ role: 'bot', text: e.response?.data?.message || 'Không kết nối được chatbot, bạn thử lại sau nhé.', products: [], time: nowTime() });
  } finally {
    loading.value = false;
    scroll();
  }
}
</script>

<template>
  <!-- Nút mở chat -->
  <div class="fixed bottom-5 right-4 z-50 sm:right-6">
    <Transition name="fade">
      <div v-if="teaser && !open"
        class="absolute bottom-3 right-[4.5rem] flex w-52 items-start gap-2 rounded-2xl rounded-br-sm bg-white p-3 text-sm text-slate-700 shadow-xl ring-1 ring-slate-900/10">
        <span>Cần tư vấn chọn sản phẩm? Hỏi trợ lý AI nhé!</span>
        <button class="shrink-0 text-slate-400 hover:text-slate-600" @click="teaser = false" aria-label="Đóng"><X class="h-4 w-4" /></button>
      </div>
    </Transition>
    <button @click="toggle" aria-label="Mở trò chuyện"
      class="relative flex h-14 w-14 items-center justify-center rounded-full bg-linear-to-br from-brand-500 to-violet-600 text-white shadow-xl shadow-brand-600/40 transition hover:scale-105 active:scale-95">
      <span v-if="!open" class="absolute inset-0 animate-ring rounded-full bg-brand-500/40"></span>
      <MessageCircle class="absolute h-6 w-6 transition duration-300" :class="open ? 'rotate-90 scale-0 opacity-0' : ''" />
      <X class="absolute h-6 w-6 transition duration-300" :class="open ? '' : '-rotate-90 scale-0 opacity-0'" />
    </button>
  </div>

  <!-- Khung hội thoại -->
  <Transition name="panel">
    <div v-if="open"
      class="fixed bottom-24 right-4 z-50 flex h-[min(38rem,calc(100vh-7rem))] w-[min(24rem,calc(100vw-2rem))] origin-bottom-right flex-col overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-900/10 sm:right-6">
      <header class="flex items-center gap-3 bg-linear-to-br from-brand-600 to-violet-600 px-4 py-3.5 text-white">
        <span class="relative flex h-10 w-10 items-center justify-center rounded-full bg-white/20">
          <Bot class="h-6 w-6" />
          <span class="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-brand-600"></span>
        </span>
        <div class="min-w-0 flex-1 leading-tight">
          <p class="font-bold">Trợ lý TechShop AI</p>
          <p class="text-xs text-brand-100">Luôn sẵn sàng tư vấn cho bạn</p>
        </div>
        <button class="btn btn-icon-sm text-white/80 hover:bg-white/15 hover:text-white" @click="reset" title="Cuộc trò chuyện mới" aria-label="Cuộc trò chuyện mới"><RefreshCw class="h-4 w-4" /></button>
        <button class="btn btn-icon-sm text-white/80 hover:bg-white/15 hover:text-white" @click="toggle" aria-label="Đóng"><X class="h-5 w-5" /></button>
      </header>

      <div ref="box" class="scroll-thin flex-1 space-y-4 overflow-y-auto bg-slate-50 px-3.5 py-4">
        <div v-for="(m, idx) in messages" :key="idx" class="flex animate-pop-in gap-2" :class="m.role === 'user' ? 'justify-end' : 'justify-start'">
          <span v-if="m.role === 'bot'" class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-600"><Bot class="h-4 w-4" /></span>
          <div class="flex max-w-[82%] flex-col" :class="m.role === 'user' ? 'items-end' : 'items-start'">
            <div class="whitespace-pre-wrap break-words px-3.5 py-2.5 text-sm leading-relaxed"
              :class="m.role === 'user'
                ? 'rounded-2xl rounded-br-md bg-linear-to-br from-brand-600 to-violet-600 text-white shadow-md shadow-brand-600/20'
                : 'rounded-2xl rounded-bl-md bg-white text-slate-800 shadow-sm ring-1 ring-slate-200'">{{ m.text }}</div>

            <div v-if="m.products?.length" class="mt-2 w-full space-y-2">
              <RouterLink v-for="p in m.products" :key="p.id" :to="`/product/${p.slug}`"
                class="group flex items-center gap-3 rounded-2xl bg-white p-2 shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-brand-300">
                <img :src="p.imageUrl" class="h-14 w-14 shrink-0 rounded-xl object-cover bg-slate-100" />
                <div class="min-w-0 flex-1">
                  <p class="line-clamp-2 text-xs font-semibold text-slate-800">{{ p.name }}</p>
                  <p class="mt-0.5 text-sm font-bold text-rose-600">{{ money(p.salePrice ?? p.price) }}
                    <span v-if="p.salePrice" class="ml-1 text-xs font-normal text-slate-400 line-through">{{ money(p.price) }}</span></p>
                </div>
                <ArrowRight class="mr-1 h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-500" />
              </RouterLink>
            </div>
            <span class="mt-1 px-1 text-[11px] text-slate-400">{{ m.time }}</span>
          </div>
        </div>

        <div v-if="loading" class="flex animate-pop-in gap-2">
          <span class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-600"><Bot class="h-4 w-4" /></span>
          <div class="flex items-center gap-1.5 rounded-2xl rounded-bl-md bg-white px-4 py-3.5 shadow-sm ring-1 ring-slate-200">
            <span class="h-2 w-2 animate-dot rounded-full bg-brand-400"></span>
            <span class="h-2 w-2 animate-dot rounded-full bg-brand-400 [animation-delay:0.15s]"></span>
            <span class="h-2 w-2 animate-dot rounded-full bg-brand-400 [animation-delay:0.3s]"></span>
          </div>
        </div>

        <div v-if="messages.length === 1" class="flex flex-wrap gap-2 pl-9">
          <button v-for="s in suggestions" :key="s" @click="send(s)"
            class="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-brand-700 shadow-sm ring-1 ring-brand-200 transition hover:bg-brand-50 active:scale-95">
            <Sparkles class="h-3.5 w-3.5" /> {{ s }}
          </button>
        </div>
      </div>

      <form @submit.prevent="send()" class="flex items-center gap-2 border-t bg-white p-3">
        <input ref="inputEl" v-model="input" placeholder="Nhập câu hỏi của bạn..." class="input rounded-full bg-slate-50 px-4" />
        <button :disabled="loading || !input.trim()" aria-label="Gửi"
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-brand-500 to-violet-600 text-white shadow-md shadow-brand-600/30 transition hover:scale-105 active:scale-95 disabled:opacity-40 disabled:hover:scale-100">
          <Send class="h-4 w-4" />
        </button>
      </form>
    </div>
  </Transition>
</template>