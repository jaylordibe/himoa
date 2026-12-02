<script setup>
import { RouterLink, RouterView } from 'vue-router';
</script>

<template>
  <div class="shell">
    <nav class="shell__nav" aria-label="Main">
      <RouterLink to="/members" class="shell__link">Members</RouterLink>
      <RouterLink to="/contacts" class="shell__link">Contacts</RouterLink>
    </nav>
    <main class="shell__main">
      <RouterView />
    </main>
  </div>
</template>

<style scoped>
.shell { display: grid; grid-template-columns: var(--nav-width) 1fr; min-height: 100vh; }
.shell__nav { display: flex; flex-direction: column; gap: var(--space-2); padding: var(--space-4); background: var(--color-surface-muted); }
.shell__link { color: var(--color-text); padding: var(--space-2) var(--space-3); border-radius: var(--radius-md); }
.shell__link.router-link-active { background: var(--color-surface); font-weight: var(--font-weight-strong); }
.shell__main { padding: var(--space-6); }
@media (max-width: 640px) {
  .shell { grid-template-columns: 1fr; }
  .shell__nav { flex-direction: row; }
}
</style>
