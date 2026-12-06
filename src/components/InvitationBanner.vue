<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import KButton from './KButton.vue'
import { householdsAPI, type PendingInvitationForUser } from '../api/households'

// Pending household invitations, shown on the dashboard. The invitation email leads to /invitations/pending, but the
// way back can be lost (confirmation link opened in another browser or a private window): the dashboard shows it too.
const { t } = useI18n()

const invitations = ref<PendingInvitationForUser[]>([])

const title = computed(() => {
  if (invitations.value.length > 1) return t('invitations.banner.titleMany', { count: invitations.value.length })
  const first = invitations.value[0]
  return t('invitations.banner.title', { name: first?.invitedByName || first?.invitedByEmail || '' })
})

onMounted(async () => {
  try {
    invitations.value = await householdsAPI.getPendingInvitations()
  } catch (err) {
    // Not worth an error on the dashboard: the invitations page shows it
    console.error('Error loading pending invitations:', err)
  }
})
</script>

<template>
  <div v-if="invitations.length" class="invitation-banner">
    <i class="mdi mdi-home-heart" aria-hidden="true"></i>
    <p>{{ title }}</p>
    <KButton to="/invitations/pending" size="sm">{{ t('invitations.banner.action') }}</KButton>
  </div>
</template>

<style scoped>
.invitation-banner {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1.5rem;
  padding: 1rem 1.25rem;
  border-radius: var(--radius-xl);
  background: var(--primary-soft);
  border: 1px solid rgba(37, 99, 235, 0.2);
}

.invitation-banner i {
  font-size: 1.5rem;
  color: var(--primary);
}

.invitation-banner p {
  flex: 1 1 220px;
  margin: 0;
  font-weight: 600;
  color: #1e3a8a;
  overflow-wrap: anywhere;
}
</style>
