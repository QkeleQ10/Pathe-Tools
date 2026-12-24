<script setup lang="ts">
import { h, inject, ref, Ref } from 'vue';
import { useStorage } from '@vueuse/core';
import { Show } from '@/scripts/types';
import { getAuditoriumNumber } from '@/scripts/auditoriums';
import { useTmsScheduleStore } from '@/stores/tmsSchedule';
import { showDialog } from '@/scripts/dialogManager';
import Button from '@/components/ui/Button.vue';
import FilmEditDialog from '@/components/features/sections/FilmEditDialog.vue';
import AuditoriumEditDialog from '@/components/features/sections/AuditoriumEditDialog.vue';

const store = useTmsScheduleStore();

const props = defineProps<{
    show: Show;
    isNew: boolean;
}>();

const emit = defineEmits<{
    save: [];
    remove: [];
    dismiss: [];
}>();

const internetTime = inject<Ref<Date>>('internetTime', ref(new Date()));
const defaultIntermissionDuration = useStorage('default-intermission-duration', 12);
const specialIntermissionDuration = useStorage('special-intermission-duration', 20);
const draft = ref(cloneShow(props.show));
const filmEditDialogVisible = ref(false);
const auditoriumEditDialogVisible = ref(false);

function getIntermissionEndTime(start: Date) {
    const duration = draft.value.playlist.includes('FILM+')
        ? specialIntermissionDuration.value
        : defaultIntermissionDuration.value;
    return new Date(start.getTime() + duration * 60000);
}

if (draft.value.intermissionTime && !draft.value.intermissionEndTime) {
    draft.value.intermissionEndTime = getIntermissionEndTime(draft.value.intermissionTime);
}

function cloneShow(show: Show): Show {
    return {
        ...show,
        tags: [...show.tags],
        plfs: [...show.plfs],
        scheduledTime: new Date(show.scheduledTime.getTime()),
        showTime: show.showTime ? new Date(show.showTime.getTime()) : show.showTime,
        mainShowTime: new Date(show.mainShowTime.getTime()),
        intermissionTime: show.intermissionTime ? new Date(show.intermissionTime.getTime()) : null,
        intermissionEndTime: show.intermissionEndTime
            ? new Date(show.intermissionEndTime.getTime())
            : null,
        creditsTime: new Date(show.creditsTime.getTime()),
        endTime: new Date(show.endTime.getTime()),
    };
}

function updateScheduledTime(value: Date | undefined) {
    if (!value) return;

    const offset = value.getTime() - draft.value.scheduledTime.getTime();
    const shift = (date: Date | null | undefined) => date ? new Date(date.getTime() + offset) : date;

    draft.value.scheduledTime = value;
    draft.value.showTime = shift(draft.value.showTime)!;
    draft.value.mainShowTime = shift(draft.value.mainShowTime)!;
    draft.value.intermissionTime = shift(draft.value.intermissionTime) ?? null;
    draft.value.intermissionEndTime = shift(draft.value.intermissionEndTime) ?? null;
    draft.value.creditsTime = shift(draft.value.creditsTime)!;
    draft.value.endTime = shift(draft.value.endTime)!;
}

function updateIntermissionTime(value: Date | undefined) {
    if (!value) {
        draft.value.intermissionTime = null;
        draft.value.intermissionEndTime = null;
        return;
    }

    if (!draft.value.intermissionTime) {
        draft.value.intermissionTime = value;
        if (!draft.value.intermissionEndTime) {
            draft.value.intermissionEndTime = getIntermissionEndTime(value);
        }
        return;
    }

    const offset = value.getTime() - draft.value.intermissionTime.getTime();
    draft.value.intermissionTime = value;
    if (draft.value.intermissionEndTime) {
        draft.value.intermissionEndTime = new Date(draft.value.intermissionEndTime.getTime() + offset);
    } else {
        draft.value.intermissionEndTime = getIntermissionEndTime(value);
    }
}

