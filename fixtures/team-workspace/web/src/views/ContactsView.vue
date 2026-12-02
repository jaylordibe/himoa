<script setup>
import { onMounted } from 'vue';
import { useContactsStore } from '../stores/contacts.js';
import BaseButton from '../components/ui/BaseButton.vue';

const store = useContactsStore();
onMounted(() => store.fetchContacts());
</script>

<template>
  <h1>Contacts</h1>
  <p v-if="store.loading" role="status">Loading contacts…</p>
  <div v-else-if="store.error" role="alert">
    Contacts could not be loaded.
    <BaseButton variant="quiet" @click="store.fetchContacts()">Try again</BaseButton>
  </div>
  <p v-else-if="store.contacts.length === 0">No contacts yet.</p>
  <table v-else>
    <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Company</th></tr></thead>
    <tbody>
      <tr v-for="contact in store.contacts" :key="contact.id">
        <td>{{ contact.name }}</td><td>{{ contact.email }}</td><td>{{ contact.company }}</td>
      </tr>
    </tbody>
  </table>
</template>
