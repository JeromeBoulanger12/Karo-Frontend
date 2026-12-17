<template>
  <div class="landing">
    <!-- Navigation: the landing has no app bar, so it carries its own links and language switch -->
    <nav class="nav">
      <div class="nav-inner">
        <router-link to="/" class="brand" aria-label="Karo">Karo<span>.</span></router-link>
        <div class="nav-links">
          <a href="#how" class="nav-link">{{ t('homepage.nav.how') }}</a>
          <a href="#features" class="nav-link">{{ t('homepage.nav.features') }}</a>
          <a href="#pricing" class="nav-link">{{ t('homepage.nav.pricing') }}</a>
          <router-link to="/guide" class="nav-link">{{ t('guide.nav') }}</router-link>
          <a href="#faq" class="nav-link">{{ t('homepage.nav.faq') }}</a>
        </div>
        <div class="nav-actions">
          <div class="lang-switch" role="group" aria-label="Language">
            <button type="button" :class="{ active: locale === 'fr' }" @click="setLang('fr')">FR</button>
            <button type="button" :class="{ active: locale === 'en' }" @click="setLang('en')">EN</button>
          </div>
          <router-link to="/login" class="nav-login">{{ t('auth.login') }}</router-link>
          <router-link to="/signup" class="btn btn-small">{{ t('homepage.nav.start') }}</router-link>
        </div>
      </div>
    </nav>

    <!-- Hero: no expense tracking, just adjust the balance -->
    <header class="hero">
      <div class="hero-glow hero-glow--one"></div>
      <div class="hero-glow hero-glow--two"></div>

      <div class="hero-inner">
        <div class="hero-copy">
          <span class="eyebrow"><i class="mdi mdi-receipt-text-remove-outline"></i>{{ t('homepage.hero.eyebrow') }}</span>
          <h1>{{ t('homepage.hero.title') }}</h1>
          <p class="hero-subtitle">{{ t('homepage.hero.subtitle') }}</p>
          <div class="hero-buttons">
            <router-link to="/signup" class="btn btn-white">
              {{ t('homepage.hero.cta') }} <i class="mdi mdi-arrow-right"></i>
            </router-link>
            <a href="#demo" class="btn btn-ghost">{{ t('homepage.hero.secondary') }}</a>
          </div>
          <ul class="hero-trust">
            <li><i class="mdi mdi-check-circle"></i>{{ t('homepage.hero.trust_free') }}</li>
            <li><i class="mdi mdi-check-circle"></i>{{ t('homepage.hero.trust_card') }}</li>
            <li><i class="mdi mdi-check-circle"></i>{{ t('homepage.hero.trust_quebec') }}</li>
          </ul>
        </div>

        <!-- A glimpse of the app: one balance to adjust, envelopes filled by the paycheck -->
        <div class="hero-visual" aria-hidden="true">
          <div class="mock-account">
            <div class="mock-account-row">
              <div>
                <p class="mock-label">{{ t('homepage.mock.account') }}</p>
                <p class="mock-balance">2 480,00 $</p>
              </div>
              <span class="mock-adjust"><i class="mdi mdi-pencil-outline"></i>{{ t('homepage.mock.adjust') }}</span>
            </div>
            <div class="mock-envelopes">
              <div v-for="envelope in mockEnvelopes" :key="envelope.name" class="mock-envelope">
                <div class="mock-envelope-row">
                  <span class="mock-dot" :style="{ background: envelope.color }"></span>
                  <span class="mock-name">{{ envelope.name }}</span>
                  <span class="mock-amount">{{ envelope.amount }}</span>
                </div>
                <div class="mock-bar"><span :style="{ width: envelope.fill, background: envelope.color }"></span></div>
              </div>
            </div>
          </div>
          <div class="mock-toast">
            <i class="mdi mdi-cash-fast"></i>
            <div>
              <strong>{{ t('homepage.mock.toast_title') }}</strong>
              <span>{{ t('homepage.mock.toast_text') }}</span>
            </div>
          </div>
        </div>
      </div>
    </header>

    <!-- Animated demo (karo-videos, LandingDemo): silent, plays while in view, one file per language -->
    <section id="demo" class="section demo-section">
      <div class="section-inner">
        <p class="kicker"><i class="mdi mdi-play-circle-outline"></i>{{ t('homepage.demo.kicker') }}</p>
        <h2 class="section-title">
          {{ t('homepage.demo.title') }}
          <span class="highlight">{{ t('homepage.demo.title_hl') }}</span>
        </h2>
        <p class="section-lead">{{ t('homepage.demo.lead') }}</p>

        <div ref="demoFrame" class="demo-frame">
          <video
            ref="demoVideo"
            :key="demoLang"
            class="demo-video"
            :src="`/videos/karo-demo-${demoLang}.mp4`"
            :poster="`/videos/karo-demo-${demoLang}.jpg`"
            :aria-label="t('homepage.demo.label')"
            muted
            loop
            playsinline
            preload="metadata"
            :controls="reducedMotion"
          ></video>
        </div>

        <div class="demo-cta">
          <router-link to="/signup" class="btn btn-primary">
            {{ t('homepage.demo.cta') }} <i class="mdi mdi-arrow-right"></i>
          </router-link>
          <span class="demo-note"><i class="mdi mdi-check-circle"></i>{{ t('homepage.demo.note') }}</span>
        </div>
      </div>
    </section>

    <!-- Why Karo: a dark band that speaks to the visitor ("this app is for you") -->
    <section class="section why">
      <div class="why-glow why-glow--one"></div>
      <div class="why-glow why-glow--two"></div>
      <div class="section-inner">
        <p class="kicker kicker--light"><i class="mdi mdi-heart-outline"></i>{{ t('homepage.why.kicker') }}</p>
        <h2 class="section-title section-title--light">
          {{ t('homepage.why.title') }}
          <span class="highlight">{{ t('homepage.why.title_hl') }}</span>
        </h2>
        <p class="section-lead section-lead--light">{{ t('homepage.why.lead') }}</p>

        <h3 class="for-you-title">{{ t('homepage.why.for_you_title') }}</h3>
        <ul class="for-you">
          <li v-for="item in forYou" :key="item.key">
            <span class="for-you-emoji" aria-hidden="true">{{ item.emoji }}</span>
            <span>{{ t(`homepage.why.${item.key}`) }}</span>
          </li>
        </ul>

        <div class="compare">
          <div class="compare-card compare-card--old">
            <h3><i class="mdi mdi-emoticon-sad-outline"></i>{{ t('homepage.why.old_title') }}</h3>
            <ul>
              <li v-for="key in ['old_1', 'old_2', 'old_3']" :key="key">
                <i class="mdi mdi-close-circle"></i><span>{{ t(`homepage.why.${key}`) }}</span>
              </li>
            </ul>
          </div>
          <div class="compare-card compare-card--karo">
            <h3><i class="mdi mdi-emoticon-happy-outline"></i>{{ t('homepage.why.karo_title') }}</h3>
            <ul>
              <li v-for="key in ['karo_1', 'karo_2', 'karo_3']" :key="key">
                <i class="mdi mdi-check-circle"></i><span>{{ t(`homepage.why.${key}`) }}</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- Call to action right after « Pourquoi Karo »: the visitor has just recognised themselves -->
    <section class="cta cta--bridge">
      <div class="cta-inner">
        <h2>{{ t('homepage.cta.title') }}</h2>
        <p>{{ t('homepage.cta.text') }}</p>
        <div class="cta-buttons">
          <router-link to="/signup" class="btn btn-white">
            {{ t('homepage.hero.cta') }} <i class="mdi mdi-arrow-right"></i>
          </router-link>
          <a href="#pricing" class="btn btn-ghost">{{ t('homepage.cta.see_plans') }}</a>
        </div>
      </div>
    </section>

    <!-- How it works: three connected steps, each with a small example -->
    <section id="how" class="section section--tinted">
      <div class="section-inner">
        <p class="kicker"><i class="mdi mdi-cog-play-outline"></i>{{ t('homepage.how.kicker') }}</p>
        <h2 class="section-title">
          {{ t('homepage.how.title') }}
          <span class="highlight">{{ t('homepage.how.title_hl') }}</span>
        </h2>

        <ol class="steps">
          <li v-for="(step, index) in steps" :key="step.key" class="step">
            <span class="step-number">{{ index + 1 }}</span>
            <h3><i :class="['mdi', step.icon]"></i>{{ t(`homepage.how.${step.key}_title`) }}</h3>
            <p>{{ t(`homepage.how.${step.key}_text`) }}</p>
            <div class="step-example" aria-hidden="true">
              <span v-for="chip in step.chips" :key="chip.label" class="step-chip">
                {{ chip.emoji }} {{ t(chip.label) }}<strong v-if="chip.amount"> · {{ chip.amount }}</strong>
              </span>
            </div>
          </li>
        </ol>

        <div class="steps-banner">
          <i class="mdi mdi-lightbulb-on-outline"></i>
          <p>{{ t('homepage.how.note') }}</p>
          <a href="#demo" class="btn btn-white">{{ t('homepage.how.see_demo') }} <i class="mdi mdi-play-circle-outline"></i></a>
        </div>
      </div>
    </section>

    <!-- Features: a bento grid, the balance adjustment (Karo's core) first -->
    <section id="features" class="section">
      <div class="section-inner">
        <p class="kicker"><i class="mdi mdi-star-four-points-outline"></i>{{ t('homepage.features.kicker') }}</p>
        <h2 class="section-title">
          {{ t('homepage.features.title') }}
          <span class="highlight">{{ t('homepage.features.title_hl') }}</span>
        </h2>
        <p class="section-lead">{{ t('homepage.features.lead') }}</p>

        <div class="features">
          <article
            v-for="feature in features"
            :key="feature.key"
            :class="['feature', `feature--${feature.key}`, { 'feature--hero': feature.key === 'balance', 'feature--wide': feature.key === 'family' }]"
          >
            <span v-if="feature.badge" class="feature-badge">{{ t(feature.badge) }}</span>
            <span class="feature-icon" :style="{ background: feature.tint, color: feature.color }">
              <i :class="['mdi', feature.icon]"></i>
            </span>
            <h3>{{ t(`homepage.features.${feature.key}_title`) }}</h3>
            <p>{{ t(`homepage.features.${feature.key}_text`) }}</p>

            <!-- The core gesture, shown: a balance that changed, adjusted in one tap -->
            <div v-if="feature.key === 'balance'" class="balance-demo" aria-hidden="true">
              <div class="balance-demo-row">
                <span>{{ t('homepage.mock.account') }}</span>
                <span class="balance-demo-old">2 480,00 $</span>
              </div>
              <div class="balance-demo-new">
                <strong>2 355,00 $</strong>
                <span class="balance-demo-btn"><i class="mdi mdi-check"></i>{{ t('homepage.mock.adjust') }}</span>
              </div>
              <span class="balance-demo-note"><i class="mdi mdi-receipt-text-remove-outline"></i>{{ t('homepage.features.balance_note') }}</span>
            </div>
          </article>
        </div>
      </div>
    </section>

    <!-- Pricing: prices and limits come from the tier configuration -->
    <section id="pricing" class="section section--tinted">
      <div class="section-inner">
        <p class="kicker"><i class="mdi mdi-tag-heart-outline"></i>{{ t('homepage.pricing.kicker') }}</p>
        <h2 class="section-title">
          {{ t('homepage.pricing.title') }}
          <span class="highlight">{{ t('homepage.pricing.title_hl') }}</span>
        </h2>
        <p class="section-lead">{{ t('homepage.pricing.lead') }}</p>

        <div class="interval-switch" role="group" :aria-label="t('homepage.pricing.title')">
          <button type="button" :class="{ active: interval === 'month' }" @click="interval = 'month'">
            {{ t('homepage.pricing.monthly') }}
          </button>
          <button type="button" :class="{ active: interval === 'year' }" @click="interval = 'year'">
            {{ t('homepage.pricing.yearly') }}
            <span v-if="bestSaving > 0" class="saving">{{ t('homepage.pricing.saving_upto', { n: bestSaving }) }}</span>
          </button>
        </div>

        <div class="plans" :style="{ '--plan-count': plans.length }">
          <article v-for="plan in plans" :key="plan.tier" class="plan" :class="{ 'plan--featured': plan.isFeatured }">
            <span v-if="plan.isFeatured" class="plan-badge">{{ t('homepage.pricing.popular') }}</span>
            <h3>{{ planName(plan, locale) }}</h3>
            <p v-if="planDesc(plan)" class="plan-desc">{{ planDesc(plan) }}</p>

            <p class="plan-price">
              <template v-if="plan.monthlyPrice === 0">{{ t('homepage.pricing.free_price') }}</template>
              <template v-else>
                {{ formatPrice(interval === 'year' && plan.annualPrice > 0 ? plan.annualPrice : plan.monthlyPrice) }}
                <span>/ {{ interval === 'year' && plan.annualPrice > 0 ? t('homepage.pricing.per_year') : t('homepage.pricing.per_month') }}</span>
              </template>
            </p>
            <p class="plan-note">
              <template v-if="plan.monthlyPrice === 0">{{ t('homepage.pricing.free_note') }}</template>
              <template v-else-if="interval === 'year' && plan.annualPrice > 0">
                {{ t('homepage.pricing.year_note', { price: formatPrice(plan.annualPrice / 12) }) }}
              </template>
              <template v-else>{{ t('homepage.pricing.month_note') }}</template>
            </p>

            <ul class="plan-features">
              <li v-for="(item, idx) in planFeatures(plan)" :key="idx"><i class="mdi mdi-check"></i>{{ item }}</li>
            </ul>

            <router-link :to="planLink(plan)" :class="['btn', 'btn-block', plan.isFeatured ? 'btn-primary' : 'btn-outline']">
              {{ plan.monthlyPrice === 0 ? t('homepage.pricing.free_cta') : t('homepage.pricing.paid_cta', { plan: planName(plan, locale) }) }}
            </router-link>
          </article>
        </div>

        <p class="pricing-footnote">{{ t('homepage.pricing.footnote') }}</p>
      </div>
    </section>

    <!-- Learn to budget: the first lessons of the guide, with Karo's own examples -->
    <section id="guide" class="section">
      <div class="section-inner">
        <p class="kicker"><i class="mdi mdi-school-outline"></i>{{ t('homepage.guide.kicker') }}</p>
        <h2 class="section-title">
          {{ t('homepage.guide.title') }}
          <span class="highlight">{{ t('homepage.guide.title_hl') }}</span>
        </h2>
        <p class="section-lead">{{ t('homepage.guide.lead') }}</p>

        <div class="guide-grid">
          <router-link v-for="lesson in guidePreview" :key="lesson.slug" :to="`/guide/${lesson.slug}`" class="guide-card">
            <span class="guide-icon"><i class="mdi" :class="lesson.icon"></i></span>
            <strong>{{ lesson.text.title }}</strong>
            <span>{{ lesson.text.summary }}</span>
          </router-link>
        </div>

        <div class="guide-more">
          <router-link to="/guide" class="btn btn-ghost">
            {{ t('homepage.guide.all', { count: GUIDE_LESSONS.length }) }} <i class="mdi mdi-arrow-right"></i>
          </router-link>
        </div>
      </div>
    </section>

    <!-- FAQ: Karo's own question first, then the basics shared with the FAQ page -->
    <section id="faq" class="section">
      <div class="section-inner section-inner--narrow">
        <p class="kicker"><i class="mdi mdi-chat-question-outline"></i>{{ t('homepage.faq.kicker') }}</p>
        <h2 class="section-title">
          {{ t('homepage.faq.title') }}
          <span class="highlight">{{ t('homepage.faq.title_hl') }}</span>
        </h2>

        <div class="faq">
          <details class="faq-item" open>
            <summary>{{ t('homepage.faq.tracking_question') }}</summary>
            <p>{{ t('homepage.faq.tracking_answer') }}</p>
          </details>
          <details v-for="id in FAQ_ITEMS" :key="id" class="faq-item">
            <summary>{{ t(`faq.items.${id}.question`) }}</summary>
            <p>{{ t(`faq.items.${id}.answer`) }}</p>
          </details>
        </div>
      </div>
    </section>

    <!-- Closing line after the FAQ: one last, simple way in -->
    <section class="closing">
      <h2>{{ t('homepage.cta.closing_title') }}</h2>
      <router-link to="/signup" class="btn btn-primary">
        {{ t('homepage.hero.cta') }} <i class="mdi mdi-arrow-right"></i>
      </router-link>
      <p><i class="mdi mdi-check-circle"></i>{{ t('homepage.cta.text') }}</p>
    </section>

    <footer class="footer">
      <div class="footer-inner">
        <div class="footer-brand">
          <span class="brand">Karo<span>.</span></span>
          <p>{{ t('homepage.footer.tagline') }}</p>
        </div>
        <nav class="footer-links" :aria-label="t('homepage.footer.product')">
          <h4>{{ t('homepage.footer.product') }}</h4>
          <a href="#how">{{ t('homepage.nav.how') }}</a>
          <a href="#features">{{ t('homepage.nav.features') }}</a>
          <a href="#pricing">{{ t('homepage.nav.pricing') }}</a>
          <router-link to="/guide">{{ t('guide.nav') }}</router-link>
          <router-link to="/faq">{{ t('homepage.nav.faq') }}</router-link>
        </nav>
        <nav class="footer-links" :aria-label="t('homepage.footer.legal')">
          <h4>{{ t('homepage.footer.legal') }}</h4>
          <router-link to="/confidentialite">{{ t('homepage.footer.privacy') }}</router-link>
          <router-link to="/conditions">{{ t('homepage.footer.terms') }}</router-link>
          <router-link to="/contact">{{ t('homepage.footer.contact') }}</router-link>
        </nav>
        <nav class="footer-links" :aria-label="t('homepage.footer.account')">
          <h4>{{ t('homepage.footer.account') }}</h4>
          <router-link to="/login">{{ t('auth.login') }}</router-link>
          <router-link to="/signup">{{ t('homepage.nav.start') }}</router-link>
        </nav>
      </div>
      <div class="footer-bottom">
        <p>© {{ year }} Karo · {{ t('homepage.footer.hosted') }}</p>
        <!-- Seller identity for distance contracts (Consumer Protection Act); the address is added once there is a business one -->
        <p class="footer-operator">
          {{ t('homepage.footer.operator', { neq: LEGAL_BUSINESS_NUMBER }) }}
          · <a :href="`mailto:${LEGAL_CONTACT_EMAIL}`">{{ LEGAL_CONTACT_EMAIL }}</a>
        </p>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { billingApi, type BillingInterval } from '../api/billing'
import { FALLBACK_PLANS, knownPlans, planFeatures as planFeatureLines, planName, type PublicPlan } from '../utils/plans'
import { GUIDE_LESSONS } from '../guide/lessons'
import { LEGAL_BUSINESS_NUMBER, LEGAL_CONTACT_EMAIL } from '../legal/documents'

const { t, te, locale } = useI18n()

const setLang = (lang: 'fr' | 'en') => {
  locale.value = lang
  localStorage.setItem('language', lang)
}

// Demo video: one file per language; it plays only while on screen, and never on its own for reduced motion
const demoLang = computed(() => (locale.value === 'en' ? 'en' : 'fr'))
// The guide section shows the first lessons; the guide page has them all
const guidePreview = computed(() => GUIDE_LESSONS.slice(0, 4).map(lesson => ({ ...lesson, text: lesson.content[demoLang.value] })))
const demoFrame = ref<HTMLElement | null>(null)
const demoVideo = ref<HTMLVideoElement | null>(null)
const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
let demoInView = false
let demoObserver: IntersectionObserver | null = null

const syncDemo = () => {
  const video = demoVideo.value
  if (!video || reducedMotion) return
  // A blocked autoplay simply leaves the poster
  if (demoInView) video.play().catch(() => {})
  else video.pause()
}

onMounted(() => {
  if (!demoFrame.value || reducedMotion || !('IntersectionObserver' in window)) return
  demoObserver = new IntersectionObserver(([entry]) => {
    demoInView = entry.isIntersecting
    syncDemo()
  }, { threshold: 0.4 })
  demoObserver.observe(demoFrame.value)
})

onBeforeUnmount(() => demoObserver?.disconnect())

// Switching language swaps the video element: start the new one where the old one was playing
watch(demoLang, () => nextTick(syncDemo))

const year = new Date().getFullYear()

// Questions from the shared FAQ texts (faq.items.*) that explain the basics
const FAQ_ITEMS = ['envelope', 'accountVsEnvelope', 'expectedIncome', 'allocation', 'paid'] as const

const mockEnvelopes = computed(() => [
  { name: t('homepage.mock.rent'), amount: '1 250 $', fill: '100%', color: '#34d399' },
  { name: t('homepage.mock.groceries'), amount: '320 $', fill: '64%', color: '#fbbf24' },
  { name: t('homepage.mock.trip'), amount: '880 $', fill: '38%', color: '#f0abfc' }
])

// "Karo is for you if…": situations the visitor recognises
const forYou = [
  { key: 'for_you_1', emoji: '😩' },
  { key: 'for_you_2', emoji: '💸' },
  { key: 'for_you_3', emoji: '😬' },
  { key: 'for_you_4', emoji: '🙌' }
]

// Each step shows a small example of what the user enters
const steps: { key: string; icon: string; chips: { emoji: string; label: string; amount?: string }[] }[] = [
  { key: 'step1', icon: 'mdi-bank-outline', chips: [{ emoji: '🏦', label: 'homepage.mock.account', amount: '2 480 $' }] },
  {
    key: 'step2',
    icon: 'mdi-email-multiple-outline',
    chips: [
      { emoji: '🏠', label: 'homepage.mock.rent' },
      { emoji: '🛒', label: 'homepage.mock.groceries' },
      { emoji: '✈️', label: 'homepage.mock.trip' }
    ]
  },
  { key: 'step3', icon: 'mdi-cash-fast', chips: [{ emoji: '💵', label: 'homepage.how.step3_chip', amount: '1 300 $' }] }
]

const features = [
  { key: 'balance', icon: 'mdi-scale-balance', color: '#ffffff', tint: 'rgba(255, 255, 255, 0.18)' },
  { key: 'envelopes', icon: 'mdi-email-outline', color: '#7c3aed', tint: '#ede9fe' },
  { key: 'paycheck', icon: 'mdi-cash-fast', color: '#059669', tint: '#d1fae5' },
  { key: 'bills', icon: 'mdi-calendar-check-outline', color: '#d97706', tint: '#fef3c7' },
  { key: 'cards', icon: 'mdi-credit-card-outline', color: '#db2777', tint: '#fce7f3' },
  { key: 'family', icon: 'mdi-account-group-outline', color: '#ffffff', tint: 'rgba(255, 255, 255, 0.18)', badge: 'homepage.features.family_badge' }
]

type Plan = PublicPlan

const plans = ref<Plan[]>(FALLBACK_PLANS)
const interval = ref<BillingInterval>('month')

onMounted(async () => {
  try {
    plans.value = knownPlans((await billingApi.getPlans()) as unknown as Plan[])
  } catch {
    // The fallback prices stay
  }
})

// The biggest yearly discount, shown on the yearly switch
const bestSaving = computed(() =>
  Math.max(0, ...plans.value
    .filter(p => p.monthlyPrice > 0 && p.annualPrice > 0)
    .map(p => Math.round((1 - p.annualPrice / (p.monthlyPrice * 12)) * 100)))
)

const formatPrice = (amount: number) =>
  new Intl.NumberFormat(locale.value === 'en' ? 'en-CA' : 'fr-CA', { style: 'currency', currency: 'CAD' }).format(amount)

// Same lines as the sign-up pages (utils/plans)
const planFeatures = (plan: Plan) => planFeatureLines(plan, t, plans.value, locale.value)

// A plan's short description, when one is written for its key (homepage.pricing.<key>_desc)
const planDesc = (plan: Plan) => {
  const key = `homepage.pricing.${plan.tier.toLowerCase()}_desc`
  return te(key) ? t(key) : ''
}

const planLink = (plan: Plan) => {
  if (plan.monthlyPrice === 0) return '/signup'
  const yearly = interval.value === 'year' && plan.annualPrice > 0
  return { path: '/checkout', query: { plan: plan.tier.toLowerCase(), interval: yearly ? 'year' : 'month' } }
}
</script>

<style scoped>
.landing {
  --ink: #0f172a;
  --text: #334155;
  --muted: #64748b;
  --line: #e2e8f0;
  --tint: #f5f7ff;
  --blue: #2563eb;
  --violet: #7c3aed;
  --gradient: linear-gradient(135deg, #1e3a8a 0%, #2563eb 50%, #7c3aed 100%);
  color: var(--text);
  background: #ffffff;
  overflow-x: hidden;
}

/* Buttons */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.95rem 1.6rem;
  border-radius: 14px;
  font-weight: 600;
  font-size: 1rem;
  text-decoration: none;
  border: 1.5px solid transparent;
  transition: transform 150ms, box-shadow 150ms, background 150ms;
  cursor: pointer;
}

.btn:hover {
  transform: translateY(-1px);
}

.btn:focus-visible {
  outline: 3px solid rgba(59, 130, 246, 0.45);
  outline-offset: 2px;
}

.btn-small {
  padding: 0.6rem 1.1rem;
  border-radius: 12px;
  font-size: 0.925rem;
  color: #ffffff;
  background: linear-gradient(135deg, #2563eb 0%, #7c3aed 100%);
}

.btn-primary {
  color: #ffffff;
  background: linear-gradient(135deg, #2563eb 0%, #7c3aed 100%);
  box-shadow: 0 8px 20px rgba(37, 99, 235, 0.28);
}

.btn-outline {
  color: var(--blue);
  border-color: #c7d2fe;
  background: #ffffff;
}

.btn-outline:hover {
  background: #eef2ff;
}

.btn-white {
  color: #1e3a8a;
  background: #ffffff;
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.2);
}

.btn-ghost {
  color: #ffffff;
  border-color: rgba(255, 255, 255, 0.45);
}

.btn-ghost:hover {
  background: rgba(255, 255, 255, 0.12);
}

.btn-block {
  width: 100%;
}

/* Navigation */
.nav {
  position: sticky;
  top: 0;
  z-index: 50;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(226, 232, 240, 0.8);
}

.nav-inner {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0.9rem 1.5rem;
  display: flex;
  align-items: center;
  gap: 2rem;
}

.brand {
  font-size: 1.6rem;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: #1e3a8a;
  text-decoration: none;
}

.brand span {
  color: var(--violet);
}

.nav-links {
  display: flex;
  gap: 1.75rem;
  flex: 1;
}

.nav-link,
.nav-login {
  color: var(--text);
  font-weight: 500;
  text-decoration: none;
}

.nav-link:hover,
.nav-login:hover {
  color: var(--blue);
}

.nav-actions {
  display: flex;
  align-items: center;
  gap: 1.1rem;
}

.lang-switch {
  display: flex;
  flex-shrink: 0;
  border: 1px solid var(--line);
  border-radius: 10px;
  overflow: hidden;
}

.lang-switch button {
  padding: 0.35rem 0.65rem;
  border: none;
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

/* Hero */
.hero {
  position: relative;
  overflow: hidden;
  color: #ffffff;
  background: var(--gradient);
}

.hero-glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(90px);
  opacity: 0.5;
  pointer-events: none;
}

.hero-glow--one {
  width: 520px;
  height: 520px;
  top: -180px;
  right: -120px;
  background: #60a5fa;
}

.hero-glow--two {
  width: 420px;
  height: 420px;
  bottom: -200px;
  left: -120px;
  background: #c084fc;
}

.hero-inner {
  position: relative;
  max-width: 1200px;
  margin: 0 auto;
  padding: 5.5rem 1.5rem 6rem;
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  gap: 4rem;
  align-items: center;
}

.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.4rem 0.9rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.28);
  font-size: 0.9rem;
  font-weight: 600;
}

