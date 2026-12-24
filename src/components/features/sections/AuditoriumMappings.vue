<script setup lang="ts">
import { computed, ref } from 'vue';
import { useStorage } from '@vueuse/core';
import { getSoundName } from '@/scripts/voices';
import { getDefaultAnnouncerSound, getDefaultScheduleAuditoriumName, getDefaultTimetableAuditoriumName } from '@/scripts/auditoriums';
import { useTmsScheduleStore } from '@/stores/tmsSchedule';
import AuditoriumEditDialog from './AuditoriumEditDialog.vue';

const props = defineProps<{
    preview?: {
        schedule?: boolean;
        timetable?: boolean;
        announcer?: boolean;
    }
}>();

const store = useTmsScheduleStore();

const timetableAuditoriumMappings = useStorage<Record<string, string>>('timetable-auditorium-mappings', {});
const scheduleAuditoriumMappings = useStorage<Record<string, string>>('schedule-auditorium-mappings', {});
const announcerAuditoriumMappings = useStorage<Record<string, string>>('announcer-auditorium-mappings', {});

const loadedAuditoriums = computed(() => {
    return [...new Set(store.table.map(show => show.auditorium).filter(Boolean))];
});

const auditoriums = computed(() => (
    [...new Set([
        ...Object.keys(timetableAuditoriumMappings.value),
        ...Object.keys(scheduleAuditoriumMappings.value),
        ...Object.keys(announcerAuditoriumMappings.value),
        ...loadedAuditoriums.value
    ])].sort((a, b) => ("" + a).localeCompare(b, undefined, { numeric: true }))
));

const dialogOpen = ref(false);
const dKey = ref('');
</script>

<template>
    <div>
        <ul class="list scroll auditorium-mapping-list">
            <li v-for="(key) in auditoriums" :key="key" class="grid">
                <span>{{ key }}</span>
                <small>
                    <Icon>print</Icon>
                    {{ scheduleAuditoriumMappings?.[key] || getDefaultScheduleAuditoriumName(key) }}
                </small>
                <small>
                    <Icon>voice_selection</Icon>
                    {{ getSoundName(announcerAuditoriumMappings?.[key] || getDefaultAnnouncerSound(key)) }}
                </small>
                <small>
                    <Icon>signpost</Icon>
                    {{ timetableAuditoriumMappings?.[key] || getDefaultTimetableAuditoriumName(key) }}
                </small>
                <div class="actions">
                    <Icon class="edit" @click="dKey = key; dialogOpen = true">
                        edit
                    </Icon>
                </div>
            </li>
        </ul>
        <p v-if="!auditoriums.length">
            Upload een TSV-bestand om zaalaanduidingen te bewerken.
        </p>
        <p v-else-if="!loadedAuditoriums.length">
            Upload een TSV-bestand om alle zaalaanduidingen te bewerken.
        </p>

        <Transition>
            <AuditoriumEditDialog v-if="dialogOpen" :auditorium="dKey" @dismiss="dialogOpen = false" />
        </Transition>
    </div>
</template>

<style scoped>
.auditorium-mapping-list {
    li {
        position: relative;
        display: grid;
        grid-template-columns: 2fr 1fr 1fr 1fr auto;
        align-items: center;

        small {
            opacity: .75;

            display: flex;
            gap: 4px;
            align-items: center;
        }

        .actions {
            display: flex;
            gap: 8px;
        }
    }
}

:deep(.sounds-pile) {
    padding: 8px 12px;
    border: 1px solid #ffffff14;
    border-radius: 5px;
    max-height: 250px !important;
}
</style>