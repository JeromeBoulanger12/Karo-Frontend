<template>
  <div class="admin-subscriptions-container">
    <div class="subscriptions-header">
      <h1>{{ t('admin.subscriptions') }}</h1>
      <p class="subtitle">{{ t('admin.subscriptions_subtitle') }}</p>
    </div>

    <div v-if="loading" class="loading">
      {{ t('common.loading') }}
    </div>

    <div v-else class="subscriptions-content">
      <!-- Tiers: price from the tier configurations, users and revenue from the stats -->
      <div class="tiers-overview">
        <h2>{{ t('admin.subscription_tiers') }}</h2>
        <div class="tiers-grid">
          <div v-for="tier in subscriptionTiers" :key="tier.id" class="tier-card">
            <div class="tier-header">
              <h3>{{ tier.name }}</h3>
              <span class="tier-badge" :class="tier.id.toLowerCase()">{{ tier.id }}</span>
            </div>

            <div class="tier-price">
              <span class="price-amount">{{ formatCurrency(tier.price) }}</span>
              <span class="price-period">/{{ t('admin.month') }}</span>
            </div>

            <div class="tier-stats">
              <div class="stat">
                <span class="stat-label">{{ t('admin.users') }}</span>
                <span class="stat-value">{{ tier.userCount }}</span>
              </div>
              <div class="stat">
                <span class="stat-label">{{ t('admin.revenue_monthly') }}</span>
                <span class="stat-value">{{ formatCurrency(tier.monthlyRevenue) }}</span>
              </div>
            </div>

            <button v-if="tier.id !== 'Free'" class="btn btn-edit" @click="editTier">
              <i class="mdi mdi-pencil"></i>
              {{ t('adminSubs.editTier') }}
            </button>
          </div>
        </div>
      </div>

      <!-- Active subscriptions -->
      <div class="active-subscriptions">
        <div class="section-header">
          <h2>{{ t('admin.active_subscriptions') }}</h2>
          <button class="btn btn-primary" @click="openGrant(null)">
            <i class="mdi mdi-gift-outline"></i>
            {{ t('adminSubs.grantAccess') }}
          </button>
          <div class="search-filter">
            <input
              v-model="searchQuery"
              type="text"
              :placeholder="t('admin.search_users')"
              class="search-input"
            />
            <select v-model="filterTier" class="filter-select">
              <option value="">{{ t('admin.all_tiers') }}</option>
              <option value="Free">{{ t('admin.free') }}</option>
              <option value="Pro">{{ t('admin.pro') }}</option>
              <option value="Family">{{ t('admin.family') }}</option>
            </select>
          </div>
        </div>

        <div class="table-container">
          <table class="subscriptions-table">
            <thead>
              <tr>
                <th>{{ t('admin.user') }}</th>
                <th>{{ t('admin.email') }}</th>
                <th>{{ t('admin.tier') }}</th>
                <th>{{ t('adminSubs.source') }}</th>
                <th>{{ t('admin.start_date') }}</th>
                <th>{{ t('admin.renewal_date') }}</th>
                <th>{{ t('admin.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="sub in filteredSubscriptions" :key="sub.id">
                <td>
                  <div class="user-info">
                    <div class="user-avatar" :style="{ backgroundColor: getAvatarColor(sub.userId) }">
                      {{ (sub.displayName || sub.email).charAt(0).toUpperCase() }}
                    </div>
                    <span>{{ sub.displayName || '—' }}</span>
                  </div>
                </td>
                <td>{{ sub.email }}</td>
                <td>
                  <span class="tier-badge" :class="sub.tier.toLowerCase()">
                    {{ sub.tier }}
                  </span>
                </td>
                <td>
                  <span class="status-badge" :class="sourceClass(sub)">{{ sourceLabel(sub) }}</span>
                </td>
                <td>{{ formatDate(sub.startDate) }}</td>
                <td>{{ sub.isPaid ? formatDate(sub.renewalDate) : '—' }}</td>
                <td>
                  <!-- A paid subscription follows Stripe: changing it here would not change what is billed -->
                  <button
                    class="btn-small btn-edit"
                    :disabled="sub.isPaid"
                    :title="sub.isPaid ? t('adminSubs.managedByStripe') : t('admin.edit')"
                    @click="openGrant(sub)"
                  >
                    <i class="mdi mdi-pencil"></i>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Revenue: paid subscriptions only, at the configured prices -->
      <div class="revenue-analytics">
        <h2>{{ t('admin.revenue_analytics') }}</h2>
        <div class="analytics-grid">
          <div class="analytics-card">
            <div class="analytics-label">{{ t('admin.mrr') }}</div>
            <div class="analytics-value">{{ formatCurrency(stats.mrr) }}</div>
            <div class="analytics-info">{{ t('adminSubs.paidOnly') }}</div>
          </div>

          <div class="analytics-card">
            <div class="analytics-label">{{ t('admin.arr') }}</div>
            <div class="analytics-value">{{ formatCurrency(stats.arr) }}</div>
          </div>

          <div class="analytics-card">
            <div class="analytics-label">{{ t('admin.churn_rate') }}</div>
            <div class="analytics-value">{{ stats.churnRate.toFixed(1) }}%</div>
            <div class="analytics-info">{{ t('adminSubs.cancellations', { count: stats.churnedCount }) }}</div>
          </div>

          <div class="analytics-card">
            <div class="analytics-label">{{ t('adminSubs.paidSubscriptions') }}</div>
            <div class="analytics-value">{{ paidCount }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Grant access: the same mechanism as the users page (tier, optional end date) -->
    <div v-if="grant" class="modal-overlay" @click.self="grant = null">
      <div class="modal">
        <div class="modal-header">
          <h2>{{ grant.sub ? (grant.sub.displayName || grant.sub.email) : t('adminSubs.grantAccess') }}</h2>
          <button class="close-btn" @click="grant = null">
            <i class="mdi mdi-close"></i>
          </button>
        </div>

        <div class="modal-body">
          <div v-if="!grant.sub" class="form-group">
            <label>{{ t('admin.user') }}</label>
            <select v-model="grant.userId" class="form-control">
              <option value="">{{ t('adminSubs.chooseUser') }}</option>
              <option v-for="user in grantableUsers" :key="user.id" :value="user.id">
                {{ user.displayName ? `${user.displayName} (${user.email})` : user.email }}
              </option>
            </select>
          </div>

          <div class="form-group">
            <label>{{ t('admin.subscription_tier') }}</label>
            <select v-model="grant.tier" class="form-control">
              <option value="Free">Free</option>
              <option value="Pro">Pro</option>
              <option value="Family">Family</option>
            </select>
          </div>

          <div v-if="grant.tier !== 'Free'" class="form-group">
            <label>{{ t('admin.accessEnd') }}</label>
            <input v-model="grant.endDate" type="date" class="form-control" />
            <small class="hint">{{ t('admin.accessEndHint') }}</small>
          </div>

          <p v-if="grantError" class="modal-error">{{ grantError }}</p>
        </div>

        <div class="modal-footer">
          <button class="btn btn-secondary" @click="grant = null">{{ t('common.cancel') }}</button>
          <button class="btn btn-primary" :disabled="saving || !grant.userId" @click="saveGrant">
            {{ saving ? t('adminSubs.saving') : t('common.save') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { apiUrl } from '../api/client'

interface SubscriptionRow {
  id: string
  userId: string
  email: string
  displayName: string
  tier: string
  status: string
  startDate: string
  renewalDate: string
  isPaid: boolean
  isManualAccess: boolean
  manualAccessUntil: string | null
  billingInterval: string | null
  cancelAtPeriodEnd: boolean
}

interface GrantForm {
  sub: SubscriptionRow | null
  userId: string
  tier: string
  endDate: string
}

const { t } = useI18n()
const router = useRouter()

const loading = ref(true)
const saving = ref(false)
const searchQuery = ref('')
const filterTier = ref('')

const subscriptionTiers = ref<any[]>([])
const subscriptions = ref<SubscriptionRow[]>([])
const users = ref<any[]>([])
const stats = ref({ mrr: 0, arr: 0, churnRate: 0, churnedCount: 0 })

const grant = ref<GrantForm | null>(null)
const grantError = ref('')

const authHeaders = () => ({ 'Authorization': `Bearer ${localStorage.getItem('token')}` })

onMounted(async () => {
  try {
    const [statsResponse, subsResponse, usersResponse] = await Promise.all([
      fetch(apiUrl('/admin/subscriptions/stats'), { headers: authHeaders() }),
      fetch(apiUrl('/admin/subscriptions'), { headers: authHeaders() }),
      fetch(apiUrl('/admin/users'), { headers: authHeaders() })
    ])
    if (statsResponse.ok) stats.value = await statsResponse.json()
    if (subsResponse.ok) subscriptions.value = await subsResponse.json()
    if (usersResponse.ok) users.value = await usersResponse.json()

    // Per tier: price from the tier configuration, users and revenue from the stats
    const breakdown: any[] = Object.values((stats.value as any).tierBreakdown ?? {})
    const breakdownFor = (tier: string) =>
      breakdown.find(b => b.tier === tier) ?? { userCount: 0, monthlyRevenue: 0, monthlyPrice: 0 }

    subscriptionTiers.value = [
      // Free users have no paid subscription row; the backend counts them from the user table
      { id: 'Free', name: t('admin.free'), price: 0, userCount: (stats.value as any).freeUserCount ?? 0, monthlyRevenue: 0 },
      { id: 'Pro', name: 'Pro', price: breakdownFor('Pro').monthlyPrice, userCount: breakdownFor('Pro').userCount, monthlyRevenue: breakdownFor('Pro').monthlyRevenue },
      { id: 'Family', name: t('admin.family'), price: breakdownFor('Family').monthlyPrice, userCount: breakdownFor('Family').userCount, monthlyRevenue: breakdownFor('Family').monthlyRevenue }
    ]
  } catch (error) {
    console.error('Error loading subscription data:', error)
  } finally {
    loading.value = false
  }
})

const filteredSubscriptions = computed(() => {
  const query = searchQuery.value.toLowerCase()
  return subscriptions.value.filter(sub =>
    ((sub.displayName ?? '').toLowerCase().includes(query) || sub.email.toLowerCase().includes(query))
    && (!filterTier.value || sub.tier === filterTier.value))
})

const paidCount = computed(() => subscriptions.value.filter(sub => sub.isPaid).length)

// Users who can get access here: a paying user is managed by Stripe
const grantableUsers = computed(() => {
  const paid = new Set(subscriptions.value.filter(sub => sub.isPaid).map(sub => sub.userId))
  return users.value.filter(user => !paid.has(user.id))
})

const sourceLabel = (sub: SubscriptionRow) => {
  if (sub.isPaid) {
    const interval = sub.billingInterval === 'year' ? t('adminSubs.yearly') : t('adminSubs.monthly')
    return sub.cancelAtPeriodEnd ? `${t('adminSubs.paid')} · ${t('adminSubs.endsAtPeriodEnd')}` : `${t('adminSubs.paid')} · ${interval}`
  }
  if (sub.isManualAccess) {
    return sub.manualAccessUntil ? t('admin.grantedUntil', { date: formatDate(sub.manualAccessUntil) }) : t('admin.grantedNoEnd')
  }
  return t('admin.free')
}

const sourceClass = (sub: SubscriptionRow) => (sub.isPaid ? 'active' : sub.isManualAccess ? 'manual' : 'free')

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format(value ?? 0)

const formatDate = (dateString: string) =>
  new Intl.DateTimeFormat('fr-CA', { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(dateString))

const getAvatarColor = (userId: string): string => {
  const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6']
  return colors[userId.charCodeAt(userId.length - 1) % colors.length]
}

// Tier prices and limits are edited on the tier configurations page
const editTier = () => {
  router.push('/admin/tier-configurations')
}

const openGrant = (sub: SubscriptionRow | null) => {
  grantError.value = ''
  grant.value = {
    sub,
    userId: sub?.userId ?? '',
    tier: sub?.tier ?? 'Pro',
    endDate: sub?.manualAccessUntil ? String(sub.manualAccessUntil).slice(0, 10) : ''
  }
}

// The end of the day is used so the chosen date is included
const saveGrant = async () => {
  const form = grant.value
  if (!form?.userId) return
  saving.value = true
  grantError.value = ''
  const manualAccessUntil = form.tier !== 'Free' && form.endDate ? `${form.endDate}T23:59:59Z` : null
  try {
    const response = await fetch(apiUrl(`/admin/users/${form.userId}/access`), {
      method: 'PUT',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ tier: form.tier, manualAccessUntil })
    })
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      grantError.value = body?.message || t('admin.saveError')
      return
    }

    const updated = await response.json()
    const existing = subscriptions.value.find(sub => sub.userId === form.userId)
    if (existing) {
      existing.tier = form.tier
      existing.isManualAccess = form.tier !== 'Free'
      existing.manualAccessUntil = manualAccessUntil
    } else {
      const user = users.value.find(u => u.id === form.userId)
      subscriptions.value.unshift({
        id: updated.id, userId: form.userId, email: user?.email ?? '', displayName: user?.displayName ?? '',
        tier: form.tier, status: 'Active', startDate: updated.startDate, renewalDate: updated.renewalDate,
        isPaid: false, isManualAccess: form.tier !== 'Free', manualAccessUntil, billingInterval: null, cancelAtPeriodEnd: false
      })
    }
    grant.value = null
  } catch (error) {
    console.error('Error granting access:', error)
    grantError.value = t('admin.saveError')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.admin-subscriptions-container {
  max-width: 1400px;
  margin: 0 auto;
}

.subscriptions-header {
  margin-bottom: 2rem;
}

.subscriptions-header h1 {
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

.subscriptions-content {
  display: flex;
  flex-direction: column;
  gap: 2rem;
}

/* Tiers Overview */
.tiers-overview h2 {
  margin: 0 0 1.5rem;
  font-size: 1.3rem;
  color: #1e293b;
}

.tiers-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 1.5rem;
}

.tier-card {
  background: white;
  border-radius: 8px;
  border: 2px solid #e2e8f0;
  padding: 1.5rem;
  transition: all 0.3s ease;
}

.tier-card:hover {
  border-color: #3b82f6;
  box-shadow: 0 8px 16px rgba(59, 130, 246, 0.1);
}

.tier-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.tier-header h3 {
  margin: 0;
  font-size: 1.2rem;
  color: #1e293b;
}

.tier-badge {
  padding: 0.25rem 0.75rem;
  border-radius: 4px;
  font-size: 0.85rem;
  font-weight: 600;
  text-transform: uppercase;
}

.tier-badge.free {
  background-color: #fef3c7;
  color: #92400e;
}

.tier-badge.pro {
  background-color: #dbeafe;
  color: #1e40af;
}

.tier-badge.family {
  background-color: #d1fae5;
  color: #065f46;
}

.tier-price {
  margin-bottom: 1.5rem;
  padding-bottom: 1.5rem;
  border-bottom: 1px solid #e2e8f0;
}

.price-amount {
  font-size: 2rem;
  font-weight: bold;
  color: #1e293b;
}

.price-period {
  color: #64748b;
  font-size: 0.9rem;
  margin-left: 0.5rem;
}

.tier-features {
  list-style: none;
  margin: 0 0 1.5rem;
  padding: 0;
}

.tier-features li {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
  color: #475569;
  font-size: 0.9rem;
}

.tier-features i {
  color: #10b981;
  font-size: 1.1rem;
}

.tier-stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-bottom: 1.5rem;
  padding-bottom: 1.5rem;
  border-bottom: 1px solid #e2e8f0;
}

.stat {
  text-align: center;
}

.stat-label {
  display: block;
  font-size: 0.85rem;
  color: #64748b;
  margin-bottom: 0.25rem;
}

.stat-value {
  display: block;
  font-size: 1.3rem;
  font-weight: bold;
  color: #1e293b;
}

.btn-edit {
  width: 100%;
  padding: 0.75rem;
  background-color: #3b82f6;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-weight: 500;
  transition: background-color 0.3s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
}

.btn-edit:hover {
  background-color: #2563eb;
}

/* Active Subscriptions */
.active-subscriptions {
  background: white;
  border-radius: 8px;
  padding: 1.5rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
}

.section-header h2 {
  margin: 0;
  font-size: 1.3rem;
  color: #1e293b;
}

.search-filter {
  display: flex;
  gap: 1rem;
}

.search-input,
.filter-select {
  padding: 0.75rem;
  border: 1px solid #cbd5e1;
  border-radius: 4px;
  font-size: 0.9rem;
}

.search-input:focus,
.filter-select:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.table-container {
  overflow-x: auto;
}

.subscriptions-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
}

.subscriptions-table thead {
  background-color: #f8fafc;
}

.subscriptions-table th {
  padding: 1rem;
  text-align: left;
  font-weight: 600;
  color: #475569;
  border-bottom: 2px solid #e2e8f0;
}

.subscriptions-table td {
  padding: 1rem;
  border-bottom: 1px solid #e2e8f0;
  color: #1e293b;
}

.subscriptions-table tbody tr:hover {
  background-color: #f8fafc;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.user-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  font-size: 0.85rem;
}

.status-badge {
  padding: 0.25rem 0.75rem;
  border-radius: 4px;
  font-size: 0.85rem;
  font-weight: 500;
}

.status-badge.active {
  background-color: #dcfce7;
  color: #166534;
}

.status-badge.expired {
  background-color: #fee2e2;
  color: #991b1b;
}

.status-badge.cancelled {
  background-color: #f3f4f6;
  color: #374151;
}

.action-buttons {
  display: flex;
  gap: 0.5rem;
}

.btn-small {
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
  transition: all 0.3s ease;
}

.btn-view {
  background-color: #dbeafe;
  color: #1e40af;
}

.btn-view:hover {
  background-color: #bfdbfe;
}

.btn-edit {
  background-color: #fef3c7;
  color: #92400e;
}

.btn-edit:hover {
  background-color: #fde68a;
}

.btn-cancel {
  background-color: #fee2e2;
  color: #991b1b;
}

.btn-cancel:hover {
  background-color: #fecaca;
}

/* Revenue Analytics */
.revenue-analytics {
  background: white;
  border-radius: 8px;
  padding: 1.5rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.revenue-analytics h2 {
  margin: 0 0 1.5rem;
  font-size: 1.3rem;
  color: #1e293b;
}

.analytics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1.5rem;
}

.analytics-card {
  padding: 1.5rem;
  background-color: #f8fafc;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
}

.analytics-label {
  font-size: 0.85rem;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 0.75rem;
}

.analytics-value {
  font-size: 1.75rem;
  font-weight: bold;
  color: #1e293b;
  margin-bottom: 0.75rem;
}

.analytics-change {
  font-size: 0.9rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.analytics-change.positive {
  color: #10b981;
}

.analytics-change.negative {
  color: #ef4444;
}

.analytics-info {
  font-size: 0.85rem;
  color: #64748b;
  margin-top: 0.75rem;
}

@media (max-width: 768px) {
  .tiers-grid {
    grid-template-columns: 1fr;
  }

  .section-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 1rem;
  }

  .search-filter {
    width: 100%;
    flex-direction: column;
  }

  .search-input,
  .filter-select {
    width: 100%;
  }

  .analytics-grid {
    grid-template-columns: 1fr;
  }
}

/* Modal Styles */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal {
  background: white;
  border-radius: 8px;
  max-width: 500px;
  width: 90%;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px;
  border-bottom: 1px solid #e5e7eb;
}

.modal-header h2 {
  margin: 0;
  font-size: 1.5rem;
  color: #1e293b;
}

.close-btn {
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  color: #64748b;
}

.close-btn:hover {
  color: #1e293b;
}

.modal-body {
  padding: 20px;
}

.form-group {
  margin-bottom: 15px;
}

.form-group label {
  display: block;
  font-size: 0.875rem;
  font-weight: 500;
  color: #1e293b;
  margin-bottom: 5px;
}

.form-control {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 4px;
  font-size: 0.875rem;
  font-family: inherit;
}

.form-control:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 20px;
  border-top: 1px solid #e5e7eb;
}

.btn {
  padding: 8px 16px;
  border: none;
  border-radius: 4px;
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn-primary {
  background: #3b82f6;
  color: white;
}

.btn-primary:hover {
  background: #2563eb;
}

.btn-secondary {
  background: #e5e7eb;
  color: #1e293b;
}

.btn-secondary:hover {
  background: #d1d5db;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
  gap: 10px;
}

/* Where a subscription comes from: Stripe, an admin grant, or the free plan */
.status-badge.manual {
  background-color: #fef3c7;
  color: #92400e;
}

.status-badge.free {
  background-color: #f1f5f9;
  color: #475569;
}

.btn-small:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.hint {
  display: block;
  margin-top: 0.35rem;
  color: #64748b;
  font-size: 0.8rem;
}

.modal-error {
  margin-top: 0.75rem;
  color: #b91c1c;
  font-size: 0.9rem;
}
</style>