.hero h1 {
  margin: 1.25rem 0 1rem;
  color: #ffffff;
  font-size: clamp(2.4rem, 4.6vw, 3.6rem);
  line-height: 1.05;
  font-weight: 800;
  letter-spacing: -0.035em;
}

.hero-subtitle {
  max-width: 560px;
  margin: 0;
  font-size: 1.15rem;
  line-height: 1.65;
  color: rgba(255, 255, 255, 0.88);
}

.hero-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.9rem;
  margin: 2rem 0 1.75rem;
}

.hero-trust {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem 1.4rem;
  font-size: 0.925rem;
  color: rgba(255, 255, 255, 0.85);
}

.hero-trust li {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.hero-trust i {
  color: #86efac;
}

/* Hero mock-up */
.hero-visual {
  position: relative;
}

.mock-account {
  padding: 1.5rem;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.24);
  backdrop-filter: blur(14px);
  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28);
  animation: float-in 0.6s ease-out both;
}

.mock-account-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.mock-label {
  margin: 0;
  font-size: 0.85rem;
  color: rgba(255, 255, 255, 0.75);
}

.mock-balance {
  margin: 0.2rem 0 0;
  color: #ffffff;
  font-size: 2rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}

.mock-adjust {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.8rem;
  border-radius: 10px;
  background: #ffffff;
  color: #1e3a8a;
  font-size: 0.85rem;
  font-weight: 700;
  white-space: nowrap;
}

