import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

export type Profile = {
    id: string;
    username: string | null;
    avatar_url: string | null;
    theanything_id: string | number | null;
};

function isProfile(value: unknown): value is Profile {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;

    const row = value as Record<string, unknown>;

    return typeof row.id === 'string'
        && (typeof row.username === 'string' || row.username === null)
        && (typeof row.avatar_url === 'string' || row.avatar_url === null)
        && (
            typeof row.theanything_id === 'string'
            || typeof row.theanything_id === 'number'
            || row.theanything_id === null
        );
}

export const useAuthStore = defineStore('auth', () => {
    const session = ref<Session | null>(null);
    const profile = ref<Profile | null>(null);
    const loading = ref(true);
    const error = ref<string | null>(null);
    const passwordRecovery = ref(false);
    const user = computed(() => session.value?.user ?? null);

    let initializePromise: Promise<void> | null = null;
    let profileRequestId = 0;

    async function setSession(nextSession: Session | null): Promise<void> {
        const previousUserId = session.value?.user.id;
        const nextUserId = nextSession?.user.id;
        session.value = nextSession;

        if (previousUserId === nextUserId) return;

        const requestId = ++profileRequestId;
        error.value = null;
        profile.value = null;

        if (!nextUserId) return;

        const { data, error: profileError } = await supabase
            .from('profiles')
            .select('id, username, avatar_url, theanything_id')
            .eq('id', nextUserId)
            .maybeSingle();

        if (requestId !== profileRequestId) return;
        if (profileError) throw profileError;
        if (!data) throw new Error('No profile is configured for this account');
        if (!isProfile(data)) throw new Error('Invalid profile response');
        profile.value = data;
    }

    function initialize(): Promise<void> {
        if (initializePromise) return initializePromise;

        initializePromise = (async () => {
            const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
                if (event === 'PASSWORD_RECOVERY') passwordRecovery.value = true;
                if (event === 'SIGNED_OUT') passwordRecovery.value = false;
                queueMicrotask(() => {
                    void setSession(nextSession).catch(cause => {
                        error.value = cause instanceof Error ? cause.message : String(cause);
                    });
                });
            });
            const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
            if (sessionError) throw sessionError;
            await setSession(sessionData.session);
        })()
            .catch(cause => {
                error.value = cause instanceof Error ? cause.message : String(cause);
            })
            .finally(() => {
                loading.value = false;
            });

        return initializePromise;
    }

    async function signInWithPassword(email: string, password: string): Promise<void> {
        error.value = null;
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
    }

    async function sendEmailOtp(email: string): Promise<void> {
        error.value = null;
        const { error: otpError } = await supabase.auth.signInWithOtp({
            email,
            options: { shouldCreateUser: false },
        });
        if (otpError) throw otpError;
    }

    async function verifyEmailOtp(email: string, token: string): Promise<void> {
        error.value = null;
        const { error: verifyError } = await supabase.auth.verifyOtp({
            email,
            token,
            type: 'email',
        });
        if (verifyError) throw verifyError;
    }

    async function sendPasswordReset(email: string): Promise<void> {
        error.value = null;
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}`,
        });
        if (resetError) throw resetError;
    }

    async function updatePassword(password: string): Promise<void> {
        error.value = null;
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;
        passwordRecovery.value = false;
    }

    async function signOut(): Promise<void> {
        error.value = null;
        const { error: signOutError } = await supabase.auth.signOut();
        if (signOutError) throw signOutError;
    }

    return {
        session,
        user,
        profile,
        loading,
        error,
        passwordRecovery,
        initialize,
        signInWithPassword,
        sendEmailOtp,
        verifyEmailOtp,
        sendPasswordReset,
        updatePassword,
        signOut,
    };
});
