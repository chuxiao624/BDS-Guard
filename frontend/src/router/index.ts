import { createRouter, createWebHistory, type RouteLocationNormalized } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'dashboard',
      component: () => import('@/views/DashboardView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
});

router.beforeEach(async (to: RouteLocationNormalized) => {
  const auth = useAuthStore();
  if (!auth.checked) {
    await auth.probe();
  }
  if (to.meta.requiresAuth && !auth.ok) {
    if (auth.authRequired) {
      return { name: 'login', query: { redirect: to.fullPath } };
    }
    auth.ok = true;
  }
  if (to.name === 'login' && auth.ok && !auth.authRequired) {
    return { name: 'dashboard' };
  }
});

export default router;
