<template>
  <div class="members-container">
    <!-- Loading state -->
    <div v-if="loading" class="loading-container">
      <div class="spinner"></div>
      <p>{{ t('membersPage.loading') }}</p>
    </div>

    <!-- Error state -->
    <div v-else-if="error" class="error-container">
      <div class="error-message">
        <i class="mdi mdi-alert-circle"></i>
        {{ error }}
      </div>
      <button class="btn-retry" @click="loadMembers">{{ t('membersPage.retry') }}</button>
    </div>

    <!-- Main content -->
    <div v-else class="members-content">
      <!-- Page Header -->
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ t('membersPage.header.title') }}</h1>
          <p class="page-subtitle">{{ members.length }} {{ t('membersPage.activeMembers').toLowerCase() }}</p>
        </div>
        <button v-if="canInvite" @click="showInviteModal = true" class="btn-create">
          <i class="mdi mdi-plus"></i>
          {{ t('membersPage.header.invite') }}
        </button>
      </div>

      <!-- Members Section -->
      <section class="section">
        <h2 class="section-title">
          <i class="mdi mdi-account-multiple"></i>
          {{ t('membersPage.activeMembers') }}
        </h2>

        <div v-if="members.length === 0" class="empty-state">
          <i class="mdi mdi-inbox-outline"></i>
          <p>{{ t('membersPage.table.noMembers') }}</p>
        </div>

        <div v-else class="table-card">
          <table class="modern-table">
            <thead>
              <tr>
                <th>{{ t('membersPage.table.name') }}</th>
                <th>{{ t('membersPage.table.email') }}</th>
                <th>{{ t('membersPage.table.role') }}</th>
                <th v-if="canRemoveMembers">{{ t('membersPage.table.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="member in members" :key="member.id">
                <td class="name-cell">
                  <div class="member-avatar">{{ getInitials(member) }}</div>
                  <span>{{ member.firstName }} {{ member.lastName }}</span>
                </td>
                <td>{{ member.email }}</td>
                <td>
                  <v-chip
                    :color="getRoleColor(member.role)"
                    label
                    small
                    class="role-chip"
                  >
                    {{ getRoleLabel(member.role) }}
                  </v-chip>
                </td>
                <td v-if="canRemoveMembers" class="actions-cell">
                  <button
                    v-if="currentUserId !== member.id && member.role !== 'Owner'"
                    @click="removeMember(member)"
                    class="btn-action btn-danger"
                  >
                    <i class="mdi mdi-trash-can"></i>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Pending Invitations Section -->
      <section v-if="pendingInvitations.length > 0" class="section">
        <h2 class="section-title">
          <i class="mdi mdi-email-outline"></i>
          {{ t('membersPage.pending.title') }}
        </h2>

        <div class="table-card">
          <table class="modern-table">
            <thead>
              <tr>
                <th>{{ t('membersPage.table.email') }}</th>
                <th>{{ t('membersPage.table.invitedOn') }}</th>
                <th v-if="canInvite">{{ t('membersPage.table.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="invitation in pendingInvitations" :key="invitation.id">
                <td>{{ invitation.email }}</td>
                <td>{{ formatDate(invitation.createdAt) }}</td>
                <td v-if="canInvite" class="actions-cell">
                  <button
                    @click="cancelInvitation(invitation)"
                    class="btn-action btn-danger"
                  >
                    <i class="mdi mdi-trash-can"></i>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <!-- Invite Modal -->
    <div v-if="showInviteModal" class="modal-overlay" v-overlay-close="() => (showInviteModal = false)">
      <div class="modal" @click.stop>
        <div class="modal-header">
          <h2>{{ t('membersPage.header.invite') }}</h2>
          <button class="modal-close" @click="showInviteModal = false">
            <i class="mdi mdi-close"></i>
          </button>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label>{{ t('membersPage.invite.email') }}</label>
            <input
              v-model="inviteEmail"
              type="email"
              :placeholder="t('membersPage.invite.emailPlaceholder')"
              class="form-input"
            />
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn-secondary" @click="showInviteModal = false">
            {{ t('membersPage.invite.cancel') }}
          </button>
          <button class="btn-primary" @click="sendInvitation" :disabled="!inviteEmail">
            {{ t('membersPage.invite.submit') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { householdsAPI, type HouseholdMember, type PendingInvitation } from '../api/households'
import '../styles/dashboard.css'

const { t, locale } = useI18n()

const members = ref<HouseholdMember[]>([])
const pendingInvitations = ref<PendingInvitation[]>([])
const loading = ref(true)
const error = ref('')
const showInviteModal = ref(false)
const inviteEmail = ref('')
const currentUserId = ref<string | null>(null)
const userRole = ref<string | null>(null)

const householdId = computed(() => localStorage.getItem('householdId') || '')

const canInvite = computed(() => userRole.value === 'Owner' || userRole.value === 'Admin')
const canRemoveMembers = computed(() => userRole.value === 'Owner')

const getRoleLabel = (role: string) => {
  return t(`membersPage.roles.${role.toLowerCase()}`)
}

const getRoleColor = (role: string) => {
  const colorMap: Record<string, string> = {
    owner: 'error',
    admin: 'warning',
    member: 'info',
    guest: 'grey'
  }
  return colorMap[role.toLowerCase()] || 'grey'
}

const getInitials = (member: HouseholdMember) => {
  const first = member.firstName?.charAt(0)?.toUpperCase() || ''
  const last = member.lastName?.charAt(0)?.toUpperCase() || ''
  return `${first}${last}` || 'U'
}

const formatDate = (dateString: string) => {
  return new Intl.DateTimeFormat(locale.value, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(dateString))
}

const loadMembers = async () => {
  try {
    loading.value = true
    const response = await householdsAPI.getMembers(householdId.value)
    members.value = response.members
    pendingInvitations.value = response.pendingInvitations

    // Get current user's role
    const currentUser = members.value.find((m) => m.id === currentUserId.value)
    if (currentUser) {
      userRole.value = currentUser.role
    }

    error.value = ''
  } catch (err) {
    error.value = t('membersPage.errors.loading')
    console.error('Error loading members:', err)
  } finally {
    loading.value = false
  }
}

const sendInvitation = async () => {
  if (!inviteEmail.value) return

  try {
    await householdsAPI.inviteUser(householdId.value, inviteEmail.value)
    inviteEmail.value = ''
    showInviteModal.value = false
    await loadMembers()
  } catch (err) {
    error.value = t('membersPage.errors.inviting')
    console.error('Error sending invitation:', err)
  }
}

const removeMember = async (member: HouseholdMember) => {
  if (!confirm(t('membersPage.confirm.remove', { name: member.firstName }))) {
    return
  }

  try {
    await householdsAPI.removeMember(householdId.value, member.id)
    await loadMembers()
  } catch (err) {
    error.value = t('membersPage.errors.removing')
    console.error('Error removing member:', err)
  }
}

const cancelInvitation = async (invitation: PendingInvitation) => {
  if (!confirm(t('membersPage.confirm.cancelInvitation'))) {
    return
  }

  try {
    await householdsAPI.deleteInvitation(householdId.value, invitation.id)
    await loadMembers()
  } catch (err) {
    error.value = t('membersPage.errors.canceling')
    console.error('Error canceling invitation:', err)
  }
}

onMounted(() => {
  const userId = localStorage.getItem('userId')
  if (userId) {
    currentUserId.value = userId
  }
  loadMembers()
})
</script>

<style scoped>
/* Page band, cards, tables, fields and buttons come from styles/pages.css */
.members-container {
  background: var(--surface);
  min-height: calc(100vh - var(--v-layout-top, 0px));
  padding: 2rem;
  padding-top: 1rem;
  max-width: 1400px;
  margin: 0 auto;
}

/* Loading & Error States */
.loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  gap: 1rem;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid var(--border);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.error-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  gap: 1rem;
}

.error-message {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 1.5rem;
  background: #fee2e2;
  color: #991b1b;
  border-radius: 8px;
  font-weight: 600;
}

.error-message i {
  font-size: 1.5rem;
}

/* Main Content */
.members-content {
  width: 100%;
}

/* Page Header */

/* Section */
.section {
  margin-bottom: 2.5rem;
}

/* Table Card */

.name-cell {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.member-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: linear-gradient(135deg, #3b82f6, #8b5cf6);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 0.85rem;
  flex-shrink: 0;
}

.role-chip {
  text-transform: capitalize;
}

.actions-cell {
  display: flex;
  gap: 0.5rem;
  justify-content: center;
}

/* Empty State */

/* Modal */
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
  animation: fadeIn var(--transition-fast);
}

.modal {
  background: var(--bg);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-xl);
  width: 90%;
  max-width: 500px;
  animation: slideUp var(--transition-base);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--space-lg);
  border-bottom: 1px solid var(--border);
}

.modal-header h2 {
  font-size: var(--font-size-2xl);
  color: var(--text-primary);
  margin: 0;
}

.modal-close {
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  font-size: var(--font-size-2xl);
  padding: 0;
  transition: all var(--transition-fast);
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-close:hover {
  color: var(--text-primary);
  background: var(--surface);
  border-radius: var(--radius-md);
}

.modal-body {
  padding: var(--space-lg);
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
}

.modal-footer {
  display: flex;
  gap: var(--space-md);
  padding: var(--space-lg);
  border-top: 1px solid var(--border);
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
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

/* Responsive */
@media (max-width: 640px) {
  .members-container {
    padding: 1rem;
  }

  .name-cell {
    flex-direction: column;
  }

  .modal {
    width: 95%;
  }
}
</style>
