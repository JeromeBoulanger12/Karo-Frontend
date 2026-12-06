<template>
  <div class="page-container">
    <div class="admin-header page-header">
      <h1>{{ t('admin.tier_configurations') }}</h1>
      <p class="subtitle">{{ t('admin.tier_configurations_subtitle') }}</p>
    </div>

    <div class="admin-section">
      <div class="section-header">
        <h2>{{ t('admin.manage_pricing_limits') }}</h2>
        <button class="btn btn-primary" @click="showCreateModal = true">
          <i class="fas fa-plus"></i> {{ t('admin.new_tier') }}
        </button>
      </div>

      <p v-if="error" class="error-banner">{{ error }}</p>

      <div v-if="loading" class="loading">
        <i class="fas fa-spinner fa-spin"></i> {{ t('common.loading') }}...
      </div>

      <div v-else-if="tiers.length === 0" class="empty-state">
        <p>{{ t('admin.no_tier_configurations') }}</p>
      </div>

      <div v-else class="tiers-grid">
        <div v-for="tier in tiers" :key="tier.id" class="tier-card">
          <div class="tier-header">
            <h3>{{ planName(tier, locale) }} <small class="tier-key" :title="t('admin.tier_key_hint')">{{ t('admin.tier_key', { key: tier.tier }) }}</small></h3>
            <span class="badge" :class="{ 'badge-active': tier.isActive, 'badge-inactive': !tier.isActive }">
              {{ tier.isActive ? t('common.active') : t('common.inactive') }}
            </span>
          </div>

          <div class="tier-content">
            <div class="identity-section">
              <h4>{{ t('admin.plan_identity') }}</h4>
              <div class="form-row">
                <div class="form-group">
                  <label>{{ t('admin.name_fr') }}</label>
                  <input v-model.trim="tier.nameFr" type="text" maxlength="50" :disabled="editingId !== tier.id" class="form-control" />
                </div>
                <div class="form-group">
                  <label>{{ t('admin.name_en') }}</label>
                  <input v-model.trim="tier.nameEn" type="text" maxlength="50" :disabled="editingId !== tier.id" class="form-control" />
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>{{ t('admin.sort_order') }}</label>
                  <input v-model.number="tier.sortOrder" type="number" :disabled="editingId !== tier.id" class="form-control" />
                </div>
                <label class="inline-check">
                  <input v-model="tier.isFeatured" type="checkbox" :disabled="editingId !== tier.id" />
                  <span>{{ t('admin.featured') }}</span>
                </label>
              </div>
            </div>

            <div class="pricing-section">
              <h4>{{ t('admin.pricing') }}</h4>
              <div class="form-group">
                <label>{{ t('admin.monthly_price') }}</label>
                <input
                  v-model.number="tier.monthlyPrice"
                  type="number"
                  step="0.01"
                  :disabled="editingId !== tier.id"
                  class="form-control"
                />
              </div>
              <div class="form-group">
                <label>{{ t('admin.annual_price') }}</label>
                <input
                  v-model.number="tier.annualPrice"
                  type="number"
                  step="0.01"
                  :disabled="editingId !== tier.id"
                  class="form-control"
                />
              </div>
              <template v-if="tier.tier !== FREE_TIER">
                <div class="form-group">
                  <label>{{ t('billing.stripeMonthlyPriceId') }}</label>
                  <input
                    v-model.trim="tier.stripeMonthlyPriceId"
                    type="text"
                    placeholder="price_..."
                    :disabled="editingId !== tier.id"
                    class="form-control"
                  />
                </div>
                <div class="form-group">
                  <label>{{ t('billing.stripeAnnualPriceId') }}</label>
                  <input
                    v-model.trim="tier.stripeAnnualPriceId"
                    type="text"
                    placeholder="price_..."
                    :disabled="editingId !== tier.id"
                    class="form-control"
                  />
                </div>
                <small>{{ t('billing.stripePricesHint') }}</small>
              </template>
            </div>

            <div class="limits-section">
              <h4>{{ t('admin.limits_unlimited') }}</h4>
              <div class="form-group">
                <label>{{ t('admin.max_accounts') }}</label>
                <input
                  v-model.number="tier.maxAccounts"
                  type="number"
                  :disabled="editingId !== tier.id"
                  class="form-control"
                />
              </div>
              <div class="form-group">
                <label>{{ t('admin.max_envelopes') }}</label>
                <input
                  v-model.number="tier.maxEnvelopes"
                  type="number"
                  :disabled="editingId !== tier.id"
                  class="form-control"
                />
              </div>
              <div class="form-group">
                <label>{{ t('admin.max_paycheck_jobs') }}</label>
                <input
                  v-model.number="tier.maxPaycheckJobs"
                  type="number"
                  :disabled="editingId !== tier.id"
                  class="form-control"
                />
              </div>
            </div>

            <div class="features-section">
              <h4>{{ t('admin.plan_options') }}</h4>
              <div class="checkbox-group">
                <label v-for="feature in PLAN_FEATURES" :key="feature">
                  <input
                    v-model="tier.features"
                    :value="feature"
                    type="checkbox"
                    :disabled="editingId !== tier.id"
                  />
                  <span>
                    {{ t(`admin.tierFeatures.${feature}`) }}
                    <small class="feature-hint">{{ t(`admin.tierFeatures.${feature}_hint`) }}</small>
                  </span>
                </label>
              </div>
              <div v-if="tier.features.includes('Members')" class="form-group member-tier">
                <label>{{ t('admin.max_members') }}</label>
                <input v-model.number="tier.maxMembers" type="number" min="0" :disabled="editingId !== tier.id" class="form-control" />
                <small class="feature-hint">{{ membersHint(tier.maxMembers) }}</small>
              </div>
              <div v-if="tier.features.includes('Members')" class="form-group member-tier">
                <label>{{ t('admin.member_tier') }}</label>
                <select v-model="tier.memberTier" :disabled="editingId !== tier.id" class="form-control">
                  <option :value="null">{{ t('admin.member_tier_none') }}</option>
                  <option v-for="other in tiers.filter(p => p.tier !== tier.tier)" :key="other.tier" :value="other.tier">
                    {{ planName(other, locale) }}
                  </option>
                </select>
                <small class="feature-hint">{{ t('admin.member_tier_hint') }}</small>
              </div>
            </div>

            <div class="description-section">
              <h4>{{ t('admin.description') }}</h4>
              <textarea
                v-model="tier.description"
                :disabled="editingId !== tier.id"
                class="form-control"
                rows="2"
              ></textarea>
            </div>
          </div>

          <div class="tier-actions">
            <button
              v-if="editingId !== tier.id"
              class="btn btn-sm btn-secondary"
              @click="startEdit(tier)"
            >
              <i class="fas fa-edit"></i> {{ t('common.edit') }}
            </button>
            <button
              v-else
              class="btn btn-sm btn-success"
              @click="saveEdit(tier)"
            >
              <i class="fas fa-check"></i> {{ t('common.save') }}
            </button>
            <button
              v-if="editingId === tier.id"
              class="btn btn-sm btn-secondary"
              @click="cancelEdit"
            >
              <i class="fas fa-times"></i> {{ t('common.cancel') }}
            </button>
            <template v-if="tier.tier !== FREE_TIER && editingId !== tier.id">
              <button v-if="tier.isActive" class="btn btn-sm btn-danger" @click="setActive(tier, false)">
                <i class="fas fa-trash"></i> {{ t('admin.deactivate') }}
              </button>
              <button v-else class="btn btn-sm btn-success" @click="setActive(tier, true)">
                <i class="fas fa-check"></i> {{ t('admin.activate') }}
              </button>
            </template>
          </div>
        </div>
      </div>
    </div>

    <!-- Create New Tier Modal -->
    <div v-if="showCreateModal" class="modal-overlay" v-overlay-close="() => (showCreateModal = false)">
      <div class="modal">
        <div class="modal-header">
          <h2>{{ t('admin.new_tier') }}</h2>
          <button @click="showCreateModal = false" class="close-btn">
            <i class="fas fa-times"></i>
          </button>
        </div>

        <div class="modal-body">
          <p v-if="error" class="error-banner">{{ error }}</p>

          <div class="form-group">
            <label>{{ t('admin.plan_key') }}</label>
            <input v-model.trim="newTier.tier" type="text" maxlength="30" class="form-control" />
            <small class="feature-hint">{{ t('admin.plan_key_hint') }}</small>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>{{ t('admin.name_fr') }}</label>
              <input v-model.trim="newTier.nameFr" type="text" maxlength="50" class="form-control" />
            </div>
            <div class="form-group">
              <label>{{ t('admin.name_en') }}</label>
              <input v-model.trim="newTier.nameEn" type="text" maxlength="50" class="form-control" />
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>{{ t('admin.sort_order') }}</label>
              <input v-model.number="newTier.sortOrder" type="number" class="form-control" />
            </div>
            <label class="inline-check">
              <input v-model="newTier.isFeatured" type="checkbox" />
              <span>{{ t('admin.featured') }}</span>
            </label>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>{{ t('admin.monthly_price') }}</label>
              <input v-model.number="newTier.monthlyPrice" type="number" step="0.01" class="form-control" />
            </div>
            <div class="form-group">
              <label>{{ t('admin.annual_price') }}</label>
              <input v-model.number="newTier.annualPrice" type="number" step="0.01" class="form-control" />
            </div>
          </div>

          <div class="form-group">
            <label>{{ t('admin.description') }}</label>
            <textarea v-model="newTier.description" class="form-control" rows="2"></textarea>
          </div>

          <h3>{{ t('admin.limits_unlimited') }}</h3>
          <div class="form-row">
            <div class="form-group">
              <label>{{ t('admin.max_accounts') }}</label>
              <input v-model.number="newTier.maxAccounts" type="number" class="form-control" />
            </div>
            <div class="form-group">
              <label>{{ t('admin.max_envelopes') }}</label>
              <input v-model.number="newTier.maxEnvelopes" type="number" class="form-control" />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>{{ t('admin.max_paycheck_jobs') }}</label>
              <input v-model.number="newTier.maxPaycheckJobs" type="number" class="form-control" />
            </div>
          </div>

          <h3>{{ t('admin.plan_options') }}</h3>
          <div class="checkbox-group">
            <label v-for="feature in PLAN_FEATURES" :key="feature">
              <input v-model="newTier.features" :value="feature" type="checkbox" />
              <span>
                {{ t(`admin.tierFeatures.${feature}`) }}
                <small class="feature-hint">{{ t(`admin.tierFeatures.${feature}_hint`) }}</small>
              </span>
            </label>
          </div>
          <div v-if="newTier.features.includes('Members')" class="form-group member-tier">
            <label>{{ t('admin.max_members') }}</label>
            <input v-model.number="newTier.maxMembers" type="number" min="0" class="form-control" />
            <small class="feature-hint">{{ membersHint(newTier.maxMembers) }}</small>
          </div>
          <div v-if="newTier.features.includes('Members')" class="form-group member-tier">
            <label>{{ t('admin.member_tier') }}</label>
            <select v-model="newTier.memberTier" class="form-control">
              <option :value="null">{{ t('admin.member_tier_none') }}</option>
              <option v-for="other in tiers" :key="other.tier" :value="other.tier">{{ planName(other, locale) }}</option>
            </select>
            <small class="feature-hint">{{ t('admin.member_tier_hint') }}</small>
          </div>
        </div>

        <div class="modal-footer">
          <button class="btn btn-secondary" @click="showCreateModal = false">{{ t('common.cancel') }}</button>
          <button class="btn btn-primary" @click="createTier">{{ t('admin.new_tier') }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { apiUrl } from '../api/client'
import { FREE_TIER, PLAN_FEATURES, planName } from '../utils/plans'

const { t, locale } = useI18n()

// A plan as the admin sees it: every field of the tier configuration
interface SubscriptionTier {
  id: string
  tier: string
  nameFr: string
  nameEn: string
  sortOrder: number
  isFeatured: boolean
  monthlyPrice: number
  annualPrice: number
  stripeMonthlyPriceId: string | null
  stripeAnnualPriceId: string | null
  maxAccounts: number
  maxEnvelopes: number
  maxPaycheckJobs: number
  features: string[]
  memberTier: string | null
  // Members besides the owner on a plan with members (0 = no limit)
  maxMembers: number
  description: string
  isActive: boolean
  updatedAt: string
}

const tiers = ref<SubscriptionTier[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const editingId = ref<string | null>(null)
const showCreateModal = ref(false)
const originalTier = ref<SubscriptionTier | null>(null)

const emptyTier = () => ({
  tier: '',
  nameFr: '',
  nameEn: '',
  sortOrder: 10,
  isFeatured: false,
  monthlyPrice: 0,
  annualPrice: 0,
  maxAccounts: 0,
  maxEnvelopes: 0,
  maxPaycheckJobs: 0,
  features: [] as string[],
  memberTier: null as string | null,
  maxMembers: 1,
  description: ''
})

const newTier = ref(emptyTier())

// What the members limit means, in people: 1 member = the owner and one partner
const membersHint = (members: number | null | undefined) =>
  !members ? t('admin.max_members_unlimited') : t('admin.max_members_people', { people: members + 1, members }, members)

const authHeaders = (json = false): Record<string, string> => ({
  Authorization: `Bearer ${localStorage.getItem('token')}`,
  ...(json ? { 'Content-Type': 'application/json' } : {})
})

// The server answers { error } on a refused change
const failure = async (response: Response) => {
  const body = await response.json().catch(() => null)
  error.value = t('admin.plan_save_failed', { error: body?.error ?? response.statusText })
}

const byRank = (a: SubscriptionTier, b: SubscriptionTier) => a.sortOrder - b.sortOrder

// Lowest rank first, the inactive plans too (an admin can put one back on sale)
const loadTiers = async () => {
  const response = await fetch(apiUrl('/admin/subscription-tier-configurations?includeInactive=true'), { headers: authHeaders() })
  if (response.ok) tiers.value = await response.json()
}

onMounted(async () => {
  loading.value = true
  try {
    await loadTiers()

    // If no tiers found, initialize defaults
    if (tiers.value.length === 0) {
      const initResponse = await fetch(apiUrl('/admin/subscription-tier-configurations/initialize'), {
        method: 'POST',
        headers: authHeaders()
      })
      if (initResponse.ok) await loadTiers()
    }
  } catch (err) {
    console.error('Error loading tier configurations:', err)
  } finally {
    loading.value = false
  }
})

const startEdit = (tier: SubscriptionTier) => {
  originalTier.value = JSON.parse(JSON.stringify(tier))
  editingId.value = tier.id
  error.value = null
}

const cancelEdit = () => {
  if (originalTier.value && editingId.value) {
    const index = tiers.value.findIndex(t => t.id === editingId.value)
    if (index !== -1) {
      tiers.value[index] = JSON.parse(JSON.stringify(originalTier.value))
    }
  }
  editingId.value = null
  originalTier.value = null
}

const saveEdit = async (tier: SubscriptionTier) => {
  error.value = null
  try {
    const response = await fetch(apiUrl(`/admin/subscription-tier-configurations/${tier.tier}`), {
      method: 'PUT',
      headers: authHeaders(true),
      body: JSON.stringify({
        nameFr: tier.nameFr,
        nameEn: tier.nameEn,
        sortOrder: tier.sortOrder,
        isFeatured: tier.isFeatured,
        description: tier.description,
        monthlyPrice: tier.monthlyPrice,
        annualPrice: tier.annualPrice,
        // Blank clears a price or the member plan (the backend reads null as unchanged)
        stripeMonthlyPriceId: tier.stripeMonthlyPriceId ?? '',
        stripeAnnualPriceId: tier.stripeAnnualPriceId ?? '',
        maxAccounts: tier.maxAccounts,
        maxEnvelopes: tier.maxEnvelopes,
        maxPaycheckJobs: tier.maxPaycheckJobs,
        features: tier.features,
        memberTier: tier.memberTier ?? '',
        maxMembers: tier.maxMembers ?? 0
      })
    })

    if (response.ok) {
      const saved: SubscriptionTier = await response.json()
      const index = tiers.value.findIndex(t => t.id === saved.id)
      if (index !== -1) tiers.value[index] = saved
      tiers.value.sort(byRank)
      editingId.value = null
      originalTier.value = null
    } else {
      await failure(response)
    }
  } catch (err) {
    console.error('Error updating tier configuration:', err)
    error.value = t('admin.plan_save_failed', { error: String(err) })
  }
}

const createTier = async () => {
  error.value = null
  try {
    const response = await fetch(apiUrl('/admin/subscription-tier-configurations'), {
      method: 'POST',
      headers: authHeaders(true),
      body: JSON.stringify(newTier.value)
    })

    if (response.ok) {
      tiers.value.push(await response.json())
      tiers.value.sort(byRank)
      showCreateModal.value = false
      newTier.value = emptyTier()
    } else {
      await failure(response)
    }
  } catch (err) {
    console.error('Error creating tier:', err)
    error.value = t('admin.plan_save_failed', { error: String(err) })
  }
}

// Off sale, or back on sale: the subscribers of an inactive plan keep it
const setActive = async (tier: SubscriptionTier, active: boolean) => {
  if (!active && !confirm(`${t('admin.deactivate')} : ${planName(tier, locale.value)} ?`)) return
  error.value = null
  try {
    const response = await fetch(apiUrl(`/admin/subscription-tier-configurations/${tier.tier}`), {
      method: 'PUT',
      headers: authHeaders(true),
      body: JSON.stringify({ isActive: active })
    })
    if (response.ok) {
      tier.isActive = active
    } else {
      await failure(response)
    }
  } catch (err) {
    console.error('Error changing tier state:', err)
    error.value = t('admin.plan_save_failed', { error: String(err) })
  }
}
</script>

<style scoped>
/* Page band, cards, tables, fields and buttons come from styles/pages.css */
.page-container {
  padding: 20px;
}

.admin-section {
  background: white;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 15px;
  border-bottom: 1px solid #e5e5e5;
}

.section-header h2 {
  margin: 0;
  font-size: 1.5rem;
  color: #333;
}

.tiers-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(400px, 1fr));
  gap: 20px;
  margin-top: 20px;
}

