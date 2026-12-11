<script setup>
import { ref, nextTick } from 'vue';
import { RouterLink } from 'vue-router';
import api from '../services/api';
import { money } from '../utils';

const open = ref(false);
const input = ref('');
const loading = ref(false);
const box = ref(null);
const messages = ref([
  { role: 'bot', text: 'Xin chào! Mình là trợ lý AI của TechShop. Bạn cần tư vấn sản phẩm nào ạ?', products: [] },
]);
const suggestions = [
  'Cửa hàng có bao nhiêu sản phẩm?',
  'So sánh iPhone 15 và Galaxy S24',
  'Laptop cho sinh viên IT tầm 20 triệu',
];

const scroll = () => nextTick(() => { if (box.value) box.value.scrollTop = box.value.scrollHeight; });

async function send(text) {
  const msg = (text ?? input.value).trim();
  if (!msg || loading.value) return;
  const history = messages.value.map((m) => ({ role: m.role, text: m.text }));
  messages.value.push({ role: 'user', text: msg, products: [] });
  input.value = '';
  loading.value = true;
  scroll();
  try {
    const { data } = await api.post('/chat', { message: msg, history });
    messages.value.push({ role: 'bot', text: data.reply, products: data.products || [] });
  } catch (e) {
    messages.value.push({
      role: 'bot',
      text: e.response?.data?.message || 'Không kết nối được chatbot.',
      products: [],
    });
  } finally {
    loading.value = false;
    scroll();
  }
}
</script>

<template>
  <button v-if="!open" @click="open = true"
    class="fixed bottom-6 right-6 z-50 bg-blue-600 text-white rounded-full px-5 py-3 shadow-lg hover:bg-blue-700">
    Chat tư vấn AI
  </button>

  <div v-else
    class="fixed bottom-6 right-6 z-50 w-96 max-w-[calc(100vw-2rem)] h-[32rem] bg-white rounded-xl shadow-2xl flex flex-col overflow-hidden">
    <div class="bg-blue-600 text-white px-4 py-3 flex justify-between items-center">
      <span class="font-semibold">Trợ lý AI TechShop</span>
      <button @click="open = false" class="text-xl leading-none">×</button>
    </div>

    <div ref="box" class="flex-1 overflow-y-auto p-3 space-y-3 bg-gray-50">
      <div v-for="(m, idx) in messages" :key="idx" :class="m.role === 'user' ? 'text-right' : 'text-left'">
        <div :class="['inline-block max-w-[85%] px-3 py-2 rounded-lg whitespace-pre-wrap text-left text-sm',
                      m.role === 'user' ? 'bg-blue-600 text-white' : 'bg-white border']">{{ m.text }}</div>
        <div v-if="m.products?.length" class="mt-2 space-y-2">
          <RouterLink v-for="p in m.products" :key="p.id" :to="`/product/${p.slug}`"
            class="flex items-center gap-2 bg-white border rounded-lg p-2 text-left hover:bg-gray-50">
            <img :src="p.imageUrl" class="w-12 h-12 rounded object-cover" />
            <div class="text-sm">
              <p class="font-medium line-clamp-1">{{ p.name }}</p>
              <p class="text-red-600">{{ money(p.salePrice ?? p.price) }}</p>
            </div>
          </RouterLink>
        </div>
      </div>
      <p v-if="loading" class="text-sm text-gray-500">Đang soạn câu trả lời...</p>
      <div v-if="messages.length === 1" class="flex flex-wrap gap-2">
        <button v-for="s in suggestions" :key="s" @click="send(s)"
          class="text-xs border rounded-full px-3 py-1 bg-white hover:bg-gray-100">{{ s }}</button>
      </div>
    </div>

    <div class="p-3 border-t flex gap-2">
      <input v-model="input" @keyup.enter="send()" placeholder="Nhập câu hỏi..."
        class="flex-1 border rounded px-3 py-2 text-sm" />
      <button @click="send()" :disabled="loading"
        class="bg-blue-600 text-white px-4 rounded disabled:opacity-50">Gửi</button>
    </div>
  </div>
</template>