.mock-envelopes {
  display: grid;
  gap: 0.7rem;
}

.mock-envelope {
  padding: 0.8rem 1rem;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.1);
}

.mock-envelope-row {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.95rem;
}

.mock-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.mock-name {
  flex: 1;
}

.mock-amount {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.mock-bar {
  height: 6px;
  margin-top: 0.55rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  overflow: hidden;
}

.mock-bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
}

.mock-toast {
  position: absolute;
  left: -2rem;
  /* Low enough to leave the last envelope's bar in view */
  bottom: -2.75rem;
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.9rem 1.1rem;
  border-radius: 16px;
  background: #ffffff;
  color: var(--ink);
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.22);
  animation: float-in 0.6s 0.25s ease-out both;
}

.mock-toast i {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: #d1fae5;
  color: #059669;
  font-size: 1.3rem;
}

.mock-toast strong,
.mock-toast span {
  display: block;
}

.mock-toast strong {
  font-size: 0.925rem;
}

.mock-toast span {
  font-size: 0.825rem;
  color: var(--muted);
}

@keyframes float-in {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

/* Sections */
.section {
  /* dashboard.css gives .section a bottom margin, which shows as white gaps between the bands here */
  margin: 0;
  padding: 6rem 1.5rem;
}

.section--tinted {
  background: var(--tint);
}

.section-inner {
  max-width: 1200px;
  margin: 0 auto;
  text-align: center;
}

.section-inner--narrow {
  max-width: 820px;
}

/* Section label: a visible pill with an icon */
.kicker {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  margin: 0 0 1.1rem;
  padding: 0.45rem 1.05rem;
  border-radius: 999px;
  background: #ede9fe;
  border: 1px solid #ddd6fe;
  font-size: 0.9rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--violet);
}

