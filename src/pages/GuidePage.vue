<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuth } from '../composables/useAuth'
import { GUIDE_LESSONS, findLesson } from '../guide/lessons'

// The budgeting guide: the list of lessons (/guide) or one lesson (/guide/:slug). Public, like the legal pages:
// guests get the page's own navigation, signed-in users keep the app bar.
const route = useRoute()
const { t, locale } = useI18n()
const { isAuthenticated } = useAuth()

const lang = computed<'fr' | 'en'>(() => (locale.value === 'en' ? 'en' : 'fr'))
const slug = computed(() => (typeof route.params.slug === 'string' ? route.params.slug : ''))
const lesson = computed(() => (slug.value ? findLesson(slug.value) : undefined))
const content = computed(() => lesson.value?.content[lang.value])
const index = computed(() => GUIDE_LESSONS.findIndex(l => l.slug === slug.value))
const previous = computed(() => (index.value > 0 ? GUIDE_LESSONS[index.value - 1] : undefined))
const next = computed(() => (index.value >= 0 && index.value < GUIDE_LESSONS.length - 1 ? GUIDE_LESSONS[index.value + 1] : undefined))

// The page title helps people who find a lesson from a search engine
watch([lesson, lang], () => {
  document.title = content.value ? `${content.value.title} · ${t('guide.title')} · Karo` : `${t('guide.title')} · Karo`
}, { immediate: true })

const setLang = (value: 'fr' | 'en') => {
  locale.value = value
  localStorage.setItem('language', value)
}
</script>

<template>
  <div class="guide">
    <!-- Guests have no app bar here, so the page carries its own (same look as the landing) -->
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

    <!-- One lesson -->
    <template v-if="lesson && content">
      <header class="hero">
        <div class="hero-inner">
          <router-link to="/guide" class="back"><i class="mdi mdi-arrow-left"></i> {{ t('guide.allLessons') }}</router-link>
          <span class="eyebrow">
            <i class="mdi" :class="lesson.icon"></i>
            {{ t('guide.lessonOf', { number: index + 1, total: GUIDE_LESSONS.length }) }} · {{ t('guide.minutes', { minutes: lesson.minutes }) }}
          </span>
          <h1>{{ content.title }}</h1>
          <p class="hero-summary">{{ content.summary }}</p>
        </div>
      </header>

      <main class="body">
        <article class="lesson">
          <!-- The animated video of the lesson (karo-videos), silent: the captions are on screen -->
          <video
            v-if="lesson.video"
            :key="`${lesson.slug}-${lang}`"
            class="lesson-video"
            :src="`/videos/guide/${lesson.slug}-${lang}.mp4`"
            :poster="`/videos/guide/${lesson.slug}-${lang}.jpg`"
            controls
            muted
            playsinline
            preload="metadata"
          ></video>

          <section v-for="section in content.sections" :key="section.heading" class="lesson-section">
            <h2>{{ section.heading }}</h2>
            <p v-for="(paragraph, i) in section.paragraphs" :key="i">{{ paragraph }}</p>
          </section>

          <!-- The worked example, with Karo's own amounts -->
          <figure class="example">
            <figcaption><i class="mdi mdi-calculator-variant-outline"></i> {{ content.example.title }}</figcaption>
            <dl>
              <div v-for="line in content.example.lines" :key="line.label" class="example-line" :class="{ emphasis: line.emphasis }">
                <dt>{{ line.label }}</dt>
                <dd>{{ line.value }}</dd>
              </div>
            </dl>
            <p class="example-note">{{ content.example.note }}</p>
          </figure>

          <section class="takeaways">
            <h2><i class="mdi mdi-lightbulb-on-outline"></i> {{ t('guide.remember') }}</h2>
            <ul>
              <li v-for="item in content.takeaways" :key="item">{{ item }}</li>
            </ul>
          </section>

          <section class="in-karo">
            <h2><i class="mdi mdi-cursor-default-click-outline"></i> {{ t('guide.inKaro') }}</h2>
            <ol>
              <li v-for="step in content.inKaro" :key="step">{{ step }}</li>
            </ol>
            <router-link :to="isAuthenticated ? '/dashboard' : '/signup'" class="cta">
              {{ isAuthenticated ? t('guide.openDashboard') : t('guide.startFree') }} <i class="mdi mdi-arrow-right"></i>
            </router-link>
          </section>

          <nav class="pager" :aria-label="t('guide.title')">
            <router-link v-if="previous" :to="`/guide/${previous.slug}`" class="pager-link">
              <small><i class="mdi mdi-arrow-left"></i> {{ t('guide.previous') }}</small>
              <span>{{ previous.content[lang].title }}</span>
            </router-link>
            <span v-else></span>
            <router-link v-if="next" :to="`/guide/${next.slug}`" class="pager-link pager-next">
              <small>{{ t('guide.next') }} <i class="mdi mdi-arrow-right"></i></small>
              <span>{{ next.content[lang].title }}</span>
            </router-link>
          </nav>
        </article>
      </main>
    </template>

    <!-- The list of lessons (also shown for an unknown lesson) -->
    <template v-else>
      <header class="hero">
        <div class="hero-inner">
          <span class="eyebrow"><i class="mdi mdi-school-outline"></i> {{ t('guide.eyebrow') }}</span>
          <h1>{{ t('guide.title') }}</h1>
          <p class="hero-summary">{{ t('guide.summary') }}</p>
        </div>
      </header>

      <main class="body">
        <p v-if="slug" class="not-found">{{ t('guide.notFound') }}</p>
        <ol class="lesson-grid">
          <li v-for="(item, i) in GUIDE_LESSONS" :key="item.slug">
            <router-link :to="`/guide/${item.slug}`" class="lesson-card">
              <span class="lesson-icon"><i class="mdi" :class="item.icon"></i></span>
              <span class="lesson-number">{{ t('guide.lessonNumber', { number: i + 1 }) }} · {{ t('guide.minutes', { minutes: item.minutes }) }}</span>
              <strong>{{ item.content[lang].title }}</strong>
              <span class="lesson-summary">{{ item.content[lang].summary }}</span>
              <span class="lesson-go">{{ t('guide.read') }} <i class="mdi mdi-arrow-right"></i></span>
            </router-link>
          </li>
        </ol>
      </main>
    </template>
  </div>
