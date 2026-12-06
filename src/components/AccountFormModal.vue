<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { accountTypeKey, isCreditAccount } from '../utils/accounts'
import type { DebtTermsForm } from '../api/accounts'

interface Account {
  id?: string
  name: string
  type: string
  currency: string
  debt?: DebtTermsForm
  ownerUserId?: string | null
  // Joint account: the household members the owner shares it with
  coHolderUserIds?: string[]
}

// A member of the household the owner can share an account with
interface Member {
  id: string
  name: string
}

// Starting values for a new card. Payments are made by hand from the debt envelope, so the
// payment frequency is not asked; the backend still needs a value, so it is fixed here.
const defaultDebtTerms = (): DebtTermsForm => ({
  rateType: 'Variable',
  compoundingFrequency: 'Monthly',
  paymentFrequency: 'Monthly'
})

const props = withDefaults(defineProps<{
  isOpen: boolean
  submitError?: string
  account?: Account | null
  // The other members of the household, and whether the user's plan lets them share an account (Household)
  members?: Member[]
  canShare?: boolean
  currentUserId?: string
}>(), {
  isOpen: false,
  submitError: '',
  account: null,
  members: () => [],
  canShare: false,
  currentUserId: ''
})

const emit = defineEmits<{
  close: []
  save: [account: Account]
  delete: []
}>()

const { t } = useI18n()

const formData = ref<Account>({
  name: props.account?.name || '',
  type: props.account?.type || 'checking',
  currency: props.account?.currency || 'CAD',
  debt: props.account?.debt || defaultDebtTerms()
})

// Watch for changes to account prop to update form data
watch(() => props.account, (newAccount) => {
  if (newAccount) {
    formData.value = {
      id: newAccount.id,
      name: newAccount.name || '',
      type: newAccount.type || 'checking',
      currency: newAccount.currency || 'CAD',
      debt: newAccount.debt || defaultDebtTerms()
    }
  } else {
    // Reset form for new account
    formData.value = {
      name: '',
      type: 'checking',
      currency: 'CAD',
      debt: defaultDebtTerms()
    }
  }
}, { deep: true, immediate: true })

// Debt terms are asked only for credit cards
const isCredit = computed(() => isCreditAccount(formData.value.type))


const isEditing = computed(() => !!props.account?.id)

// ---------- Joint account ----------
// Only the owner shares an account (a new account is the user's). An account with no recorded owner cannot be shared.
const isOwner = computed(() => !isEditing.value || (!!props.account?.ownerUserId && props.account.ownerUserId === props.currentUserId))
// A co-holder: the account is someone else's, shared with the user. They manage it but do not delete it.
const isCoHolder = computed(() => isEditing.value && !!props.account?.ownerUserId && props.account.ownerUserId !== props.currentUserId)
const ownerName = computed(() => props.members.find(m => m.id === props.account?.ownerUserId)?.name ?? '')

const jointChoice = ref<string[]>([])
const isJoint = ref(false)
watch(() => [props.account, props.isOpen], () => {
  jointChoice.value = [...(props.account?.coHolderUserIds ?? [])]
  isJoint.value = jointChoice.value.length > 0
}, { immediate: true })

// Shown to the owner when there is someone to share with; also without the plan if the account is already joint,
// so it can be made personal again
const showJoint = computed(() =>
  isOwner.value && props.members.length > 0 && (props.canShare || (props.account?.coHolderUserIds?.length ?? 0) > 0))

const toggleMember = (id: string) => {
  jointChoice.value = jointChoice.value.includes(id)
    ? jointChoice.value.filter(m => m !== id)
    : [...jointChoice.value, id]
}

// Deleting is two steps: the warning only appears once the user asks for it
const confirmingDelete = ref(false)

const validationError = ref<string>('')

