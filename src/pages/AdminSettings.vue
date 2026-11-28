<template>
  <div class="admin-settings-container">
    <div class="settings-header">
      <h1>{{ t('admin.settings') }}</h1>
      <p class="subtitle">{{ t('adminPayment.subtitle') }}</p>
    </div>

    <div v-if="loading" class="loading">
      {{ t('common.loading') }}
    </div>

    <div v-else class="settings-grid">
      <!-- Payment provider: the keys live in the Azure app settings; this screen only shows their state -->
      <div class="settings-card">
        <div class="card-header">
          <h2>
            <i class="mdi mdi-credit-card"></i>
            {{ t('admin.payment_provider') }}
          </h2>
          <p class="card-subtitle">{{ t('adminPayment.where') }}</p>
        </div>

        <div class="card-content">
          <div class="provider-display">
            <span class="provider-badge stripe">Stripe</span>
            <span class="provider-status">Managed Payments</span>
            <span v-if="status?.secretKeyMode" class="mode-badge" :class="status.secretKeyMode">
              {{ t(`adminPayment.mode.${status.secretKeyMode}`) }}
            </span>
          </div>

          <ul v-if="status" class="status-list">
            <li v-for="item in statusItems" :key="item.key">
              <i :class="item.ok ? 'mdi mdi-check-circle ok' : 'mdi mdi-alert-circle missing'"></i>
              <span class="status-name">{{ t(`adminPayment.items.${item.key}`) }}</span>
              <code class="status-setting">{{ item.setting }}</code>
            </li>
          </ul>

          <div v-if="modeMismatch" class="test-result error">
            <i class="mdi mdi-alert-circle"></i>
            {{ t('adminPayment.modeMismatch') }}
          </div>

          <div class="action-buttons">
            <button class="btn btn-secondary" :disabled="testing || !status?.secretKeyConfigured" @click="testConnection">
              <i class="mdi mdi-network-outline"></i>
              {{ testing ? t('adminPayment.testing') : t('admin.test_connection') }}
            </button>
          </div>

          <div v-if="testResult" :class="['test-result', testResult.success ? 'success' : 'error']">
            <i :class="testResult.success ? 'mdi mdi-check-circle' : 'mdi mdi-alert-circle'"></i>
            {{ testResult.message }}
          </div>

          <p class="hint">{{ t('adminPayment.howToChange') }}</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import client from '../api/client'

interface PaymentStatus {
  provider: string
  secretKeyConfigured: boolean
  secretKeyMode: 'test' | 'live' | 'unknown' | null
  publishableKeyConfigured: boolean
  publishableKeyMode: 'test' | 'live' | 'unknown' | null
  webhookSecretConfigured: boolean
}

const { t } = useI18n()

const loading = ref(true)
const testing = ref(false)
const status = ref<PaymentStatus | null>(null)
const testResult = ref<{ success: boolean; message: string } | null>(null)

const statusItems = computed(() => status.value ? [
  { key: 'secretKey', setting: 'Stripe__SecretKey', ok: status.value.secretKeyConfigured },
  { key: 'publishableKey', setting: 'Stripe__PublishableKey', ok: status.value.publishableKeyConfigured },
  { key: 'webhookSecret', setting: 'Stripe__WebhookSecret', ok: status.value.webhookSecretConfigured }
] : [])

// A test secret key with a live publishable key (or the reverse) breaks the payment page
const modeMismatch = computed(() =>
  !!status.value?.secretKeyMode && !!status.value?.publishableKeyMode
  && status.value.secretKeyMode !== status.value.publishableKeyMode)

onMounted(async () => {
  try {
    status.value = (await client.get<PaymentStatus>('/admin/subscription-settings/payment-status')).data
  } catch {
    testResult.value = { success: false, message: t('adminPayment.loadError') }
  } finally {
    loading.value = false
  }
})

