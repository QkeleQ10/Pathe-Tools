<script setup lang="ts">
import { ref, watch } from 'vue';
import { useAuthStore } from '@/stores/auth';

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{
    forgotPassword: [email: string];
}>();

const auth = useAuthStore();
const email = ref('');
const password = ref('');
const otp = ref('');
const otpSent = ref(false);
const working = ref(false);
const actionError = ref<string | null>(null);

watch(open, isOpen => {
    if (!isOpen) return;
    password.value = '';
    otp.value = '';
    otpSent.value = false;
    actionError.value = null;
});

function requestPasswordRecovery() {
    open.value = false;
    emit('forgotPassword', email.value.trim());
}

async function sendOtp() {
    if (working.value) return;
    if (!email.value.trim()) {
        actionError.value = 'Vul je e-mailadres in.';
        return;
    }

    working.value = true;
    actionError.value = null;
    try {
        await auth.sendEmailOtp(email.value.trim());
        otpSent.value = true;
    } catch (cause) {
        actionError.value = cause instanceof Error ? cause.message : String(cause);
    } finally {
        working.value = false;
    }
}

async function submit() {
    if (working.value) return;

    working.value = true;
    actionError.value = null;

    try {
        if (otpSent.value && otp.value.trim()) {
            await auth.verifyEmailOtp(email.value.trim(), otp.value.trim());
            open.value = false;
        } else {
            await auth.signInWithPassword(email.value.trim(), password.value);
            open.value = false;
        }
    } catch (cause) {
        actionError.value = cause instanceof Error ? cause.message : String(cause);
    } finally {
        working.value = false;
    }
}
</script>

<template>
    <Teleport to="body">
        <Transition>
            <ModalDialog v-if="open" @dismiss="open = false">
                <h3 id="login-modal-title">Inloggen</h3>
                <form class="login-form" @submit.prevent="submit">
                    <div>
                        <label class="label" for="login-email">E-mailadres</label>
                        <Input id="login-email" v-model="email" type="email" autocomplete="email" required
                            :disabled="working" />
                    </div>

                    <div>
                        <label class="label" for="login-password">Wachtwoord</label>
                        <Input id="login-password" v-model="password" type="password" autocomplete="current-password"
                            :required="!(otpSent && otp.trim())" :disabled="working" />
                    </div>

                    <template v-if="otpSent">
                        <p class="login-hint">Inloglink verzonden.</p>
                        <label class="label" for="login-otp">E-mailcode</label>
                        <Input id="login-otp" v-model="otp" type="text" inputmode="numeric" autocomplete="one-time-code"
                            required :disabled="working" />
                    </template>

                    <p v-if="actionError" class="login-error" role="alert">{{ actionError }}</p>
                    <p v-else-if="auth.error" class="login-error" role="alert">{{ auth.error }}</p>

                    <div class="buttons">
                        <Button class="primary" type="submit" :disabled="working">
                            Inloggen
                        </Button>
                    </div>
                    <Button class="tertiary" type="button" @click="requestPasswordRecovery">
                        Wachtwoord herstellen
                    </Button>
                    <!-- <Button class="tertiary" type="button" :disabled="working" @click="sendOtp">
                        Met eenmalige link inloggen
                    </Button> -->
                </form>
            </ModalDialog>
        </Transition>
    </Teleport>
</template>

<style scoped>
.login-form {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.login-error,
.login-hint {
    margin: 4px 0;
}

.login-error {
    color: #ff8a8a;
    overflow-wrap: anywhere;
}

.login-hint {
    color: #ffffffa6;
}

.buttons {
    display: flex;
    gap: 8px;
    margin-top: 16px;
}
</style>