.kicker i {
  font-size: 1.1rem;
}

.kicker--light {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(255, 255, 255, 0.22);
  color: #e9d5ff;
}

/* Titles in two beats: the statement, then the punchline in the brand gradient */
.section-title {
  /* pages.css makes .section-title a flex row for the app pages; here it is a block heading */
  display: block;
  margin: 0 auto;
  max-width: 860px;
  color: var(--ink);
  font-size: clamp(2.1rem, 4.4vw, 3.3rem);
  line-height: 1.08;
  font-weight: 800;
  letter-spacing: -0.035em;
}

.section-title .highlight {
  display: block;
  background: linear-gradient(90deg, #2563eb 0%, #7c3aed 55%, #db2777 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.section-title--light {
  color: #ffffff;
}

.section-title--light .highlight {
  background: linear-gradient(90deg, #93c5fd 0%, #c4b5fd 50%, #f9a8d4 100%);
  -webkit-background-clip: text;
  background-clip: text;
}

.section-lead {
  max-width: 700px;
  margin: 1.25rem auto 0;
  font-size: 1.2rem;
  line-height: 1.65;
  color: var(--muted);
}

.section-lead--light {
  color: rgba(226, 232, 240, 0.85);
}

/* Demo video: a framed screen on a soft gradient glow, then a call to action */
.demo-section {
  padding-bottom: 4.5rem;
}

.demo-frame {
  position: relative;
  max-width: 1040px;
  margin: 2.75rem auto 0;
  padding: 10px;
  border-radius: 28px;
  background: var(--gradient);
  box-shadow: 0 40px 90px rgba(30, 58, 138, 0.28);
}

.demo-frame::before {
  content: '';
  position: absolute;
  inset: 8% 4% -6%;
  z-index: -1;
  border-radius: 40px;
  background: var(--gradient);
  filter: blur(60px);
  opacity: 0.35;
}

.demo-video {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 20px;
  background: var(--tint);
}

.demo-cta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 1rem 1.5rem;
  margin-top: 2.5rem;
}

.demo-note {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  color: var(--muted);
  font-size: 0.95rem;
}

.demo-note i {
  color: #10b981;
}

/* Why Karo: dark band */
.why {
  position: relative;
  overflow: hidden;
  background: radial-gradient(120% 80% at 50% 0%, #1e293b 0%, #0b1220 70%);
}

.why .section-inner {
  position: relative;
}

.why-glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(110px);
  opacity: 0.45;
  pointer-events: none;
}

.why-glow--one {
  width: 520px;
  height: 520px;
  top: -180px;
  left: -140px;
  background: #2563eb;
}

/* Kept clear of the bottom edge: the call to action below continues the band in plain navy */
.why-glow--two {
  width: 480px;
  height: 480px;
  top: 40%;
  right: -160px;
  background: #7c3aed;
}

.for-you-title {
  margin: 3.25rem 0 1.25rem;
  font-size: clamp(1.35rem, 2.4vw, 1.75rem);
  font-weight: 800;
  color: #ffffff;
}

.for-you {
  list-style: none;
  margin: 0 auto;
  padding: 0;
  max-width: 980px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
  text-align: left;
}

.for-you li {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1.1rem 1.3rem;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #f1f5f9;
  font-size: 1.08rem;
  font-weight: 600;
  line-height: 1.45;
  transition: transform 150ms, background 150ms, border-color 150ms;
}

.for-you li:hover {
  transform: translateY(-2px);
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(196, 181, 253, 0.5);
}

.for-you-emoji {
  flex-shrink: 0;
  display: inline-grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.1);
  font-size: 1.7rem;
}

