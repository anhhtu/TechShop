import { createRouter, createWebHistory } from 'vue-router';
import { useAuth } from '../stores/auth';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: () => import('../views/HomeView.vue') },
    { path: '/product/:slug', component: () => import('../views/ProductView.vue') },
    { path: '/cart', component: () => import('../views/CartView.vue') },
    { path: '/login', component: () => import('../views/LoginView.vue') },
    { path: '/checkout', component: () => import('../views/CheckoutView.vue'), meta: { auth: true } },
    { path: '/payment/:id', component: () => import('../views/PaymentView.vue'), meta: { auth: true } },
    { path: '/orders', component: () => import('../views/OrdersView.vue'), meta: { auth: true } },
    { path: '/admin/orders', component: () => import('../views/AdminOrdersView.vue'), meta: { auth: true, admin: true } },
    { path: '/admin/products', component: () => import('../views/AdminProductsView.vue'), meta: { auth: true, admin: true } },
  ],
  scrollBehavior: () => ({ top: 0 }),
});

router.beforeEach((to) => {
  const auth = useAuth();
  if (to.meta.auth && !auth.user) return { path: '/login', query: { redirect: to.fullPath } };
  if (to.meta.admin && !auth.isAdmin) return '/';
});

export default router;