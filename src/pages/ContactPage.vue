<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useAuth } from '../composables/useAuth'
import { LEGAL_BUSINESS_NUMBER, LEGAL_CONTACT_EMAIL } from '../legal/documents'

// Public page: a visitor, a customer reading a Stripe receipt or a signed-in user can reach Karo by email.
// No form, so nothing is collected or stored by Karo; the message goes straight to contact@ (Cloudflare Email Routing).
const { t, locale } = useI18n()
const { isAuthenticated } = useAuth()

const setLang = (lang: 'fr' | 'en') => {
  locale.value = lang
  localStorage.setItem('language', lang)
}
</script>

<template>
  <div class="contact-page">
    <!-- Guests have no app bar here, so the page carries its own (same look as the legal pages) -->
    <nav v-if="!isAuthenticated" class="nav">
      <div class="nav-inner">
        <router-link to="/" class="brand" aria-label="Karo">Karo<span>.</span></router-link>
        <div class="nav-actions">
          <div class="lang-switch" role="group" aria-label="Language">
            <button type="button" :class="{ active: locale === 'fr' }" @click="setLang('fr')">FR</button>
            <button type="button" :class="{ active: locale === 'en' }" @click="setLang('en')">EN</button>
          </div>
          <router-link to="/login" class="nav-login">{{ t('auth.login') }}</router-link>
        </div>
      </div>
    </nav>

    <header class="hero">
      <div class="hero-inner">
        <span class="eyebrow"><i class="mdi mdi-email-outline"></i>{{ t('contactPage.eyebrow') }}</span>
        <h1>{{ t('contactPage.title') }}</h1>
        <p class="hero-summary">{{ t('contactPage.summary') }}</p>
      </div>
    </header>

    <div class="body">
      <section class="card card-main">
        <p class="label">{{ t('contactPage.emailLabel') }}</p>
        <a class="email" :href="`mailto:${LEGAL_CONTACT_EMAIL}`">{{ LEGAL_CONTACT_EMAIL }}</a>
        <a class="write" :href="`mailto:${LEGAL_CONTACT_EMAIL}`">
          <i class="mdi mdi-send-outline"></i>{{ t('contactPage.write') }}
        </a>
        <p class="note">
          <i class="mdi mdi-shield-alert-outline"></i>{{ t('contactPage.safety') }}
        </p>
      </section>

      <section class="card">
        <h2>{{ t('contactPage.beforeTitle') }}</h2>
        <ul class="links">
          <li>
            <router-link to="/faq"><i class="mdi mdi-help-circle-outline"></i>{{ t('contactPage.faq') }}</router-link>
          </li>
          <li>
            <router-link to="/guide"><i class="mdi mdi-school-outline"></i>{{ t('contactPage.guide') }}</router-link>
          </li>
          <li>
            <router-link to="/faq#billing"><i class="mdi mdi-credit-card-outline"></i>{{ t('contactPage.billing') }}</router-link>
          </li>
        </ul>
      </section>

      <section class="card">
        <h2>{{ t('contactPage.privacyTitle') }}</h2>
        <p>{{ t('contactPage.privacyText') }}</p>
        <router-link to="/confidentialite" class="more">
          <i class="mdi mdi-arrow-right"></i>{{ t('homepage.footer.privacy') }}
        </router-link>
      </section>

      <section class="card">
        <h2>{{ t('contactPage.businessTitle') }}</h2>
        <p>{{ t('contactPage.businessText') }}</p>
        <p class="business-number">{{ t('contactPage.businessNumber', { neq: LEGAL_BUSINESS_NUMBER }) }}</p>
      </section>
    </div>

    <footer class="footer">
      <router-link :to="isAuthenticated ? '/dashboard' : '/'">&larr; {{ isAuthenticated ? t('faq.back') : t('legalPage.back') }}</router-link>
      <div class="footer-links">
        <router-link to="/confidentialite">{{ t('homepage.footer.privacy') }}</router-link>
        <router-link to="/conditions">{{ t('homepage.footer.terms') }}</router-link>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.contact-page {
  --ink: #0f172a;
  --text: #334155;
  --muted: #64748b;
  --line: #e2e8f0;
  --blue: #2563eb;
  --violet: #7c3aed;
  --gradient: linear-gradient(135deg, #1e3a8a 0%, #2563eb 50%, #7c3aed 100%);
  min-height: calc(100vh - var(--v-layout-top, 0px));
  color: var(--text);
  background: #f8fafc;
}

/* Navigation (guests only) */
.nav {
  position: sticky;
  top: 0;
  z-index: 10;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--line);
}

