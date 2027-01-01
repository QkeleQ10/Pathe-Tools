<script setup lang="ts">
import { ref, watch } from 'vue';
import { useAuthStore } from '@/stores/auth';
import LoginModal from './LoginModal.vue';
import PasswordRecoveryModal from './PasswordRecoveryModal.vue';
import ChangePasswordModal from './ChangePasswordModal.vue';

const emit = defineEmits<{
    openSettings: [];
    openAbout: [];
}>();

const auth = useAuthStore();
const trigger = ref<HTMLButtonElement | null>(null);
const menuOpen = ref(false);
const menuPosition = ref({ x: 0, y: 0 });
const loginModalOpen = ref(false);
const passwordRecoveryModalOpen = ref(false);
const passwordRecoveryEmail = ref('');
const changePasswordModalOpen = ref(false);
const avatarFailed = ref(false);
const working = ref(false);
const actionError = ref<string | null>(null);

watch(() => auth.profile?.avatar_url, () => avatarFailed.value = false);
watch(() => auth.user, user => {
    if (user) {
        loginModalOpen.value = false;
        menuOpen.value = false;
    }
});
watch(() => auth.passwordRecovery, isRecovering => {
    if (isRecovering) {
        loginModalOpen.value = false;
        passwordRecoveryModalOpen.value = false;
        changePasswordModalOpen.value = true;
        menuOpen.value = false;
    }
}, { immediate: true });

function toggleMenu() {
    if (menuOpen.value) {
        menuOpen.value = false;
        return;
    }

    const rect = trigger.value?.getBoundingClientRect();
    if (rect) {
        menuPosition.value = { x: rect.right - 240, y: rect.bottom + 12 };
    }
    menuOpen.value = true;
}

function openSignIn() {
    auth.error = null;
    loginModalOpen.value = true;
    menuOpen.value = false;
}

function openPasswordRecovery(email: string) {
    passwordRecoveryEmail.value = email;
    passwordRecoveryModalOpen.value = true;
    menuOpen.value = false;
}

function returnToLogin() {
    passwordRecoveryModalOpen.value = false;
    loginModalOpen.value = true;
}

async function signOut() {
    if (working.value) return;

    working.value = true;
    actionError.value = null;

    try {
        await auth.signOut();
        menuOpen.value = false;
    } catch (cause) {
        actionError.value = cause instanceof Error ? cause.message : String(cause);
    } finally {
        working.value = false;
    }
}
</script>

<template>
    <div class="account-menu">
        <button ref="trigger" class="account-trigger" type="button" aria-label="Account" aria-haspopup="menu"
            :aria-expanded="menuOpen" @click="toggleMenu">
            <img v-if="auth.profile?.avatar_url && !avatarFailed" :src="auth.profile.avatar_url" alt=""
                class="account-avatar" @error="avatarFailed = true">
            <Icon v-else>account_circle</Icon>
        </button>

        <Popover :open="menuOpen" :trigger="trigger" :x="menuPosition.x" :y="menuPosition.y"
            @click-outside="menuOpen = false">
            <p v-if="auth.user" class="account-status">{{ auth.profile?.username }}</p>
            <p v-else-if="auth.loading" class="account-status">Account laden…</p>
            <button v-else type="button" role="menuitem" :disabled="working" @click="openSignIn">
                <Icon>login</Icon> Inloggen
            </button>
            <button v-if="auth.user" type="button" role="menuitem" :disabled="working" @click="signOut">
                <Icon>logout</Icon> Uitloggen
            </button>
            <p v-if="auth.error" class="account-error" role="alert">{{ auth.error }}</p>
            <p v-if="actionError" class="account-error" role="alert">{{ actionError }}</p>
            <hr>
            <button type="button" role="menuitem" @click="menuOpen = false; emit('openSettings')">
                <Icon>settings</Icon> Globale instellingen
            </button>
            <button type="button" role="menuitem" @click="menuOpen = false; emit('openAbout')">
                <Icon>help</Icon> Over
            </button>
        </Popover>

        <LoginModal v-model:open="loginModalOpen" @forgot-password="openPasswordRecovery" />
        <PasswordRecoveryModal v-model:open="passwordRecoveryModalOpen" :initial-email="passwordRecoveryEmail"
            @back-to-login="returnToLogin" />
        <ChangePasswordModal v-model:open="changePasswordModalOpen" />
    </div>
</template>

<style scoped>
.account-menu {
    position: relative;
    margin-left: 1em;
}

.account-trigger {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    padding: 0;
    margin: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: inherit;
    cursor: pointer;
}

.account-avatar {
    width: 32px;
    height: 32px;
    object-fit: cover;
    border-radius: 6px;
}

.account-status {
    margin: 6px 12px 8px;
    color: #ffffff99;
    font-size: 13px;
}

.account-error {
    margin: 8px 12px;
    color: #ff8a8a;
    font-size: 13px;
    overflow-wrap: anywhere;
}

</style>