.tier-card {
  border: 1px solid #e5e5e5;
  border-radius: 8px;
  padding: 15px;
  background: #fafafa;
  transition: box-shadow 0.3s;
}

.tier-card:hover {
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
}

.tier-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 15px;
  padding-bottom: 10px;
  border-bottom: 2px solid #007bff;
}

.tier-header h3 {
  margin: 0;
  font-size: 1.25rem;
  color: #333;
}

.badge {
  padding: 4px 12px;
  border-radius: 20px;
  font-size: 0.85rem;
  font-weight: 500;
}

.badge-active {
  background: #d4edda;
  color: #155724;
}

.badge-inactive {
  background: #f8d7da;
  color: #721c24;
}

.tier-content {
  margin-bottom: 15px;
}

.identity-section,
.pricing-section,
.limits-section,
.features-section,
.description-section {
  margin-bottom: 15px;
}

.identity-section h4,
.pricing-section h4,
.limits-section h4,
.features-section h4,
.description-section h4 {
  margin: 10px 0 5px 0;
  color: #333;
  font-size: 0.95rem;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.form-group {
  margin-bottom: 10px;
}

.form-control {
  width: 100%;
  padding: 6px 8px;
  font-size: 0.9rem;
  border: 1px solid #ddd;
  border-radius: 4px;
}

.form-control:disabled {
  background: #f5f5f5;
  cursor: not-allowed;
}

.checkbox-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.checkbox-group label {
  display: flex;
  align-items: flex-start;
  font-size: 0.9rem;
  cursor: pointer;
  margin: 0;
}

.checkbox-group input[type="checkbox"] {
  margin: 3px 8px 0 0;
  cursor: pointer;
}

.tier-key {
  margin-left: 0.35rem;
  font-size: 0.75rem;
  font-weight: 500;
  color: #64748b;
}

.inline-check {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
  margin-top: 1.4rem;
}

.member-tier {
  margin-top: 12px;
}

.error-banner {
  margin: 0 0 12px;
  padding: 8px 12px;
  border-radius: 6px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
}

.feature-hint {
  display: block;
  color: #64748b;
  font-size: 0.8rem;
  line-height: 1.35;
}

.tier-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 10px;
  border-top: 1px solid #ddd;
}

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
  max-width: 600px;
  width: 90%;
  max-height: 90vh;
  overflow-y: auto;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px;
  border-bottom: 1px solid #e5e5e5;
}

.modal-header h2 {
  margin: 0;
  font-size: 1.5rem;
}

.close-btn {
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  color: #666;
}

.modal-body {
  padding: 20px;
}

.modal-body h3 {
  font-size: 1rem;
  margin-top: 20px;
  margin-bottom: 10px;
  color: #333;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 20px;
  border-top: 1px solid #e5e5e5;
}

.loading,

.loading i {
  margin-right: 10px;
}
</style>
