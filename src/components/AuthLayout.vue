<script setup lang="ts">
// The frame of the sign-in and sign-up pages: a brand panel on the gradient (slot "brand") and the form (default slot).
// The form pieces use the shared kauth-* classes below, so the three pages stay alike.
defineProps<{
  // Keep the brand panel on phones, above the form (the paid sign-up shows the plan there)
  brandOnMobile?: boolean
}>()
</script>

<template>
  <div class="kauth-page" :class="{ 'kauth-page--brand-mobile': brandOnMobile }">
    <section class="kauth-brand">
      <div class="kauth-glow kauth-glow--one"></div>
      <div class="kauth-glow kauth-glow--two"></div>
      <div class="kauth-brand-content">
        <slot name="brand" />
      </div>
    </section>

    <section class="kauth-form-panel">
      <div class="kauth-form-card">
        <slot />
      </div>
    </section>
  </div>
</template>

<style>
/* Not scoped: the pages' slot content uses these classes */
.kauth-page {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  /* The app bar (64px) overlays the page: the global reset cancels the space Vuetify reserves for it */
  min-height: 100dvh;
  padding-top: 64px;
  background: var(--surface, #f8fafc);
}

/* Brand panel */
.kauth-brand {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 3rem;
  color: #fff;
  background: linear-gradient(140deg, #1e3a8a 0%, #2563eb 45%, #7c3aed 100%);
}

.kauth-glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(80px);
  opacity: 0.55;
  pointer-events: none;
}

.kauth-glow--one {
  width: 420px;
  height: 420px;
  top: -120px;
  right: -100px;
  background: #60a5fa;
}

.kauth-glow--two {
  width: 360px;
  height: 360px;
  bottom: -140px;
  left: -80px;
  background: #c084fc;
}

.kauth-brand-content {
  position: relative;
  max-width: 460px;
  width: 100%;
}

.kauth-brand-title {
  margin: 0 0 0.75rem;
  color: #fff;
  font-size: clamp(2rem, 3.2vw, 2.75rem);
  line-height: 1.1;
  font-weight: 700;
  letter-spacing: -0.03em;
}

.kauth-brand-subtitle {
  margin: 0;
  font-size: 1.05rem;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.82);
}

/* Frosted card on the gradient (envelope previews, plan summary) */
.kauth-glass {
  padding: 1.1rem 1.25rem;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(12px);
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.18);
  animation: kauth-float-in 0.6s ease-out both;
}

.kauth-points {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.75rem;
}

.kauth-points li {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  color: rgba(255, 255, 255, 0.9);
}

.kauth-points i {
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.14);
  font-size: 1.1rem;
}

