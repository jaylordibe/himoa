<script setup>
defineProps({ member: { type: Object, required: true }, size: { type: Number, default: 40 } });
</script>

<template>
  <img
    v-if="member.avatar_file_id"
    class="avatar"
    :src="`/api/files/${member.avatar_file_id}`"
    :width="size"
    :height="size"
    alt=""
  />
  <span v-else class="avatar avatar--initials" :style="{ width: `${size}px`, height: `${size}px` }" aria-hidden="true">
    {{ member.display_name.slice(0, 1) }}
  </span>
</template>

<style scoped>
.avatar { border-radius: var(--radius-avatar); object-fit: cover; }
.avatar--initials { display: inline-flex; align-items: center; justify-content: center; background: var(--color-surface-muted); color: var(--color-text-muted); }
</style>
