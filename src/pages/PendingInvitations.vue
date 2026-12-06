<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import KButton from '../components/KButton.vue'
import { householdsAPI, type PendingInvitationForUser } from '../api/households'

const { t, locale } = useI18n()

const invitations = ref<PendingInvitationForUser[]>([])
const loading = ref(true)
const busyId = ref<string | null>(null)
const error = ref<string | null>(null)
const notice = ref<string | null>(null)

const inviterOf = (invitation: PendingInvitationForUser) => invitation.invitedByName || invitation.invitedByEmail
const formatDate = (value: string) => new Date(value).toLocaleDateString(locale.value)

const loadInvitations = async () => {
  loading.value = true
  error.value = null
  try {
    invitations.value = await householdsAPI.getPendingInvitations()
  } catch (err) {
    console.error('Error loading invitations:', err)
    error.value = t('invitations.pending.loadFailed')
  } finally {
    loading.value = false
  }
}

const acceptInvitation = async (invitation: PendingInvitationForUser) => {
  if (!confirm(t('invitations.pending.acceptConfirm', { name: inviterOf(invitation) }))) return
  busyId.value = invitation.id
  error.value = null
  try {
    const result = await householdsAPI.acceptInvitation(invitation.id)
    if (result.householdId) localStorage.setItem('householdId', result.householdId)
    // A full reload: the household, the plan badge and the features all change with the new household
    window.location.assign(`${import.meta.env.BASE_URL}dashboard`)
  } catch (err) {
    console.error('Error accepting invitation:', err)
    error.value = t('invitations.pending.acceptFailed')
    busyId.value = null
  }
}

const declineInvitation = async (invitation: PendingInvitationForUser) => {
  if (!confirm(t('invitations.pending.declineConfirm', { name: inviterOf(invitation) }))) return
  busyId.value = invitation.id
  error.value = null
  try {
    await householdsAPI.declineInvitation(invitation.id)
    invitations.value = invitations.value.filter(i => i.id !== invitation.id)
    notice.value = t('invitations.pending.declined')
  } catch (err) {
    console.error('Error declining invitation:', err)
    error.value = t('invitations.pending.declineFailed')
  } finally {
    busyId.value = null
  }
}

onMounted(loadInvitations)
</script>

<template>
  <div class="invitations-page">
    <header class="page-header">
      <div>
        <h1>{{ t('invitations.pending.title') }}</h1>
        <p>{{ t('invitations.pending.subtitle') }}</p>
      </div>
    </header>

    <div v-if="error" class="message is-error">
      <i class="mdi mdi-alert-circle"></i>
      {{ error }}
    </div>
    <div v-if="notice" class="message is-success">
      <i class="mdi mdi-check-circle"></i>
      {{ notice }}
    </div>

    <div v-if="loading" class="empty-state">
      <p>{{ t('common.loading') }}</p>
    </div>

    <div v-else-if="invitations.length === 0" class="empty-state">
      <i class="mdi mdi-email-open-outline"></i>
      <p>{{ t('invitations.pending.empty') }}</p>
      <KButton to="/dashboard" variant="secondary">{{ t('invitations.pending.toDashboard') }}</KButton>
    </div>

    <div v-else class="invitation-list">
      <article v-for="invitation in invitations" :key="invitation.id" class="card invitation-card">
        <div class="invitation-icon"><i class="mdi mdi-home-heart"></i></div>
        <div class="invitation-text">
          <h2>{{ t('invitations.pending.joinTitle', { name: inviterOf(invitation) }) }}</h2>
          <p v-if="invitation.invitedByName" class="invitation-meta">{{ invitation.invitedByEmail }}</p>
          <p class="invitation-meta">{{ t('invitations.pending.sentOn', { date: formatDate(invitation.createdAt) }) }}</p>
          <p class="invitation-meta">{{ t('invitations.pending.hint') }}</p>
        </div>
        <div class="invitation-actions">
          <KButton variant="ghost" :disabled="busyId !== null" @click="declineInvitation(invitation)">
            {{ t('invitations.pending.reject') }}
          </KButton>
          <KButton icon="mdi-check" :disabled="busyId !== null" @click="acceptInvitation(invitation)">
            {{ t('invitations.pending.accept') }}
          </KButton>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
/* Page band, cards, buttons and empty state come from styles/pages.css */
.invitations-page {
  max-width: 860px;
  margin: 0 auto;
  padding: var(--space-xl);
}

.message {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1rem;
  padding: 0.875rem 1rem;
  border-radius: var(--radius-lg);
  font-size: 0.95rem;
}

.message.is-error {
  background: #fef2f2;
  color: #b91c1c;
}

.message.is-success {
  background: #ecfdf5;
  color: #047857;
}

.empty-state p {
  margin: 1rem 0 1.25rem;
}

.invitation-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.invitation-card {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  flex-wrap: wrap;
}

.invitation-icon {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3rem;
  height: 3rem;
  border-radius: 50%;
  background: var(--gradient-deep);
  color: #ffffff;
  font-size: 1.5rem;
}

.invitation-text {
  flex: 1 1 260px;
  min-width: 0;
}

.invitation-text h2 {
  margin: 0 0 0.25rem;
  font-size: 1.15rem;
  font-weight: 700;
  color: #1e3a8a;
  overflow-wrap: anywhere;
}

.invitation-meta {
  margin: 0.15rem 0 0;
  font-size: 0.875rem;
  color: var(--text-muted);
}

.invitation-actions {
  display: flex;
  gap: 0.5rem;
  margin-left: auto;
}
</style>