const handleSubmit = () => {
  validationError.value = ''

  // Validate required fields
  if (!formData.value.name || !formData.value.name.trim()) {
    validationError.value = t('accountForm.form.nameRequired')
    return
  }

  if (!formData.value.type) {
    validationError.value = t('accountForm.form.typeRequired')
    return
  }

  if (isCredit.value) {
    const debt = formData.value.debt
    // v-model.number leaves an empty field as '' rather than a number
    const isMissing = (value: unknown) => value === undefined || value === null || value === ''
    if (isMissing(debt?.interestRate) || Number(debt?.interestRate) < 0) {
      validationError.value = t('debtTerms.errors.interestRequired')
      return
    }
    // The minimum payment is optional: left empty it is saved as 0
    if (!isMissing(debt?.minimumPayment) && Number(debt?.minimumPayment) < 0) {
      validationError.value = t('debtTerms.errors.minimumNegative')
      return
    }
  }

  if (showJoint.value && isJoint.value && jointChoice.value.length === 0) {
    validationError.value = t('jointAccount.chooseMember')
    return
  }

  emit('save', {
    ...formData.value,
    // Only when the owner could change it: undefined leaves the sharing as it is
    coHolderUserIds: showJoint.value ? (isJoint.value ? jointChoice.value : []) : undefined
  })
}

const handleClose = () => {
  emit('close')
  confirmingDelete.value = false
  formData.value = {
    name: '',
    type: 'checking',
    currency: 'CAD',
    debt: defaultDebtTerms()
  }
}

// Labels come from the translations (enums.accountTypes), so they follow the user's language
const accountTypes = [
  { value: 'checking' },
  { value: 'savings' },
  { value: 'credit' },
  { value: 'investment' }
]

const currencies = [
  { value: 'CAD', label: 'CAD ($)' },
  { value: 'USD', label: 'USD ($)' },
  { value: 'EUR', label: 'EUR (€)' }
]
</script>

