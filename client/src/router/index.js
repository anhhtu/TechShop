import { createRouter, createWebHistory } from 'vue-router';
import { useAuth } from '../stores/auth';
import CustomerLayout from '../layouts/CustomerLayout.vue';
import AdminLayout from '../layouts/AdminLayout.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      component: CustomerLayout,
      children: [
        { path: '', component: () => import('../views/HomeView.vue') },
        { path: 'product/:slug', component: () => import('../views/ProductView.vue') },
        { path: 'cart', component: () => import('../views/CartView.vue') },
        { path: 'login', component: () => import('../views/LoginView.vue') },
        { path: 'checkout', component: () => import('../views/CheckoutView.vue'), meta: { auth: true } },
        { path: 'orders', component: () => import('../views/OrdersView.vue'), meta: { auth: true } },
        { path: 'payment/:id', component: () => import('../views/PaymentView.vue'), meta: { auth: true } },
      ],
    },
    {
      path: '/admin',
      component: AdminLayout,
      meta: { auth: true, admin: true },
      children: [
        { path: '', component: () => import('../views/AdminDashboardView.vue') },
        { path: 'orders', component: () => import('../views/AdminOrdersView.vue') },
        { path: 'products', component: () => import('../views/AdminProductsView.vue') },
        { path: 'categories', component: () => import('../views/AdminCategoriesView.vue') },
        { path: 'users', component: () => import('../views/AdminUsersView.vue') },
      ],
    },
    {
      path: '/admin/orders/:id/invoice',
      component: () => import('../views/AdminInvoiceView.vue'),
      meta: { auth: true, admin: true },
    },
    {
      path: '/:pathMatch(.*)*',
      component: CustomerLayout,
      children: [{ path: '', component: () => import('../views/NotFoundView.vue') }],
    },
  ],
  scrollBehavior: (to, from, saved) => saved || { top: 0 },
});

router.beforeEach((to) => {
  const auth = useAuth();
  if (to.meta.auth && !auth.user) return { path: '/login', query: { redirect: to.fullPath } };
  if (to.meta.admin && !auth.isAdmin) return '/';
  // Admin không mua hàng: các trang giỏ hàng, thanh toán, đơn hàng của khách đưa về trang quản trị
  if (auth.isAdmin && ['/cart', '/checkout', '/orders', '/payment'].some((p) => to.path.startsWith(p))) return '/admin';
});

export default router;