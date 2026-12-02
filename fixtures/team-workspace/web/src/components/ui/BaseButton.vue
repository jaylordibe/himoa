<script setup>
defineProps({ variant: { type: String, default: 'primary' }, busy: Boolean });
</script>

<template>
  <button class="button" :class="`button--${variant}`" :aria-busy="busy || undefined" :disabled="busy">
    <slot />
  </button>
</template>

<style scoped>
.button { padding: var(--space-2) var(--space-4); border-radius: var(--radius-md); border: 0; font-weight: var(--font-weight-strong); }
.button--primary { background: var(--color-brand); color: var(--color-on-brand); }
.button--quiet { background: transparent; color: var(--color-text); }
</style>
