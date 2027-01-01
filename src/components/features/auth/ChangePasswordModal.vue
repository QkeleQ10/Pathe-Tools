<script setup lang="ts">
import { ref, watch } from 'vue';
import { useAuthStore } from '@/stores/auth';

const open = defineModel<boolean>('open', { required: true });

const auth = useAuthStore();
const password = ref('');
const passwordConfirmation = ref('');
const working = ref(false);
const actionError = ref<string | null>(null);

watch(open, isOpen => {
    if (!isOpen) return;
    password.value = '';
    passwordConfirmation.value = '';
    actionError.value = null;
});

async function submit() {
    if (working.value) return;
    if (password.value !== passwordConfirmation.value) {
        actionError.value = 'De wachtwoorden komen niet overeen.';
        return;
    }

    working.value = true;
    actionError.value = null;

    try {
        await auth.updatePassword(password.value);
        open.value = false;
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
                <h3 id="change-password-modal-title">Wachtwoord wijzigen</h3>
                <form class="password-form" @submit.prevent="submit">
                    <div class="cols2">
                        <div>
                            <label class="label" for="new-password">Nieuw wachtwoord</label>
                            <Input id="new-password" v-model="password" type="password" autocomplete="new-password"
                                required :disabled="working" />
                        </div>
                        <div>
                            <label class="label" for="password-confirmation">Nieuw wachtwoord herhalen</label>
                            <Input id="password-confirmation" v-model="passwordConfirmation" type="password"
                                autocomplete="new-password" required :disabled="working" />
                        </div>
                    </div>
                    <p v-if="actionError" class="password-error" role="alert">{{ actionError }}</p>
                    <div class="buttons">
                        <Button class="primary" type="submit" :disabled="working">
                            {{ working ? 'Verwerken...' : 'Opslaan' }}
                        </Button>
                    </div>
                </form>
            </ModalDialog>
        </Transition>
    </Teleport>
</template>

<style scoped>
.password-form {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.password-form label {
    margin-top: 8px;
}

.password-error {
    margin: 4px 0;
    color: #ff8a8a;
}

.cols2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px 8px;
}

.buttons {
    display: flex;
    gap: 8px;
    margin-top: 16px;
}
</style>
