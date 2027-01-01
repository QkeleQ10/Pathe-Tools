<script setup lang="ts">
import { provide, computed, ref } from 'vue';
import { RouterLink, RouterView } from 'vue-router';
import { format } from 'date-fns';
import { useStorage, useWindowSize } from '@vueuse/core';
import { useInternetTime } from './composables/useInternetTime';
import GlobalSettings from './components/features/sections/GlobalSettings.vue';
import AccountMenu from './components/features/auth/AccountMenu.vue';
import { useAuthStore } from './stores/auth';

const { width: windowWidth, height: windowHeight } = useWindowSize()
const authStore = useAuthStore();
void authStore.initialize();

const internetTime = useInternetTime();
provide('internetTime', internetTime);

const currentYear = computed(() => internetTime.value.getFullYear());

const userHasInteracted = ref(false);
document.addEventListener('click', () => userHasInteracted.value = true, { once: true });
provide('userHasInteracted', userHasInteracted);

const aboutOpen = ref(false);
const settingsOpen = ref(false);

const dismissedNotification = useStorage('dismissedNotification20261220', false);

function openExternalLink(url: string) {
    window.open(url, '_blank');
}
</script>

<template>
    <header ref="header" v-if="$route.meta.showHeader ?? true" :class="{ pwa: $route.meta.pwaNavigation }">
        <div class="wrapper">

            <nav v-if="$route.meta.pwaNavigation ?? false">
                <RouterLink to="/" id="logo-wrapper" target="_blank">
                    <img alt="Pathé logo" class="logo" src="@assets/logo-international-white.svg" height="42" />
                </RouterLink>

                <div id="pwa-nav"></div>
            </nav>

            <nav v-else>

                <RouterLink to="/" id="logo-wrapper">
                    <img alt="Pathé logo" class="logo" src="@assets/logo-international-white.svg" height="42" />
                </RouterLink>

                <template v-if="windowWidth >= 768">
                    <RouterLink to="/ushering/schedule">Tijdenlijstje</RouterLink>
                    <RouterLink to="/ushering/announcer">Omroepen</RouterLink>
                    <RouterLink to="/ushering/planner">Planner</RouterLink>
                    <RouterLink to="/narrowcasting/timetable">Timetable</RouterLink>
                    <RouterLink to="/poc/intermission">Filmpauze</RouterLink>
                </template>
            </nav>

            <div class="flex" style="align-items: center; gap: 0;">
                <div id="clock">{{ format(internetTime, 'HH:mm:ss') }}</div>
                <AccountMenu @open-settings="settingsOpen = true" @open-about="aboutOpen = true" />
            </div>

        </div>
    </header>
    <span v-else></span>

    <HeroImage />

    <RouterView />

    <Transition>
        <ModalDialog v-if="aboutOpen" @dismiss="aboutOpen = false">
            <h3>Over</h3>
            <p>Quinten Althues © 2024-{{ currentYear }}</p>
            <p>
                Deze website is niet officieel verbonden aan Pathé.
            </p>
            <p>
                <b>Problemen of feedback?</b> Bereik me via e-mail (knop hieronder), stuur me een appje of zoek me eens
                op
                bij Pathé Utrecht Leidsche Rijn!
            </p>
            <div class="flex" style="flex-direction: column; gap: 12px;">
                <Button class="tertiary" title="E-mail" @click="openExternalLink('mailto:quinten@althues.nl')">
                    <Icon>mail</Icon>
                    quinten@althues.nl
                </Button>
                <Button class="tertiary" title="GitHub"
                    @click="openExternalLink('https://github.com/QkeleQ10/Pathe-Tools')">
                    <Icon>code</Icon>
                    GitHub
                </Button>
            </div>
        </ModalDialog>
    </Transition>

    <Transition>
        <ModalDialog v-if="!dismissedNotification" @dismiss="dismissedNotification = true">
            <p>
                Beste collega,<br>
                <br>
                Ik ben aan het experimenteren met een oplossing voor de pauzetijden! Je zult ze weer zien verschijnen op
                de tijdenlijst en ik roep ze ook weer om.<br>
                <br>
                <b>Het kan voorkomen dat de tijden niet helemaal kloppen.</b><br>
                Merk je dat er iets niet klopt? Laat het me even weten.
            </p>
            <Button class="tertiary" title="E-mail" @click="openExternalLink('mailto:quinten@althues.nl')">
                <Icon>mail</Icon>
                quinten@althues.nl
            </Button>
        </ModalDialog>
    </Transition>

    <GlobalSettings v-if="settingsOpen" v-model:active="settingsOpen" />
</template>

<style>
#app {
    display: grid;
    grid-template-rows: auto 1fr;
    height: 100dvh;
    overflow: hidden;
}

header {
    top: 0;
    left: 0;
    right: 0;
    height: 72px;

    display: flex;
    align-items: center;
    justify-content: center;

    background-color: #111316;
    background-color: #111316dd;
    border-bottom: 1px solid #fff3;
    box-shadow: 0 2px 4px 0 #0008;

    z-index: 1;
    overflow-x: auto;

    div.wrapper {
        width: 100%;
        padding-inline: 32px;
        padding-block: 12px;

        display: grid;
        grid-template-columns: 1fr auto auto;
        align-items: center;
    }

    &.pwa {
        box-shadow: none;
        border-bottom: none;
    }
}

#logo-wrapper {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    text-decoration: none;

    opacity: .7;

    &::after {
        position: absolute;
        bottom: 0;
        right: 0;
        content: "TOOLS";
        color: #fff;
        font: 11px "Trade Gothic Bold Condensed 20", Arial, Helvetica, sans-serif;
    }

    &:hover,
    &.router-link-active {
        opacity: 1;
    }
}

nav {
    display: flex;
    align-items: center;
}

header a {
    margin-right: 2em;
    color: #ffffffb3;
    font-weight: 500;
    text-decoration: none;
    cursor: pointer;
    z-index: 10;

    &>.icon {
        vertical-align: middle;
    }
}

header a:hover,
header a.router-link-active,
header a.active,
header button:hover,
header button.active {
    color: #fff;
    text-shadow: 0px 0px 1px #fff;

    .icon {
        font-variation-settings: "FILL" 1;
    }
}

#app>.content {
    overflow-y: auto;
}

#clock,
header .account-trigger .icon {
    color: #ffffffb3;
}
</style>