function updateHasIntermission(value: boolean | undefined) {
    const enabled = value ?? false;

    if (enabled && !draft.value.intermissionTime) {
        const intermissionTime = new Date(internetTime.value);
        intermissionTime.setSeconds(0, 0);
        intermissionTime.setMinutes(Math.ceil((intermissionTime.getMinutes() + 1) / 5) * 5);
        draft.value.intermissionTime = intermissionTime;
    }

    if (enabled && !draft.value.intermissionEndTime && draft.value.intermissionTime) {
        draft.value.intermissionEndTime = getIntermissionEndTime(draft.value.intermissionTime);
    }

    draft.value.hasIntermission = enabled;
}

function updateAuditorium(value: string) {
    draft.value.auditorium = value;
    draft.value.auditoriumNumber = getAuditoriumNumber(value);
}

function save() {
    const updatedShow = cloneShow(draft.value);

    if (props.isNew) {
        store.table.push(updatedShow);
        emit('save');
        return;
    }

    const original = store.table.find(candidate => candidate === props.show);
    if (!original) {
        alert('Voorstelling niet meer gevonden. De bewerking is niet opgeslagen.');
        emit('dismiss');
        return;
    }

    const previousTitle = original.title;
    const otherShowsWithTitle = store.table.filter(candidate =>
        candidate !== original && candidate.title === previousTitle
    );

    if (updatedShow.title !== previousTitle && otherShowsWithTitle.length > 0) {
        let confirmationDialog: ReturnType<typeof showDialog>;
        confirmationDialog = showDialog([
            h('h3', 'Andere voorstellingen hernoemen?'),
            h('p', `Er zijn nog ${otherShowsWithTitle.length} andere voorstellingen met de titel "${previousTitle}". Wil je deze ook hernoemen naar "${updatedShow.title}"?`),
            h('div', { class: 'show-edit-actions' }, [
                h(Button, {
                    class: 'primary',
                    onClick: () => {
                        confirmationDialog.destroy();
                        applyShowChanges(updatedShow, original, otherShowsWithTitle, true);
                    },
                }, () => 'Alle hernoemen'),
                h(Button, {
                    class: 'secondary',
                    onClick: () => {
                        confirmationDialog.destroy();
                        applyShowChanges(updatedShow, original, otherShowsWithTitle, false);
                    },
                }, () => 'Alleen deze hernoemen'),
            ]),
        ]);
        return;
    }

    applyShowChanges(updatedShow, original, otherShowsWithTitle, false);
}

function applyShowChanges(
    updatedShow: Show,
    original: Show,
    otherShowsWithTitle: Show[],
    applyTitleToOthers: boolean,
) {
    Object.assign(original, updatedShow);
    if (applyTitleToOthers) {
        otherShowsWithTitle.forEach(candidate => candidate.title = updatedShow.title);
    }
    emit('save');
}
</script>

