import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import api from '../services/api';

export const useAuth = defineStore('auth', () => {
  const user = ref(JSON.parse(localStorage.getItem('user') || 'null'));
  const isAdmin = computed(() => user.value?.role === 'ADMIN');

  function save(data) {
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    user.value = data.user;
  }
  async function login(email, password) {
    save((await api.post('/auth/login', { email, password })).data);
  }
  async function register(name, email, password) {
    save((await api.post('/auth/register', { name, email, password })).data);
  }
  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    user.value = null;
  }
  return { user, isAdmin, login, register, logout };
});