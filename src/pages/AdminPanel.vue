<template>
  <div class="admin-panel-layout">
    <!-- Sidebar Navigation -->
    <div class="admin-sidebar">
      <div class="admin-header">
        <h2>{{ t('admin.title') }}</h2>
        <p class="admin-subtitle">{{ t('admin.management') }}</p>
      </div>

      <nav class="admin-nav">
        <router-link
          to="/admin/dashboard"
          class="nav-item"
          :class="{ active: isActive('dashboard') }"
        >
          <i class="mdi mdi-chart-box-outline"></i>
          <span>{{ t('admin.dashboard') }}</span>
        </router-link>

        <router-link
          to="/admin/settings"
          class="nav-item"
          :class="{ active: isActive('settings') }"
        >
          <i class="mdi mdi-cog-outline"></i>
          <span>{{ t('admin.settings') }}</span>
        </router-link>

        <router-link
          to="/admin/subscriptions"
          class="nav-item"
          :class="{ active: isActive('subscriptions') }"
        >
          <i class="mdi mdi-credit-card-outline"></i>
          <span>{{ t('admin.subscriptions') }}</span>
        </router-link>

        <router-link
          to="/admin/tier-configurations"
          class="nav-item"
          :class="{ active: isActive('tier-configurations') }"
        >
          <i class="mdi mdi-sliders-vertical"></i>
          <span>{{ t('adminPanel.tierConfigurations') }}</span>
        </router-link>

        <router-link
          to="/admin/users"
          class="nav-item"
          :class="{ active: isActive('users') }"
        >
          <i class="mdi mdi-account-multiple-outline"></i>
          <span>{{ t('admin.users') }}</span>
        </router-link>

        <!-- Promotion codes are Stripe coupons: created and tracked in the Stripe dashboard, entered at checkout -->
        <a
          href="https://dashboard.stripe.com/coupons"
          target="_blank"
          rel="noopener noreferrer"
          class="nav-item"
          :title="t('adminPanel.promoCodesInStripe')"
        >
          <i class="mdi mdi-ticket-outline"></i>
          <span>{{ t('admin.promo_codes') }}</span>
          <i class="mdi mdi-open-in-new external-icon"></i>
        </a>

        <router-link
          to="/admin/tax-rates"
          class="nav-item"
          :class="{ active: isActive('tax-rates') }"
        >
          <i class="mdi mdi-percent"></i>
          <span>{{ t('admin.tax_rates_management') }}</span>
        </router-link>

        <router-link
          to="/admin/email-settings"
          class="nav-item"
          :class="{ active: isActive('email-settings') }"
        >
          <i class="mdi mdi-email-cog-outline"></i>
          <span>{{ t('adminEmail.settingsTitle') }}</span>
        </router-link>

        <router-link
          to="/admin/email-templates"
          class="nav-item"
          :class="{ active: isActive('email-templates') }"
        >
          <i class="mdi mdi-email-edit-outline"></i>
          <span>{{ t('adminEmail.templatesTitle') }}</span>
        </router-link>

        <router-link
          to="/admin/privacy-incidents"
          class="nav-item"
          :class="{ active: isActive('privacy-incidents') }"
        >
          <i class="mdi mdi-shield-alert-outline"></i>
          <span>{{ t('adminPanel.privacyIncidents') }}</span>
        </router-link>

        <router-link
          to="/admin/feedback"
          class="nav-item"
          :class="{ active: isActive('feedback') }"
        >
          <i class="mdi mdi-comment-text-multiple-outline"></i>
          <span>{{ t('adminPanel.feedback') }}</span>
        </router-link>
      </nav>

      <div class="admin-footer">
        <router-link to="/dashboard" class="back-link">
          <i class="mdi mdi-arrow-left"></i>
          {{ t('admin.back_to_app') }}
        </router-link>
      </div>
    </div>

    <!-- Main Content -->
    <div class="admin-content">
      <router-view />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

const { t } = useI18n()
const route = useRoute()

const isActive = (section: string): boolean => {
  return route.path.includes(section)
}
</script>

<style scoped>
/* Admin: a white sidebar card with pill links beside the page, on the tinted background */
.admin-panel-layout {
  display: flex;
  gap: 1.5rem;
  align-items: flex-start;
  min-height: calc(100vh - var(--v-layout-top, 0px));
  padding: 2rem;
  padding-top: 1rem;
  background: var(--tint);
}

.admin-sidebar {
  position: sticky;
  top: 5rem;
  width: 250px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.25rem;
  background: #ffffff;
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-sm);
}

.admin-header {
  padding: 0.25rem 0.5rem 0.75rem;
  border-bottom: 1px solid var(--border-light);
}

.admin-header h2 {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #1e3a8a;
}

.admin-subtitle {
  margin: 0.15rem 0 0;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.admin-nav {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.6rem 0.8rem;
  border-radius: 999px;
  color: var(--text-secondary);
  font-size: 0.9rem;
  font-weight: 600;
  text-decoration: none;
  transition: background var(--transition-fast), color var(--transition-fast), box-shadow var(--transition-fast);
}

/* A link that leaves Karo (Stripe dashboard) */
.external-icon {
  margin-left: auto;
  font-size: 0.8rem;
  opacity: 0.6;
}

.nav-item:hover {
  background: var(--primary-soft);
  color: var(--primary);
  text-decoration: none;
}

.nav-item.active {
  background: var(--gradient);
  color: #ffffff;
  box-shadow: var(--shadow-primary);
}

.nav-item i {
  font-size: 1.15rem;
  width: 1.5rem;
  text-align: center;
}

.admin-footer {
  padding-top: 0.75rem;
  border-top: 1px solid var(--border-light);
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 0.8rem;
  border-radius: 999px;
  color: var(--text-muted);
  font-size: 0.85rem;
  font-weight: 600;
  text-decoration: none;
}

.back-link:hover {
  background: var(--tint);
  color: var(--primary);
  text-decoration: none;
}

.admin-content {
  flex: 1;
  min-width: 0;
}

@media (max-width: 900px) {
  .admin-panel-layout {
    flex-direction: column;
    padding: 1rem;
    padding-top: 1rem;
  }

  .admin-sidebar {
    position: static;
    width: 100%;
  }

  .admin-nav {
    flex-direction: row;
    flex-wrap: wrap;
  }
}
</style>