@keyframes kauth-float-in {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

/* Form panel */
.kauth-form-panel {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 3rem 1.5rem;
}

.kauth-form-card {
  width: 100%;
  max-width: 440px;
}

.kauth-title {
  margin: 0;
  font-size: 2rem;
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--text-primary, #0f172a);
}

.kauth-subtitle {
  margin: 0.5rem 0 2rem;
  color: var(--text-muted, #64748b);
}

.kauth-notice {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.85rem 1rem;
  margin-bottom: 1.25rem;
  border-radius: 12px;
  font-size: 0.925rem;
  line-height: 1.45;
}

.kauth-notice i {
  font-size: 1.2rem;
  line-height: 1.2;
}

.kauth-notice p {
  margin: 0.35rem 0 0;
}

.kauth-notice--info {
  background: var(--info-light, #e0f2fe);
  color: var(--info, #0369a1);
}

.kauth-notice--error {
  background: var(--danger-light, #fee2e2);
  color: #b91c1c;
}

.kauth-notice--success {
  padding: 1.25rem;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  color: #065f46;
}

.kauth-notice--success i {
  font-size: 1.6rem;
}

.kauth-form {
  display: grid;
  gap: 1.1rem;
}

.kauth-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.kauth-field {
  display: grid;
  gap: 0.45rem;
}

.kauth-field-label {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text-secondary, #475569);
}

.kauth-field-control {
  position: relative;
  display: flex;
  align-items: center;
}

.kauth-field-icon {
  position: absolute;
  left: 0.95rem;
  font-size: 1.2rem;
  color: var(--text-disabled, #94a3b8);
  pointer-events: none;
  transition: color var(--transition-fast, 150ms);
}

.kauth-field-control input {
  width: 100%;
  height: 50px;
  padding: 0 2.9rem;
  font-size: 1rem;
  color: var(--text-primary, #0f172a);
  background: #fff;
  border: 1.5px solid var(--border, #e2e8f0);
  border-radius: 14px;
  outline: none;
  transition: border-color var(--transition-fast, 150ms), box-shadow var(--transition-fast, 150ms);
}

/* A field without an icon (first and last name) */
.kauth-field-control--plain input {
  padding: 0 1rem;
}

.kauth-field-control input::placeholder {
  color: var(--text-disabled, #94a3b8);
}

.kauth-field-control input:hover {
  border-color: #cbd5e1;
}

.kauth-field-control input:focus {
  border-color: var(--primary, #3b82f6);
  box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.15);
}

.kauth-field-control input[aria-invalid='true'] {
  border-color: #f87171;
}

.kauth-field-control:focus-within .kauth-field-icon {
  color: var(--primary, #3b82f6);
}

.kauth-field-toggle {
  position: absolute;
  right: 0.5rem;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--text-muted, #64748b);
  font-size: 1.2rem;
  cursor: pointer;
}

.kauth-field-toggle:hover {
  background: var(--surface-secondary, #f1f5f9);
}

.kauth-field-toggle:focus-visible {
  outline: 2px solid var(--primary, #3b82f6);
  outline-offset: 1px;
}

.kauth-hint {
  font-size: 0.8rem;
  color: var(--text-muted, #64748b);
}

.kauth-hint--error {
  color: #b91c1c;
}

/* Consent box (privacy policy and terms) */
.kauth-consent {
  display: flex;
  align-items: flex-start;
  gap: 0.7rem;
  padding: 0.9rem 1rem;
  border-radius: 14px;
  background: #f1f5ff;
  border: 1.5px solid #dbe4ff;
  font-size: 0.9rem;
  line-height: 1.5;
  color: var(--text-secondary, #475569);
  cursor: pointer;
}

.kauth-consent input {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  margin-top: 1px;
  accent-color: #2563eb;
  cursor: pointer;
}

.kauth-consent a {
  font-weight: 600;
  color: var(--primary-dark, #2563eb);
  text-decoration: none;
}

.kauth-consent a:hover {
  text-decoration: underline;
}

.kauth-link {
  justify-self: end;
  margin-top: -0.4rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--primary-dark, #2563eb);
  text-decoration: none;
}

.kauth-link:hover {
  text-decoration: underline;
}

.kauth-submit {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: 52px;
  margin-top: 0.4rem;
  border: none;
  border-radius: 14px;
  font-size: 1rem;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(135deg, #2563eb 0%, #7c3aed 100%);
  box-shadow: 0 8px 20px rgba(37, 99, 235, 0.28);
  cursor: pointer;
  transition: transform var(--transition-fast, 150ms), box-shadow var(--transition-fast, 150ms), opacity var(--transition-fast, 150ms);
}

.kauth-submit:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 12px 26px rgba(37, 99, 235, 0.34);
}

.kauth-submit:focus-visible {
  outline: 3px solid rgba(59, 130, 246, 0.45);
  outline-offset: 2px;
}

.kauth-submit:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  box-shadow: none;
}

.kauth-submit .mdi-arrow-right {
  transition: transform var(--transition-fast, 150ms);
}

.kauth-submit:hover:not(:disabled) .mdi-arrow-right {
  transform: translateX(3px);
}

.kauth-switch {
  margin: 2rem 0 0;
  text-align: center;
  color: var(--text-muted, #64748b);
}

.kauth-switch a {
  margin-left: 0.25rem;
  font-weight: 600;
  color: var(--primary-dark, #2563eb);
  text-decoration: none;
}

.kauth-switch a:hover {
  text-decoration: underline;
}

/* Tablets and phones: the form comes first, the brand panel goes away (or sits above, compact) */
@media (max-width: 900px) {
  .kauth-page {
    grid-template-columns: 1fr;
    background: linear-gradient(180deg, #eef2ff 0%, var(--surface, #f8fafc) 40%);
  }

  .kauth-brand {
    display: none;
  }

  .kauth-page--brand-mobile .kauth-brand {
    display: flex;
    padding: 2rem 1.25rem;
  }

  .kauth-form-panel {
    align-items: flex-start;
    padding: 2.5rem 1.25rem;
  }

  .kauth-form-card {
    padding: 2rem 1.5rem;
    background: #fff;
    border-radius: 20px;
    box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
  }

  .kauth-title {
    font-size: 1.65rem;
  }
}

@media (max-width: 480px) {
  .kauth-row {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .kauth-glass,
  .kauth-submit,
  .kauth-submit .mdi-arrow-right {
    animation: none;
    transition: none;
  }
}
</style>
