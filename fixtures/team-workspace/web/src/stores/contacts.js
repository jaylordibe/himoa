import { defineStore } from 'pinia';
import { api } from '../api/client.js';

export const useContactsStore = defineStore('contacts', {
  state: () => ({ contacts: [], loading: false, error: null }),
  actions: {
    async fetchContacts() {
      this.loading = true;
      this.error = null;
      try {
        this.contacts = (await api.get('/contacts')).contacts;
      } catch (error) {
        this.error = error.code ?? 'request_failed';
      } finally {
        this.loading = false;
      }
    },
    async addContact(contact) {
      const created = (await api.post('/contacts', contact)).contact;
      this.contacts = [...this.contacts, created];
      return created;
    },
  },
});