/* Old way (faded, crossed out) vs Karo (bright gradient) */
.compare {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.5rem;
  max-width: 980px;
  margin: 3rem auto 0;
  text-align: left;
}

.compare-card {
  padding: 2rem;
  border-radius: 22px;
}

.compare-card h3 {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0 0 1.25rem;
  font-size: 1.25rem;
}

.compare-card ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.95rem;
}

.compare-card li {
  display: flex;
  gap: 0.65rem;
  line-height: 1.55;
}

.compare-card li i {
  margin-top: 0.1rem;
  font-size: 1.2rem;
}

.compare-card--old {
  background: rgba(255, 255, 255, 0.04);
  border: 1px dashed rgba(148, 163, 184, 0.4);
}

.compare-card--old h3,
.compare-card--old li {
  color: #94a3b8;
}

.compare-card--old li span {
  text-decoration: line-through;
  text-decoration-color: rgba(248, 113, 113, 0.7);
}

.compare-card--old li i {
  color: #f87171;
}

.compare-card--karo {
  background: var(--gradient);
  color: #ffffff;
  box-shadow: 0 30px 70px rgba(124, 58, 237, 0.4);
  transform: scale(1.02);
}

.compare-card--karo h3 {
  color: #ffffff;
}

.compare-card--karo li {
  font-weight: 600;
}

