import { defineStore } from 'pinia';
import { ref, computed, watch } from 'vue';

export const useCart = defineStore('cart', () => {
  const items = ref(JSON.parse(localStorage.getItem('cart') || '[]'));
  watch(items, (v) => localStorage.setItem('cart', JSON.stringify(v)), { deep: true });

  const count = computed(() => items.value.reduce((s, i) => s + i.quantity, 0));
  const total = computed(() =>
    items.value.reduce((s, i) => s + (i.salePrice ?? i.price) * i.quantity, 0));

  function add(p, quantity = 1) {
    const found = items.value.find((i) => i.id === p.id);
    if (found) found.quantity += quantity;
    else items.value.push({
      id: p.id, name: p.name, slug: p.slug, price: p.price,
      salePrice: p.salePrice, imageUrl: p.imageUrl, quantity,
    });
  }
  const remove = (id) => { items.value = items.value.filter((i) => i.id !== id); };
  const clear = () => { items.value = []; };

  return { items, count, total, add, remove, clear };
});