<script setup>
// A small label beside a name — today a member's role. `label` is what
// assistive technology announces when the visible text is abbreviated.
defineProps({ label: { type: String, default: undefined } });
</script>

<template>
  <span class="badge" :aria-label="label"><slot /></span>
</template>

<style scoped>
.badge { display: inline-block; min-width: 1.5em; padding: 0 var(--space-2); border-radius: var(--radius-full); background: var(--color-brand); color: var(--color-on-brand); font-size: var(--font-size-sm); text-align: center; }
</style>