.compare-card--karo li i {
  color: #6ee7b7;
}

/* Steps: connected cards with big gradient numbers and a small example */
.steps {
  position: relative;
  list-style: none;
  margin: 4rem 0 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1.75rem;
  text-align: left;
}

/* The line that links the three numbers */
.steps::before {
  content: '';
  position: absolute;
  top: 16px;
  left: 10%;
  right: 10%;
  height: 4px;
  border-radius: 999px;
  background: linear-gradient(90deg, #93c5fd, #c4b5fd, #f9a8d4);
}

.step {
  position: relative;
  padding: 0 1.75rem 1.75rem;
  border-radius: 24px;
  background: #ffffff;
  border: 1px solid var(--line);
  box-shadow: 0 18px 40px rgba(30, 58, 138, 0.08);
  transition: transform 150ms, box-shadow 150ms;
}

.step:hover {
  transform: translateY(-4px);
  box-shadow: 0 26px 50px rgba(30, 58, 138, 0.14);
}

.step-number {
  position: relative;
  display: grid;
  place-items: center;
  width: 68px;
  height: 68px;
  border-radius: 22px;
  background: var(--gradient);
  color: #ffffff;
  font-size: 2rem;
  font-weight: 900;
  box-shadow: 0 14px 30px rgba(37, 99, 235, 0.35);
  transform: translateY(-24px);
  margin-bottom: -8px;
}

.step h3 {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0 0 0.5rem;
  font-size: 1.3rem;
  color: var(--ink);
}

.step h3 i {
  color: var(--violet);
}

.step p {
  margin: 0;
  line-height: 1.6;
  color: var(--muted);
}

.step-example {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 1.25rem;
  padding-top: 1.1rem;
  border-top: 1px dashed var(--line);
}

.step-chip {
  padding: 0.4rem 0.8rem;
  border-radius: 999px;
  background: #eaf2ff;
  border: 1px solid #cbd5e1;
  color: var(--ink);
  font-size: 0.875rem;
  font-weight: 600;
  white-space: nowrap;
}

.step-chip strong {
  color: #1d4ed8;
}

/* The punchline of the steps, as a banner with a way to the demo */
.steps-banner {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  max-width: 900px;
  margin: 3rem auto 0;
  padding: 1.4rem 1.6rem;
  border-radius: 22px;
  background: var(--gradient);
  color: #ffffff;
  text-align: left;
  box-shadow: 0 24px 50px rgba(37, 99, 235, 0.3);
}

.steps-banner > i {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.18);
  color: #fde68a;
  font-size: 1.7rem;
}