.nav-inner {
  max-width: 1120px;
  margin: 0 auto;
  padding: 0.85rem 1.25rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.brand {
  font-size: 1.5rem;
  font-weight: 800;
  color: #1e3a8a;
  text-decoration: none;
}

.brand span {
  color: var(--violet);
}

.nav-actions {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.nav-login {
  color: var(--text);
  font-weight: 600;
  text-decoration: none;
}

.nav-login:hover {
  color: var(--blue);
}

.lang-switch {
  display: flex;
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 2px;
}

.lang-switch button {
  border: 0;
  border-radius: 999px;
  padding: 0.2rem 0.6rem;
  background: transparent;
  color: var(--muted);
  font-weight: 600;
  font-size: 0.8rem;
  cursor: pointer;
}

.lang-switch button.active {
  background: #eef2ff;
  color: var(--blue);
}

.hero {
  color: #ffffff;
  background: var(--gradient);
}

.hero-inner {
  max-width: 760px;
  margin: 0 auto;
  padding: 3rem 1.25rem 3.5rem;
}

.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.3rem 0.8rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.15);
  font-size: 0.85rem;
  font-weight: 600;
}

.hero h1 {
  color: #ffffff;
  margin: 1rem 0 0.75rem;
  font-size: clamp(2rem, 4vw, 2.75rem);
  font-weight: 800;
  line-height: 1.15;
}

.hero-summary {
  color: #ffffff;
  font-size: 1.05rem;
  line-height: 1.6;
  opacity: 0.92;
}

.body {
  max-width: 760px;
  margin: -1.5rem auto 0;
  padding: 0 1.25rem 3rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.card {
  padding: 1.75rem 2rem;
  background: #ffffff;
  border: 1px solid var(--line);
  border-radius: 16px;
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.06);
  line-height: 1.6;
}

.card h2 {
  margin-bottom: 0.75rem;
  color: var(--ink);
  font-size: 1.15rem;
  font-weight: 700;
}

.label {
  color: var(--muted);
  font-size: 0.85rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.email {
  display: inline-block;
  margin: 0.35rem 0 1.25rem;
  color: var(--ink);
  font-size: clamp(1.35rem, 3vw, 1.75rem);
  font-weight: 800;
  text-decoration: none;
  word-break: break-all;
}

.email:hover {
  color: var(--blue);
}

.write {
  display: flex;
  width: fit-content;
  align-items: center;
  gap: 0.5rem;
  padding: 0.7rem 1.25rem;
  border-radius: 999px;
  background: var(--gradient);
  color: #ffffff;
  font-weight: 700;
  text-decoration: none;
}

.note {
  display: flex;
  gap: 0.5rem;
  margin-top: 1.25rem;
  padding: 0.85rem 1rem;
  border-radius: 12px;
  background: #f5f7ff;
  font-size: 0.9rem;
}

.note .mdi {
  color: var(--violet);
}

.links {
  list-style: none;
  margin: 0;
  padding: 0;
}

.links li + li {
  border-top: 1px solid #f1f5f9;
}

.links a {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.65rem 0;
  color: var(--text);
  font-weight: 600;
  text-decoration: none;
}

.links a:hover,
.more {
  color: var(--blue);
}

.links .mdi {
  font-size: 1.2rem;
  color: var(--violet);
}

.business-number {
  margin-top: 0.5rem;
  color: var(--muted);
  font-weight: 600;
}

.more {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.75rem;
  font-weight: 600;
  text-decoration: none;
}

.footer {
  max-width: 760px;
  margin: 0 auto;
  padding: 1.5rem 1.25rem 2.5rem;
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  justify-content: space-between;
  border-top: 1px solid var(--line);
  font-size: 0.9rem;
}

.footer a {
  color: var(--muted);
  text-decoration: none;
}

.footer a:hover {
  color: var(--blue);
}

.footer-links {
  display: flex;
  gap: 1.25rem;
}

@media (max-width: 600px) {
  .card {
    padding: 1.5rem 1.25rem;
  }
}
</style>