<template>
    <Teleport to="body">
        <Transition>
            <ModalDialog @dismiss="$emit('dismiss')">
                <h3>Voorstelling bewerken</h3>
                <p style="margin-top: -16px;">{{ show.playlist }}</p>

                <div class="edit-show-form">
                    <div>
                        <div class="label">Titel</div>
                        <Input type="text" class="show-title" spellcheck="false" autocomplete="off" id="show-edit-title"
                            v-model="draft.title" :class="{ 'too-long': draft.title.length > 38 }">
                        </Input>
                    </div>

                    <div class="cols2">
                        <div>
                            <div class="label">Zaal</div>
                            <Input type="text" class="show-auditorium" spellcheck="false" autocomplete="off"
                                id="show-edit-auditorium" :model-value="draft.auditorium"
                                @update:model-value="updateAuditorium">
                            </Input>
                            <Button v-if="draft.auditorium" class="tertiary" style="margin-top: 6px;"
                                @click="auditoriumEditDialogVisible = true">
                                Zaalaanduiding bewerken
                            </Button>
                        </div>
                        <div>
                            <div class="label">Aanvang</div>
                            <InputDate class="show-time" id="show-edit-scheduled-time"
                                :model-value="draft.scheduledTime" @update:model-value="updateScheduledTime"
                                style="width: 100%;">
                            </InputDate>
                        </div>
                    </div>

                    <div>
                        <div class="label">Tijden</div>
                        <div class="cols2 enclose">
                            <div>
                                <div class="label">Start voorprogramma</div>
                                <InputDate class="show-time" id="show-edit-show-time" v-model="draft.showTime"
                                    style="width: 100%;">
                                </InputDate>
                            </div>
                            <div>
                                <div class="label">Start hoofdfilm</div>
                                <InputDate class="show-time" id="show-edit-mainshow-time" v-model="draft.mainShowTime"
                                    style="width: 100%;">
                                </InputDate>
                            </div>
                            <div>
                                <div class="label">Aftiteling</div>
                                <InputDate class="show-time" id="show-edit-credits-time" v-model="draft.creditsTime"
                                    style="width: 100%;">
                                </InputDate>
                            </div>
                            <div>
                                <div class="label">Einde voorstelling</div>
                                <InputDate class="show-time" id="show-edit-end-time" v-model="draft.endTime"
                                    style="width: 100%;">
                                </InputDate>
                            </div>
                        </div>
                    </div>

                    <div>
                        <div class="label">Pauze</div>
                        <div class="cols2 enclose">
                            <div style="grid-column: 1 / -1; margin-bottom: 8px;">
                                <InputSwitch identifier="show-edit-has-intermission"
                                    :model-value="draft.hasIntermission" @update:model-value="updateHasIntermission">
                                    Voorstelling met pauze
                                </InputSwitch>
                            </div>
                            <div>
                                <div class="label">Start pauze</div>
                                <InputDate class="show-time" id="show-edit-intermission-start"
                                    :disabled="!draft.hasIntermission"
                                    :model-value="draft.intermissionTime ?? undefined"
                                    @update:model-value="updateIntermissionTime" style="width: 100%;">
                                </InputDate>
                            </div>
                            <div>
                                <div class="label">Einde pauze</div>
                                <InputDate class="show-time" id="show-edit-intermission-end"
                                    :disabled="!draft.hasIntermission"
                                    :model-value="draft.intermissionEndTime ?? undefined"
                                    @update:model-value="draft.intermissionEndTime = $event ?? null"
                                    style="width: 100%;">
                                </InputDate>
                            </div>
                            <p v-show="draft.hasIntermission" style="grid-column: 1 / -1;">Klopt de pauzetijd niet?
                                <Button class="tertiary" @click="filmEditDialogVisible = true">
                                    Filmgegevens bewerken
                                </Button>.
                            </p>
                        </div>
                    </div>

                    <div class="show-edit-actions">
                        <Button class="primary" @click="save">
                            <Icon>save</Icon> Opslaan
                        </Button>
                        <Button v-if="!isNew" class="secondary" @click="$emit('remove')">
                            <Icon class="delete">delete</Icon> Verwijderen
                        </Button>
                    </div>
                </div>
            </ModalDialog>
        </Transition>
    </Teleport>
    <FilmEditDialog v-if="filmEditDialogVisible && draft" :show="draft" @dismiss="filmEditDialogVisible = false" />
    <AuditoriumEditDialog v-if="auditoriumEditDialogVisible" :auditorium="draft.auditorium"
        @dismiss="auditoriumEditDialogVisible = false" />
</template>

<style scoped>
.edit-show-form {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.cols2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px 8px;
}

.enclose {
    border: 1px solid #ffffff14;
    border-radius: 8px;
    padding: 16px;
}

.show-edit-actions {
    display: flex;
    gap: 8px;
}
</style>
