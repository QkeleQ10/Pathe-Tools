<script setup lang="ts">
import { ref, h, inject, Ref, computed } from 'vue';
import { showDialog } from '@/scripts/dialogManager';
import { Show } from '@/scripts/types';
import { useTmsScheduleStore } from '@/stores/tmsSchedule';
import ShowsWaterfall from '@/components/features/sections/ShowsWaterfall.vue';
import ShowEditDialog from '@/components/features/sections/ShowEditDialog.vue';

const store = useTmsScheduleStore();

const showBeingEdited = ref<Show | null>(null);
const originalShow = ref<Show | null>(null);
const isNewShow = ref(false);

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
    originalShow.value = null;
    isNewShow.value = false;
}

function removeShow() {
    if (!originalShow.value) return;

    const index = store.table.indexOf(originalShow.value);
    if (index >= 0) {
        store.table.splice(index, 1);
    }
    closeEditDialog();
}

function openEditDialog(show: Show) {
    originalShow.value = show;
    isNewShow.value = false;
    showBeingEdited.value = show;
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

    originalShow.value = null;
    isNewShow.value = true;
    showBeingEdited.value = newShow;
}

function saveShow(show: Show) {
    if (isNewShow.value) {
        store.table.push(show);
        closeEditDialog();
        return;
    }

    const original = originalShow.value;
    if (!original) throw new Error('Cannot save a show without its original schedule entry.');

    const index = store.table.indexOf(original);
    if (index < 0) {
        showDialog([
            h('h3', 'Voorstelling niet meer gevonden'),
            h('p', 'De tijdenlijst is ondertussen gewijzigd. De bewerking is niet opgeslagen.'),
        ]);
        closeEditDialog();
        return;
    }

    const previousTitle = original.title;
    const otherShowsWithTitle = store.table.filter(candidate =>
        candidate !== original && candidate.title === previousTitle
    );
    const applyTitleToOthers =
        show.title !== previousTitle
        && otherShowsWithTitle.length > 0
        && confirm(`Er zijn ${otherShowsWithTitle.length} andere voorstellingen met de titel "${previousTitle}". Wil je deze ook hernoemen naar "${show.title}"?`);

    Object.assign(original, show);
    if (applyTitleToOthers) {
        otherShowsWithTitle.forEach(candidate => candidate.title = show.title);
    }
    closeEditDialog();
}
</script>

<template>
    <div>
        <h3>Voorstellingen</h3>

        <p v-if="shows.some(show => show.title.length > 35)">
            <b>Let op:</b> enkele filmtitels zijn langer dan 35 tekens.
        </p>

        <ShowsWaterfall :shows="shows" @select="openEditDialog" />

        <ShowEditDialog v-if="showBeingEdited" :show="showBeingEdited" :is-new="isNewShow" @save="saveShow"
            @remove="removeShow" @dismiss="closeEditDialog" />

        <div class="flex buttons" style="gap:24px; margin-top: 16px;">
            <Button class="tertiary" @click="addShow">
                <span>Voorstelling toevoegen</span>
            </Button>
            <Button class="tertiary" @click="showFormattingInfo">
                Opmaak
            </Button>
        </div>
    </div>
</template>