.steps-banner p {
  flex: 1;
  margin: 0;
  color: #ffffff;
  font-size: clamp(1.1rem, 2vw, 1.35rem);
  font-weight: 800;
  line-height: 1.35;
}

.steps-banner .btn {
  flex-shrink: 0;
}

/* Features: bento grid; the balance tile is the hero, the family tile spans the width */
.features {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1.25rem;
  margin-top: 3rem;
  text-align: left;
}

.feature {
  position: relative;
  padding: 1.75rem;
  border-radius: 24px;
  background: #ffffff;
  border: 1px solid var(--line);
  transition: box-shadow 150ms, transform 150ms;
}

.feature:hover {
  transform: translateY(-3px);
  box-shadow: 0 20px 44px rgba(15, 23, 42, 0.1);
}

.feature-icon {
  display: inline-grid;
  place-items: center;
  width: 54px;
  height: 54px;
  border-radius: 16px;
  font-size: 1.6rem;
}

.feature h3 {
  margin: 1.1rem 0 0.45rem;
  font-size: 1.25rem;
  letter-spacing: -0.01em;
  color: var(--ink);
}

.feature p {
  margin: 0;
  line-height: 1.6;
  color: var(--muted);
}

.feature--hero {
  grid-row: span 2;
  display: flex;
  flex-direction: column;
  padding: 2.25rem;
  border: none;
  background: var(--gradient);
  box-shadow: 0 30px 60px rgba(37, 99, 235, 0.3);
}

.feature--hero h3 {
  font-size: 1.7rem;
  color: #ffffff;
}

.feature--hero p {
  font-size: 1.05rem;
  color: rgba(255, 255, 255, 0.88);
}

.feature--wide {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: auto 1fr;
  column-gap: 1.5rem;
  align-items: center;
  border: none;
  background: linear-gradient(135deg, #7c3aed 0%, #db2777 100%);
  box-shadow: 0 24px 50px rgba(219, 39, 119, 0.25);
}

.feature--wide .feature-icon {
  grid-row: span 2;
  width: 68px;
  height: 68px;
  font-size: 2rem;
}

.feature--wide h3 {
  margin-top: 0;
  color: #ffffff;
}

.feature--wide p {
  color: rgba(255, 255, 255, 0.9);
}

.feature-badge {
  position: absolute;
  top: 1.25rem;
  right: 1.25rem;
  padding: 0.3rem 0.75rem;
  border-radius: 999px;
  background: #ffffff;
  color: #be185d;
  font-size: 0.8rem;
  font-weight: 800;
}

/* The core gesture inside the hero tile */
.balance-demo {
  margin-top: auto;
  padding: 1.1rem 1.2rem;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.25);
  color: #ffffff;
}

.feature--hero p + .balance-demo {
  margin-top: 1.75rem;
}

.balance-demo-row {
  display: flex;
  justify-content: space-between;
  font-size: 0.9rem;
  opacity: 0.85;
}

.balance-demo-old {
  text-decoration: line-through;
}

.balance-demo-new {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 0.75rem;
  margin-top: 0.35rem;
}

.balance-demo-new strong {
  font-size: 1.9rem;
  font-weight: 900;
  letter-spacing: -0.02em;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.balance-demo-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.45rem 0.85rem;
  border-radius: 12px;
  background: #ffffff;
  color: #1e3a8a;
  font-size: 0.85rem;
  font-weight: 800;
  white-space: nowrap;
}

.balance-demo-note {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin-top: 0.8rem;
  padding: 0.3rem 0.7rem;
  border-radius: 999px;
  background: #d1fae5;
  color: #065f46;
  font-size: 0.8rem;
  font-weight: 800;
}

/* Pricing */
.interval-switch {
  display: inline-flex;
  gap: 0.25rem;
  margin-top: 2rem;
  padding: 0.3rem;
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid var(--line);
}

.interval-switch button {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.55rem 1.1rem;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--muted);
  font-weight: 600;
  cursor: pointer;
}

.interval-switch button.active {
  background: linear-gradient(135deg, #2563eb 0%, #7c3aed 100%);
  color: #ffffff;
}

.saving {
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  background: #d1fae5;
  color: #047857;
  font-size: 0.75rem;
}

.plans {
  display: grid;
  /* One column per plan, however many are on sale */
  grid-template-columns: repeat(var(--plan-count, 3), minmax(0, 1fr));
  gap: 1.5rem;
  margin-top: 2.5rem;
  align-items: stretch;
  text-align: left;
}

.plan {
  position: relative;
  display: flex;
  flex-direction: column;
  padding: 2rem;
  border-radius: 22px;
  background: #ffffff;
  border: 1px solid var(--line);
}

.plan--featured {
  border: 2px solid transparent;
  background: linear-gradient(#ffffff, #ffffff) padding-box, linear-gradient(135deg, #2563eb, #7c3aed) border-box;
  box-shadow: 0 24px 50px rgba(37, 99, 235, 0.16);
}

.plan-badge {
  position: absolute;
  top: -0.8rem;
  left: 50%;
  transform: translateX(-50%);
  padding: 0.3rem 0.9rem;
  border-radius: 999px;
  background: linear-gradient(135deg, #2563eb 0%, #7c3aed 100%);
  color: #ffffff;
  font-size: 0.8rem;
  font-weight: 700;
  white-space: nowrap;
}

.plan h3 {
  margin: 0;
  font-size: 1.3rem;
  color: var(--ink);
}

.plan-desc {
  margin: 0.35rem 0 1.25rem;
  color: var(--muted);
  min-height: 3rem;
}

.plan-price {
  margin: 0;
  font-size: 2.3rem;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--ink);
}

.plan-price span {
  font-size: 1rem;
  font-weight: 500;
  letter-spacing: 0;
  color: var(--muted);
}

.plan-note {
  margin: 0.25rem 0 1.5rem;
  font-size: 0.9rem;
  color: var(--muted);
}

.plan-features {
  list-style: none;
  margin: 0 0 2rem;
  padding: 0;
  display: grid;
  align-content: start;
  gap: 0.7rem;
  flex: 1;
}

.plan-features li {
  display: flex;
  gap: 0.55rem;
  line-height: 1.45;
}

.plan-features i {
  color: #10b981;
  font-size: 1.1rem;
}

.pricing-footnote {
  margin: 2rem 0 0;
  font-size: 0.9rem;
  color: var(--muted);
}

/* Learn to budget: the first lessons of the guide */
.guide-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 1rem;
  margin-top: 2rem;
}

.guide-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 1.25rem;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  background: #ffffff;
  color: #334155;
  text-decoration: none;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.guide-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 30px rgba(37, 99, 235, 0.12);
}

