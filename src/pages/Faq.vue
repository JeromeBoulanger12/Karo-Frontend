<script setup lang="ts">
import { nextTick, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useAuth } from '../composables/useAuth'

const { t } = useI18n()
const route = useRoute()
// The FAQ is public: a visitor goes back to the home page, a signed-in user to the dashboard
const { isAuthenticated } = useAuth()

// Keys of the questions in the locale files (faq.items.<key>.question / .answer)
const ITEMS = [
  'howItWorks',
  'envelope',
  'accountVsEnvelope',
  'surplus',
  'addIncome',
  'allocation',
  'billShare',
  'goalShare',
  'paycheckPreview',
  'withdrawal',
  'autoPay',
  'expectedIncome',
  'paid',
  'transferWithdraw',
  'accountTransfer',
  'debt',
  'sharing',
  'billing'
] as const

// A help bubble links to /faq#<key>: that question opens and scrolls into view
const target = route.hash.slice(1)
onMounted(async () => {
  if (!target) return
  await nextTick()
  document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
})
</script>

<template>
  <div class="faq">
    <header class="faq-header page-header">
      <router-link :to="isAuthenticated ? '/dashboard' : '/'" class="back-link">
        <i class="mdi mdi-arrow-left"></i>
        {{ isAuthenticated ? t('faq.back') : t('legalPage.back') }}
      </router-link>
      <h1>{{ t('faq.title') }}</h1>
      <p class="intro">{{ t('faq.intro') }}</p>
    </header>

    <div class="faq-list">
      <details v-for="id in ITEMS" :id="id" :key="id" class="faq-item" :open="id === target">
        <summary>{{ t(`faq.items.${id}.question`) }}</summary>
        <p>{{ t(`faq.items.${id}.answer`) }}</p>
      </details>
    </div>

    <p class="not-found">
      {{ t('faq.notFound') }}
      <router-link to="/contact">{{ t('faq.contact') }} <i class="mdi mdi-arrow-right"></i></router-link>
    </p>
  </div>
</template>

<style scoped>
/* Page band, cards, tables, fields and buttons come from styles/pages.css */
.faq {
  max-width: 720px;
  margin: 0 auto;
  padding: 2rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

/* Stacked in the gradient band; the intro takes the band's light text colour from pages.css */
.faq-header {
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
}

.intro {
  margin: 0;
}

.not-found {
  margin: 0;
  color: var(--text-muted);
  text-align: center;
}

.not-found a {
  color: var(--primary);
  font-weight: 600;
  text-decoration: none;
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  color: rgba(255, 255, 255, 0.85);
  font-size: 0.875rem;
  text-decoration: none;
}

.back-link:hover {
  color: #ffffff;
}

.faq-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.faq-item {
  background: white;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 1rem 1.25rem;
  scroll-margin-top: 1rem;
}

.faq-item summary {
  cursor: pointer;
  font-weight: 600;
  color: var(--text-primary);
}

.faq-item p {
  margin: 0.75rem 0 0;
  color: var(--text-muted);
  line-height: 1.6;
}
</style>