<template>
  <div v-if="isOpen" class="modal-overlay" v-overlay-close="handleClose">
    <div class="modal" @click.stop>
      <div class="modal-header">
        <h2>{{ isEditing ? t('accountForm.form.editTitle') : t('accountForm.form.addTitle') }}</h2>
        <button class="modal-close" @click="handleClose">
          <i class="mdi mdi-close"></i>
        </button>
      </div>

      <div class="modal-body">
        <div v-if="validationError" class="error-message">
          {{ validationError }}
        </div>

        <div class="form-group">
          <label>{{ t('accounts.name') }}</label>
          <input v-model="formData.name" type="text" :placeholder="isEditing ? formData.name : t('accountForm.form.namePlaceholder')" />
        </div>

        <div class="form-group">
          <label>{{ t('accounts.type') }}</label>
          <select v-model="formData.type">
            <option v-if="!accountTypes.find(t => t.value === formData.type) && formData.type" :value="formData.type">
              {{ formData.type }}
            </option>
            <option v-for="type in accountTypes" :key="type.value" :value="type.value">
              {{ t(`enums.accountTypes.${accountTypeKey(type.value)}`) }}
            </option>
          </select>
        </div>

        <div class="form-group">
          <label>{{ t('accounts.currency') }}</label>
          <select v-model="formData.currency">
            <option v-if="!currencies.find(c => c.value === formData.currency) && formData.currency" :value="formData.currency">
              {{ formData.currency }}
            </option>
            <option v-for="curr in currencies" :key="curr.value" :value="curr.value">
              {{ curr.label }}
            </option>
          </select>
        </div>

        <template v-if="isCredit && formData.debt">
          <h3 class="debt-title">{{ t('debtTerms.title') }}</h3>

          <div class="form-group">
            <label>{{ t('debtTerms.interestRate') }}</label>
            <input v-model.number="formData.debt.interestRate" type="number" min="0" step="0.01" :placeholder="t('debtTerms.interestRatePlaceholder')" />
          </div>

          <div class="form-group">
            <label>{{ t('debtTerms.rateType') }}</label>
            <select v-model="formData.debt.rateType">
              <option value="Variable">{{ t('debtTerms.rateTypes.Variable') }}</option>
              <option value="Fixed">{{ t('debtTerms.rateTypes.Fixed') }}</option>
            </select>
          </div>

          <div class="form-group">
            <label>{{ t('debtTerms.compounding') }}</label>
            <select v-model="formData.debt.compoundingFrequency">
              <option value="Daily">{{ t('debtTerms.compoundings.Daily') }}</option>
              <option value="Monthly">{{ t('debtTerms.compoundings.Monthly') }}</option>
              <option value="Annually">{{ t('debtTerms.compoundings.Annually') }}</option>
            </select>
          </div>

          <div class="form-group">
            <label>{{ t('debtTerms.minimumPayment') }}</label>
            <input v-model.number="formData.debt.minimumPayment" type="number" min="0" step="0.01" :placeholder="t('debtTerms.minimumPaymentPlaceholder')" />
          </div>

          <div class="form-group">
            <label>{{ t('debtTerms.creditLimit') }}</label>
            <input v-model.number="formData.debt.creditLimit" type="number" min="0" step="0.01" :placeholder="t('debtTerms.creditLimitPlaceholder')" />
          </div>
        </template>

        <!-- Joint account: the owner shares it with household members, who then manage it too -->
        <div v-if="showJoint" class="joint-panel">
          <label class="joint-check">
            <input v-model="isJoint" type="checkbox" />
            <span>
              <strong>{{ t('jointAccount.checkbox') }}</strong>
              <small>{{ t('jointAccount.hint') }}</small>
            </span>
          </label>
          <div v-if="isJoint" class="joint-members">
            <label v-for="member in members" :key="member.id" class="joint-member">
              <input type="checkbox" :checked="jointChoice.includes(member.id)" @change="toggleMember(member.id)" />
              <span>{{ member.name }}</span>
            </label>
          </div>
        </div>

        <!-- A co-holder: the account belongs to someone else -->
        <p v-if="isCoHolder" class="joint-note">
          <i class="mdi mdi-account-multiple"></i>
          {{ ownerName ? t('jointAccount.sharedBy', { name: ownerName }) : t('jointAccount.sharedByOwner') }}
        </p>
      </div>

        <p v-if="submitError" class="error-text">{{ submitError }}</p>

      <div v-if="isEditing && !isCoHolder" class="delete-zone">
        <button v-if="!confirmingDelete" class="btn-danger" @click="confirmingDelete = true">
          {{ t('entityDelete.delete') }}
        </button>
        <template v-else>
          <p class="delete-warning">{{ t('entityDelete.confirmAccount') }}</p>
          <div class="delete-actions">
            <button class="btn-danger" @click="emit('delete')">{{ t('entityDelete.confirmButton') }}</button>
            <button class="btn-secondary" @click="confirmingDelete = false">{{ t('common.cancel') }}</button>
          </div>
        </template>
      </div>

      <div class="modal-footer">
        <button class="btn-secondary" @click="handleClose">{{ t('common.cancel') }}</button>
        <button class="btn-primary" @click="handleSubmit">{{ t('common.save') }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Shell, header, footer, buttons and fields come from styles/modal.css */
.modal-overlay > .modal {
  max-width: 500px;
}


.form-group {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}

.form-group label {
  font-weight: var(--font-weight-semibold);
  color: var(--text-primary);
  font-size: var(--font-size-sm);
}

.debt-title {
  margin: 0;
  font-size: var(--font-size-base);
  color: var(--text-primary);
}

.joint-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  padding: var(--space-md);
  border: 1px dashed var(--border);
  border-radius: var(--radius-lg);
  background: var(--neutral-50);
}

.joint-check {
  display: flex;
  align-items: flex-start;
  gap: var(--space-sm);
  cursor: pointer;
}

.joint-check input,
.joint-member input {
  margin-top: 0.2rem;
}

.joint-check span {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.joint-check small {
  color: var(--text-muted);
  font-size: 0.8rem;
}

.joint-members {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding-left: 1.6rem;
}

.joint-member {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  cursor: pointer;
}

.joint-note {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  margin: 0;
  padding: var(--space-sm) var(--space-md);
  border-radius: var(--radius-lg);
  background: var(--primary-soft);
  color: #1e3a8a;
  font-size: 0.875rem;
}

.delete-zone {
  padding: var(--space-md) var(--space-lg);
  border-top: 1px solid var(--border);
}

.delete-warning {
  margin: 0 0 var(--space-sm);
  color: var(--text-muted);
  font-size: 0.9rem;
}

.delete-actions {
  display: flex;
  gap: var(--space-md);
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.error-text {
  margin: 0;
  color: var(--danger);
  font-size: 0.875rem;
}
</style>