.guide-card strong {
  color: #0f172a;
  font-size: 1.05rem;
}

.guide-card span:last-child {
  font-size: 0.92rem;
  line-height: 1.5;
}

.guide-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 12px;
  background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 50%, #7c3aed 100%);
  color: #ffffff;
  font-size: 1.3rem;
}

.guide-more {
  display: flex;
  justify-content: center;
  margin-top: 1.5rem;
}

/* FAQ */
.faq {
  display: grid;
  gap: 0.8rem;
  margin-top: 2.5rem;
  text-align: left;
}

.faq-item {
  border-radius: 16px;
  border: 1px solid var(--line);
  background: #ffffff;
  padding: 0 1.4rem;
}

.faq-item[open] {
  border-color: #c7d2fe;
  box-shadow: 0 10px 24px rgba(37, 99, 235, 0.08);
}

.faq-item summary {
  padding: 1.15rem 0;
  font-weight: 600;
  color: var(--ink);
  cursor: pointer;
  list-style: none;
  display: flex;
  justify-content: space-between;
  gap: 1rem;
}

.faq-item summary::-webkit-details-marker {
  display: none;
}

.faq-item summary::after {
  content: '+';
  font-size: 1.3rem;
  line-height: 1;
  color: var(--violet);
}

.faq-item[open] summary::after {
  content: '−';
}

.faq-item p {
  margin: 0 0 1.2rem;
  line-height: 1.65;
  color: var(--muted);
}

/* Call to action */
.cta {
  padding: 0 1.5rem 6rem;
}

.cta-inner {
  max-width: 1200px;
  margin: 0 auto;
  padding: 4rem 2rem;
  border-radius: 28px;
  background: var(--gradient);
  color: #ffffff;
  text-align: center;
  box-shadow: 0 30px 60px rgba(37, 99, 235, 0.25);
}

.cta h2 {
  max-width: 820px;
  margin: 0 auto 0.75rem;
  color: #ffffff;
  font-size: clamp(1.8rem, 3.2vw, 2.4rem);
  font-weight: 800;
  letter-spacing: -0.03em;
}

.cta p {
  max-width: 560px;
  margin: 0 auto 2rem;
  font-size: 1.1rem;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.88);
}

/* Bridges the dark « Pourquoi Karo » band and the tinted steps section: half on each */
.cta--bridge {
  padding: 0 1.5rem;
  background: linear-gradient(180deg, #0b1220 50%, var(--tint) 50%);
}

.cta--bridge .cta-inner {
  max-width: 1040px;
  box-shadow: 0 30px 70px rgba(37, 99, 235, 0.35);
}

.cta--bridge + .section {
  padding-top: 4.5rem;
}

.cta-buttons {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.85rem;
}

/* Closing line after the FAQ */
.closing {
  padding: 0 1.5rem 6rem;
  text-align: center;
}

.closing h2 {
  margin: 0 0 1.5rem;
  color: var(--ink);
  font-size: clamp(1.5rem, 2.6vw, 2rem);
  font-weight: 800;
  letter-spacing: -0.02em;
}

.closing p {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  margin: 1rem 0 0;
  color: var(--muted);
}

.closing p i {
  color: #10b981;
}

/* Footer */
.footer {
  border-top: 1px solid var(--line);
  background: #f8fafc;
}

.footer-inner {
  max-width: 1200px;
  margin: 0 auto;
  padding: 3.5rem 1.5rem 2.5rem;
  display: grid;
  grid-template-columns: 1.6fr repeat(3, 1fr);
  gap: 2rem;
}

.footer-brand p {
  max-width: 300px;
  margin: 0.6rem 0 0;
  line-height: 1.6;
  color: var(--muted);
}

.footer-links {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.footer-links h4 {
  margin: 0 0 0.3rem;
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--ink);
}

.footer-links a {
  color: var(--muted);
  text-decoration: none;
}

.footer-links a:hover {
  color: var(--blue);
}

.footer-bottom {
  border-top: 1px solid var(--line);
  padding: 1.25rem 1.5rem;
  text-align: center;
  font-size: 0.875rem;
  color: var(--muted);
}

.footer-bottom p {
  margin: 0;
}

.footer-bottom .footer-operator {
  margin-top: 0.35rem;
  font-size: 0.8rem;
}

.footer-operator a {
  color: inherit;
}

/* Tablets */
@media (max-width: 960px) {
  .nav-links {
    display: none;
  }

  .nav-inner {
    justify-content: space-between;
  }

  .hero-inner {
    grid-template-columns: 1fr;
    gap: 3.5rem;
    padding: 4rem 1.5rem 5rem;
  }

  .hero-visual {
    max-width: 560px;
  }

  /* One column: the toast goes under the card instead of covering its last envelope */
  .mock-toast {
    position: static;
    margin-top: 1rem;
  }

  .steps,
  .features,
  .plans {
    grid-template-columns: 1fr;
    max-width: 560px;
    margin-left: auto;
    margin-right: auto;
  }

  .compare,
  .for-you {
    grid-template-columns: 1fr;
  }

  .compare-card--karo {
    transform: none;
  }

  /* Stacked steps: no line between the numbers, the cards keep a gap for the number that sticks out */
  .steps::before {
    display: none;
  }

  .steps {
    gap: 2.75rem;
  }

  .feature--hero,
  .feature--wide {
    grid-row: auto;
    grid-column: auto;
  }

  .steps-banner {
    flex-direction: column;
    text-align: center;
  }

  .footer-inner {
    grid-template-columns: 1fr 1fr;
  }
}

/* Phones */
@media (max-width: 560px) {
  .nav-login {
    display: none;
  }

  .demo-frame {
    padding: 6px;
    border-radius: 18px;
  }

  .demo-video {
    border-radius: 13px;
  }

  .nav-actions {
    gap: 0.6rem;
  }

  .section {
    padding: 4.5rem 1.25rem;
  }

  .hero-buttons .btn {
    width: 100%;
  }

  .footer-inner {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .mock-account,
  .mock-toast,
  .btn,
  .feature,
  .step,
  .for-you li {
    animation: none;
    transition: none;
  }
}
</style>
