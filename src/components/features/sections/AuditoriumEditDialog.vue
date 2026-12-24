<script setup lang="ts">
import { computed } from 'vue';
import { useStorage } from '@vueuse/core';
import {
    getDefaultAnnouncerSound,
    getDefaultScheduleAuditoriumName,
    getDefaultTimetableAuditoriumName,
} from '@/scripts/auditoriums';
import { getSoundName } from '@/scripts/voices';
import SpriteSelector from '@/components/features/ushering/announcer/SpriteSelector.vue';

const props = defineProps<{
    auditorium: string;
}>();

defineEmits<{
    dismiss: [];
}>();

const timetableAuditoriumMappings = useStorage<Record<string, string>>('timetable-auditorium-mappings', {});
const scheduleAuditoriumMappings = useStorage<Record<string, string>>('schedule-auditorium-mappings', {});
const announcerAuditoriumMappings = useStorage<Record<string, string>>('announcer-auditorium-mappings', {});

const scheduleName = computed({
    get: () => scheduleAuditoriumMappings.value[props.auditorium]
        ?? getDefaultScheduleAuditoriumName(props.auditorium),
    set: (value: string) => {
        scheduleAuditoriumMappings.value = {
            ...scheduleAuditoriumMappings.value,
            [props.auditorium]: value,
        };
    },
});

const timetableName = computed({
    get: () => timetableAuditoriumMappings.value[props.auditorium]
        ?? getDefaultTimetableAuditoriumName(props.auditorium),
    set: (value: string) => {
        timetableAuditoriumMappings.value = {
            ...timetableAuditoriumMappings.value,
            [props.auditorium]: value,
        };
    },
});

const announcerSound = computed({
    get: () => announcerAuditoriumMappings.value[props.auditorium]
        ?? getDefaultAnnouncerSound(props.auditorium),
    set: (value: string) => {
        announcerAuditoriumMappings.value = {
            ...announcerAuditoriumMappings.value,
            [props.auditorium]: value,
        };
    },
});
</script>

<template>
    <Teleport to="body">
        <Transition>
            <ModalDialog @dismiss="$emit('dismiss')">
                <h3>Zaalaanduiding bewerken</h3>
                <p style="margin-top: -16px;">{{ auditorium }}</p>

                <div class="edit-auditorium-form">
                    <InputGroup type="text" id="internalName" v-model="scheduleName"
                        :placeholder="getDefaultScheduleAuditoriumName(auditorium)">
                        <template #label>Weergavenaam voor tijdenlijstje</template>
                    </InputGroup>

                    <div>
                        <span class="label">Geluidsfragment voor omroepen</span>
                        <SpriteSelector v-model="announcerSound" :placeholder="getDefaultAnnouncerSound(auditorium)" />
                    </div>

                    <InputGroup type="text" id="shortName" v-model="timetableName"
                        :placeholder="getDefaultTimetableAuditoriumName(auditorium)">
                        <template #label>Weergavenaam voor timetable</template>
                    </InputGroup>
                </div>
            </ModalDialog>
        </Transition>
    </Teleport>
</template>

<style scoped>
.edit-auditorium-form {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.cols2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px 8px;
}
</style>
