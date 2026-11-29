<script setup lang="ts">
import { computed, useSlots } from 'vue'
import { RouterLink } from 'vue-router'

// The one button of the app: the same shape, sizes and states everywhere, in the landing's language
// (gradient primary, soft outline secondary). A `to` renders a router link that looks the same.
const props = withDefaults(defineProps<{
  // white and glass are for the gradient cards (hero, calendar, accounts, jobs)
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'white' | 'glass'
  size?: 'sm' | 'md' | 'lg'
  icon?: string
  to?: string
  type?: 'button' | 'submit'
  block?: boolean
  disabled?: boolean
}>(), {
  variant: 'primary',
  size: 'md',
  type: 'button'
})

const tag = computed(() => (props.to ? RouterLink : 'button'))

// An icon with no text renders as a round button (give it an aria-label)
const slots = useSlots()
const iconOnly = computed(() => !!props.icon && !slots.default)
</script>

<template>
  <component
    :is="tag"
    class="k-button"
    :class="[`is-${variant}`, `is-${size}`, { 'is-block': block, 'is-icon': iconOnly }]"
    :to="to"
    :type="to ? undefined : type"
    :disabled="to ? undefined : disabled"
  >
    <i v-if="icon" class="mdi" :class="icon" aria-hidden="true"></i>
    <slot />
  </component>
</template>

<style scoped>
.k-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.7rem 1.25rem;
  border: 1.5px solid transparent;
  border-radius: var(--radius-md);
  font: inherit;
  font-weight: 600;
  font-size: 0.95rem;
  line-height: 1.2;
  white-space: nowrap;
  text-decoration: none;
  cursor: pointer;
  transition: transform var(--transition-fast), box-shadow var(--transition-fast), background var(--transition-fast), color var(--transition-fast);
}

.k-button i {
  font-size: 1.15em;
  line-height: 1;
}

.k-button:hover {
  transform: translateY(-1px);
  text-decoration: none;
}

.k-button:active {
  transform: translateY(0);
}

.k-button:focus-visible {
  outline: 3px solid rgba(37, 99, 235, 0.4);
  outline-offset: 2px;
}

.k-button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  transform: none;
}

.is-primary {
  color: #ffffff;
  background: var(--gradient);
  box-shadow: var(--shadow-primary);
}

.is-primary:hover {
  box-shadow: var(--shadow-primary-hover);
}

.is-secondary {
  color: var(--primary);
  background: #ffffff;
  border-color: var(--primary-border);
}

.is-secondary:hover {
  background: var(--primary-soft);
}

.is-ghost {
  color: var(--text-secondary);
  background: transparent;
}

.is-ghost:hover {
  background: var(--primary-soft);
  color: var(--primary);
}

.is-danger {
  color: #ffffff;
  background: var(--danger);
}

.is-danger:hover {
  background: #dc2626;
}

.is-white {
  color: #1e3a8a;
  background: #ffffff;
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.2);
}

.is-white:hover {
  background: var(--primary-soft);
}

.is-glass {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.14);
  border-color: rgba(255, 255, 255, 0.3);
}

.is-glass:hover {
  background: rgba(255, 255, 255, 0.26);
}

.is-sm {
  padding: 0.5rem 0.9rem;
  border-radius: 10px;
  font-size: 0.875rem;
}

.is-lg {
  padding: 0.95rem 1.6rem;
  border-radius: var(--radius-lg);
  font-size: 1rem;
}

.is-block {
  display: flex;
  width: 100%;
}

.is-icon {
  padding: 0;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 999px;
  flex-shrink: 0;
}

.is-icon.is-sm {
  width: 2.25rem;
  height: 2.25rem;
}

.is-icon i {
  font-size: 1.25rem;
}
</style>
