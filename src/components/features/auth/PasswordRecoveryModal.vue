<script setup lang="ts">
import { ref, watch } from 'vue';
import { useAuthStore } from '@/stores/auth';

const props = defineProps<{
    initialEmail: string;
}>();
const emit = defineEmits<{
    backToLogin: [];
}>();
const open = defineModel<boolean>('open', { required: true });

const auth = useAuthStore();
const email = ref(props.initialEmail);
const working = ref(false);
const resetSent = ref(false);
const actionError = ref<string | null>(null);

watch(open, isOpen => {
    if (!isOpen) return;
    email.value = props.initialEmail;
    resetSent.value = false;
    actionError.value = null;
});

async function submit() {
    if (working.value) return;

    working.value = true;
    actionError.value = null;
    try {
        await auth.sendPasswordReset(email.value.trim());
        resetSent.value = true;
    } catch (cause) {
        actionError.value = cause instanceof Error ? cause.message : String(cause);
    } finally {
        working.value = false;
    }
}

function backToLogin() {
    open.value = false;
    emit('backToLogin');
}
</script>

<template>
    <Teleport to="body">
        <Transition>
            <ModalDialog v-if="open" @dismiss="open = false">
                <h3 id="password-recovery-modal-title">Wachtwoord vergeten</h3>
                <form class="recovery-form" @submit.prevent="submit">
                    <div>
                        <label class="label" for="recovery-email">E-mailadres</label>
                        <Input id="recovery-email" v-model="email" type="email" autocomplete="email" required
                            :disabled="working || resetSent" />
                    </div>
                    <p v-if="resetSent" class="recovery-hint" role="status">
                        Als dit e-mailadres bekend is, dan is er een herstellink verzonden.
                    </p>
                    <p v-if="actionError" class="recovery-error" role="alert">{{ actionError }}</p>
                    <p v-else-if="auth.error" class="recovery-error" role="alert">{{ auth.error }}</p>
                    <div class="buttons">
                        <Button v-if="!resetSent" class="primary" type="submit" :disabled="working">
                            {{ working ? 'Verzenden...' : 'Herstellink verzenden' }}
                        </Button>
                        <Button v-else class="primary" type="button" @click="backToLogin">
                            Terug naar inloggen
                        </Button>
                    </div>
                </form>
            </ModalDialog>
        </Transition>
    </Teleport>
</template>

<style scoped>
.recovery-form {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.recovery-form label {
    margin-top: 8px;
}

.recovery-hint,
.recovery-error {
    margin: 4px 0;
}

.recovery-hint {
    color: #ffffffa6;
}

.recovery-error {
    color: #ff8a8a;
    overflow-wrap: anywhere;
}

.buttons {
    display: flex;
    gap: 8px;
    margin-top: 16px;
}
</style>
