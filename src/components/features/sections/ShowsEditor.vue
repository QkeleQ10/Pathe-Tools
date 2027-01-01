<script setup lang="ts">
import { ref, h, inject, Ref, computed } from 'vue';
import { showDialog } from '@/scripts/dialogManager';
import { Show } from '@/scripts/types';
import { useTmsScheduleStore } from '@/stores/tmsSchedule';
import ShowsWaterfall from '@/components/features/sections/ShowsWaterfall.vue';
import ShowEditDialog from '@/components/features/sections/ShowEditDialog.vue';
import FilmEditDialog from '@/components/features/sections/FilmEditDialog.vue';
import AuditoriumEditDialog from '@/components/features/sections/AuditoriumEditDialog.vue';

const store = useTmsScheduleStore();

const showBeingEdited = ref<Show | null>(null);
const showBeingFilmEdited = ref<Show | null>(null);
const auditoriumBeingEdited = ref<string | null>(null);
const showForFilmContextMenu = ref<Show | null>(null);
const isNewShow = ref(false);
const contextMenuVisible = ref(false);
const contextMenuX = ref(0);
const contextMenuY = ref(0);
const contextMenuTrigger = ref<HTMLElement | null>(null);

const internetTime = inject<Ref<Date>>('internetTime', ref(new Date()));
const shows = computed(() => [...store.table].sort((a, b) => a.scheduledTime.getTime() - b.scheduledTime.getTime()));

function showFormattingInfo() {
    showDialog([
        h('h3', "Opmaak"),
        h('p', [
            "In invoervelden zoals deze kunnen de volgende codes worden gebruikt:", h('br'), h('br'),
            h('code', "~Cn;"), " tekstkleur (waarbij n = 0, 1, 2 of 3)", h('br'),
            h('code', "~Bn;"), " achtergrondkleur (waarbij n = 0, 1, 2 of 3)", h('br'),
            h('code', "~R;"), " kleuren omwisselen", h('br'),
            h('code', "~I;"), " kleuren resetten", h('br'),
            h('code', "~F;"), " knipperen", h('br'),
            h('code', "~N;"), " niet meer knipperen", h('br'),
        ])
    ])
}

function closeEditDialog() {
    showBeingEdited.value = null;
    isNewShow.value = false;
}

function removeShow() {
    if (!showBeingEdited.value) return;

    const index = store.table.indexOf(showBeingEdited.value);
    if (index >= 0) {
        store.table.splice(index, 1);
    }
    closeEditDialog();
}

function openShowEditDialog(show: Show) {
    isNewShow.value = false;
    showBeingEdited.value = show;
}

function openFilmContextMenu(show: Show, event: MouseEvent) {
    contextMenuTrigger.value = event.currentTarget as HTMLElement;
    contextMenuX.value = event.clientX;
    contextMenuY.value = event.clientY;
    showForFilmContextMenu.value = show;
    contextMenuVisible.value = true;
}

function openFilmEditDialog() {
    contextMenuVisible.value = false;
    showBeingFilmEdited.value = showForFilmContextMenu.value;
    showForFilmContextMenu.value = null;
}

function closeFilmEditDialog() {
    showBeingFilmEdited.value = null;
}

function openAuditoriumEditDialog() {
    contextMenuVisible.value = false;
    auditoriumBeingEdited.value = showForFilmContextMenu.value?.auditorium ?? null;
    showForFilmContextMenu.value = null;
}

function addShow() {
    const scheduledTime = new Date(internetTime.value);
    scheduledTime.setSeconds(0, 0);
    scheduledTime.setMinutes(Math.ceil((scheduledTime.getMinutes() + 1) / 5) * 5);

    const newShow: Show = {
        title: '',
        playlist: '',
        feature: '',
        featureRating: '',
        tags: [],
        plfs: [],
        auditorium: '',
        auditoriumNumber: null,
        scheduledTime,
        showTime: scheduledTime,
        mainShowTime: scheduledTime,
        intermissionTime: null,
        intermissionEndTime: null,
        creditsTime: scheduledTime,
        endTime: scheduledTime,
        duration: '',
        hasIntermission: false,
        hasCreditsStinger: false,
    };

    isNewShow.value = true;
    showBeingEdited.value = newShow;
}

</script>

<template>
    <div>
        <h3>Voorstellingen</h3>

        <p>
            Rechtsklik op een voorstelling om gegevens te bewerken.
            <template v-if="shows.some(show => show.title.length > 35)">
                <br>
                <b>Let op:</b> enkele filmtitels zijn langer dan 35 tekens.
            </template>
        </p>

        <ShowsWaterfall :shows="shows" context-menu-enabled @select="openShowEditDialog"
            @contextmenu="openFilmContextMenu" style="margin-top: -16px;" />

        <ShowEditDialog v-if="showBeingEdited" :show="showBeingEdited" :is-new="isNewShow" @save="closeEditDialog"
            @remove="removeShow" @dismiss="closeEditDialog" />
        <FilmEditDialog v-if="showBeingFilmEdited" :show="showBeingFilmEdited" @dismiss="closeFilmEditDialog" />
        <AuditoriumEditDialog v-if="auditoriumBeingEdited" :auditorium="auditoriumBeingEdited"
            @dismiss="auditoriumBeingEdited = null" />

        <Popover :open="contextMenuVisible" :trigger="contextMenuTrigger"
            @click-outside="contextMenuVisible = false" :x="contextMenuX" :y="contextMenuY">
            <button v-if="showForFilmContextMenu" @click="openShowEditDialog(showForFilmContextMenu)">
                Voorstelling bewerken
            </button>
            <button @click="openFilmEditDialog">
                Filmgegevens bewerken
            </button>
            <button v-if="showForFilmContextMenu?.auditorium" @click="openAuditoriumEditDialog">
                Zaalaanduiding bewerken
            </button>
        </Popover>

        <div class="flex buttons" style="gap:24px; margin-top: 16px;">
            <Button class="tertiary" @click="addShow">
                <span>Voorstelling toevoegen</span>
            </Button>
            <!-- <Button class="tertiary" @click="showFormattingInfo">
                Opmaak
            </Button> -->
        </div>
    </div>
</template>