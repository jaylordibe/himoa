<script setup>
import { onMounted } from 'vue';
import { useMembersStore } from '../stores/members.js';
import MemberAvatar from '../components/ui/MemberAvatar.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import BaseButton from '../components/ui/BaseButton.vue';

const store = useMembersStore();
onMounted(() => store.fetchMembers());
</script>

<template>
  <h1>Members</h1>
  <p v-if="store.loading" role="status">Loading members…</p>
  <div v-else-if="store.error" role="alert">
    Members could not be loaded.
    <BaseButton variant="quiet" @click="store.fetchMembers()">Try again</BaseButton>
  </div>
  <ul v-else class="members">
    <li v-for="member in store.members" :key="member.id" class="members__row">
      <MemberAvatar :member="member" />
      <span>{{ member.display_name }}</span>
      <BaseBadge v-if="member.role === 'admin'">Admin</BaseBadge>
    </li>
  </ul>
</template>

<style scoped>
.members { list-style: none; padding: 0; display: grid; gap: var(--space-3); }
.members__row { display: flex; align-items: center; gap: var(--space-3); }
</style>
