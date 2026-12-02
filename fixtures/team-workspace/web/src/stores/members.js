import { defineStore } from 'pinia';
import { api } from '../api/client.js';

export const useMembersStore = defineStore('members', {
  state: () => ({ members: [], loading: false, error: null }),
  actions: {
    async fetchMembers() {
      this.loading = true;
      this.error = null;
      try {
        this.members = (await api.get('/members')).members;
      } catch (error) {
        this.error = error.code ?? 'request_failed';
      } finally {
        this.loading = false;
      }
    },
  },
});
