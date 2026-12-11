<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);
Chart.defaults.font.family = "'Inter Variable', ui-sans-serif, system-ui, sans-serif";
Chart.defaults.color = '#64748b';
Chart.defaults.plugins.legend.labels.usePointStyle = true;

const props = defineProps({
  type: { type: String, required: true },
  data: { type: Object, required: true },
  options: { type: Object, default: () => ({}) },
});
const canvas = ref(null);
let chart = null;

function render() {
  if (chart) chart.destroy();
  if (!canvas.value) return;
  chart = new Chart(canvas.value, {
    type: props.type,
    data: props.data,
    options: { responsive: true, maintainAspectRatio: false, ...props.options },
  });
}

onMounted(render);
watch(() => [props.type, props.data, props.options], render, { deep: true });
onBeforeUnmount(() => chart?.destroy());
</script>

<template>
  <div class="relative h-72"><canvas ref="canvas"></canvas></div>
</template>