</template>

<style scoped>
.guide {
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

/* Navigation (guests only), as on the legal pages */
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

/* Header band */
.hero {
  color: #ffffff;
  background: var(--gradient);
}

.hero-inner {
  max-width: 880px;
  margin: 0 auto;
  padding: 3rem 1.25rem 3.5rem;
}

.back {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  margin-bottom: 1rem;
  color: rgba(255, 255, 255, 0.85);
  font-size: 0.9rem;
  text-decoration: none;
}

.back:hover {
  color: #ffffff;
}

.eyebrow {
  display: flex;
  width: fit-content;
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
  max-width: 680px;
  font-size: 1.1rem;
  line-height: 1.6;
  opacity: 0.92;
}

.body {
  max-width: 880px;
  margin: -1.5rem auto 0;
  padding: 0 1.25rem 4rem;
}

/* The list of lessons */
.not-found {
  margin: 0 0 1rem;
  padding: 0.75rem 1rem;
  border-radius: 12px;
  background: #fffbeb;
  color: #92400e;
}

.lesson-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.lesson-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  height: 100%;
  padding: 1.25rem;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: #ffffff;
  color: var(--text);
  text-decoration: none;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.lesson-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 30px rgba(37, 99, 235, 0.12);
}

.lesson-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 12px;
  background: var(--gradient);
  color: #ffffff;
  font-size: 1.4rem;
}

.lesson-number {
  color: var(--muted);
  font-size: 0.8rem;
  font-weight: 600;
}

.lesson-card strong {
  color: var(--ink);
  font-size: 1.1rem;
}

.lesson-summary {
  flex: 1;
  font-size: 0.92rem;
  line-height: 1.5;
}

.lesson-go {
  color: var(--blue);
  font-weight: 700;
  font-size: 0.9rem;
}

/* One lesson */
.lesson {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding: 2rem;
  border: 1px solid var(--line);
  border-radius: 20px;
  background: #ffffff;
}

.lesson-video {
  width: 100%;
  border-radius: 14px;
  background: #0f172a;
}

.lesson h2 {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0 0 0.6rem;
  color: var(--ink);
  font-size: 1.3rem;
  font-weight: 800;
}

.lesson-section p {
  margin: 0 0 0.8rem;
  font-size: 1.02rem;
  line-height: 1.7;
}

.example {
  margin: 0;
  padding: 1.25rem 1.5rem;
  border-radius: 16px;
  background: linear-gradient(135deg, #eff6ff 0%, #f5f3ff 100%);
  border: 1px solid #dbeafe;
}

.example figcaption {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
  color: #1e3a8a;
  font-weight: 800;
}

.example dl {
  margin: 0;
}

.example-line {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.5rem 0;
  border-bottom: 1px dashed #c7d2fe;
}

.example-line dt {
  color: var(--text);
}

.example-line dd {
  margin: 0;
  color: var(--ink);
  font-weight: 700;
  text-align: right;
  white-space: nowrap;
}

.example-line.emphasis {
  border-bottom: 0;
}

.example-line.emphasis dt,
.example-line.emphasis dd {
  color: #1e3a8a;
  font-weight: 800;
  font-size: 1.05rem;
}

.example-note {
  margin: 0.75rem 0 0;
  color: var(--muted);
  font-size: 0.92rem;
}

.takeaways ul,
.in-karo ol {
  margin: 0;
  padding-left: 1.25rem;
  line-height: 1.7;
}

.takeaways {
  padding: 1.25rem 1.5rem;
  border-radius: 16px;
  background: #fffbeb;
}

.takeaways h2 {
  color: #92400e;
}

.in-karo li {
  margin-bottom: 0.35rem;
}

.cta {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin-top: 1rem;
  padding: 0.75rem 1.25rem;
  border-radius: 999px;
  background: var(--gradient);
  color: #ffffff;
  font-weight: 700;
  text-decoration: none;
  box-shadow: 0 10px 25px rgba(37, 99, 235, 0.25);
}

.pager {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--line);
}

.pager-link {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  max-width: 48%;
  color: var(--ink);
  font-weight: 700;
  text-decoration: none;
}

.pager-link small {
  color: var(--muted);
  font-weight: 600;
}

.pager-next {
  margin-left: auto;
  text-align: right;
}

.pager-link:hover span {
  color: var(--blue);
}

@media (max-width: 640px) {
  .lesson {
    padding: 1.25rem;
  }

  .example-line {
    flex-direction: column;
    gap: 0.1rem;
  }

  .example-line dd {
    text-align: left;
    white-space: normal;
  }
}
</style>
