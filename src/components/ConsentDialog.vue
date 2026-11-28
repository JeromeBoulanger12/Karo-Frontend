<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { userSettingsApi } from '../api/userSettings'
import { LEGAL_VERSION } from '../legal/version'

// Shown to a signed-in user with no recorded consent: an account created before the sign-up checkbox,
// or one whose consent could not be saved after the first sign-in. It cannot be dismissed, only accepted.
const open = defineModel<boolean>({ required: true })
const emit = defineEmits<{ logout: [] }>()

const { t } = useI18n()
const accepted = ref(false)
const saving = ref(false)
const error = ref('')

const accept = async () => {
  saving.value = true
  error.value = ''
  try {
    await userSettingsApi.recordConsent(LEGAL_VERSION)
    open.value = false
  } catch {
    error.value = t('consentDialog.error')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <v-dialog v-model="open" persistent max-width="520">
    <v-card class="pa-2">
      <v-card-title class="text-h6">{{ t('consentDialog.title') }}</v-card-title>
      <v-card-text>
        <p class="mb-4">{{ t('consentDialog.intro') }}</p>
        <v-checkbox v-model="accepted" hide-details density="comfortable">
          <template #label>
            <span>
              {{ t('legal.acceptPrefix') }}
              <a href="/confidentialite" target="_blank" rel="noopener" @click.stop>{{ t('legal.privacy') }}</a>
              {{ t('legal.and') }}
              <a href="/conditions" target="_blank" rel="noopener" @click.stop>{{ t('legal.terms') }}</a>
            </span>
          </template>
        </v-checkbox>
        <v-alert v-if="error" type="error" variant="tonal" density="compact" class="mt-3">{{ error }}</v-alert>
      </v-card-text>
      <v-card-actions>
        <v-btn variant="text" @click="emit('logout')">{{ t('common.logout') }}</v-btn>
        <v-spacer />
        <v-btn color="primary" variant="flat" :disabled="!accepted" :loading="saving" @click="accept">
          {{ t('consentDialog.accept') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