const testConnection = async () => {
  testing.value = true
  testResult.value = null
  try {
    const { data } = await client.post<{ success: boolean }>('/admin/subscription-settings/payment-status/test')
    testResult.value = data.success
      ? { success: true, message: t('admin.connection_successful') }
      : { success: false, message: t('adminPayment.keyRejected') }
  } catch {
    testResult.value = { success: false, message: t('admin.connection_failed') }
  } finally {
    testing.value = false
  }
}
</script>

<style scoped>
.admin-settings-container {
  max-width: 1200px;
  margin: 0 auto;
}

.settings-header {
  margin-bottom: 2rem;
}

.settings-header h1 {
  margin: 0;
  font-size: 2rem;
  color: #1e293b;
}

.subtitle {
  margin: 0.5rem 0 0;
  color: #64748b;
  font-size: 1rem;
}

.loading {
  text-align: center;
  padding: 2rem;
  color: #64748b;
}

.settings-grid {
  display: grid;
  grid-template-columns: minmax(0, 640px);
  gap: 2rem;
}

.settings-card {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  overflow: hidden;
}

.card-header {
  padding: 1.5rem;
  border-bottom: 1px solid #e2e8f0;
  background-color: #f8fafc;
}

.card-header h2 {
  margin: 0;
  font-size: 1.25rem;
  color: #1e293b;
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.card-header i {
  font-size: 1.5rem;
  color: #3b82f6;
}

.card-subtitle {
  margin: 0.5rem 0 0;
  font-size: 0.9rem;
  color: #64748b;
}

.card-content {
  padding: 1.5rem;
}

.provider-display {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  background-color: #f1f5f9;
  border-radius: 4px;
}

.provider-badge {
  padding: 0.4rem 0.9rem;
  border-radius: 4px;
  font-weight: 600;
  font-size: 0.9rem;
}

.provider-badge.stripe {
  background-color: #dbeafe;
  color: #1e40af;
}

.provider-status {
  color: #64748b;
  font-size: 0.9rem;
}

.mode-badge {
  margin-left: auto;
  padding: 0.3rem 0.75rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
}

.mode-badge.test {
  background-color: #fef3c7;
  color: #92400e;
}

.mode-badge.live {
  background-color: #dcfce7;
  color: #166534;
}

.mode-badge.unknown {
  background-color: #fee2e2;
  color: #991b1b;
}

.status-list {
  list-style: none;
  margin: 1.5rem 0 0;
  padding: 0;
}

.status-list li {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.6rem 0;
  border-bottom: 1px solid #f1f5f9;
}

.status-list .ok {
  color: #10b981;
  font-size: 1.2rem;
}

.status-list .missing {
  color: #ef4444;
  font-size: 1.2rem;
}

.status-name {
  color: #1e293b;
}

.status-setting {
  margin-left: auto;
  color: #64748b;
  font-size: 0.8rem;
}

.action-buttons {
  display: flex;
  gap: 1rem;
  margin-top: 1.5rem;
}

.btn {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.95rem;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  transition: all 0.3s ease;
}

.btn:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.btn-secondary {
  background-color: #f1f5f9;
  color: #1e293b;
  border: 1px solid #cbd5e1;
}

.btn-secondary:hover:not(:disabled) {
  background-color: #e2e8f0;
}

.test-result {
  margin-top: 1.5rem;
  padding: 1rem;
  border-radius: 4px;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-size: 0.95rem;
  font-weight: 500;
}

.test-result.success {
  background-color: #dcfce7;
  color: #166534;
  border-left: 4px solid #10b981;
}

.test-result.error {
  background-color: #fee2e2;
  color: #991b1b;
  border-left: 4px solid #ef4444;
}

.test-result i {
  font-size: 1.2rem;
}

.hint {
  margin-top: 1.5rem;
  font-size: 0.85rem;
  color: #64748b;
}

@media (max-width: 768px) {
  .action-buttons {
    flex-direction: column;
  }

  .btn {
    justify-content: center;
  }
}
</style>
