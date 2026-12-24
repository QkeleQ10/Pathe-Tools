<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { Show } from '@/scripts/types';
import { FilmInfo, useFilmInfoStore } from '@/stores/filmInfo';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';

const props = defineProps<{
    show: Show;
}>();

defineEmits<{
    dismiss: [];
}>();

const filmInfoStore = useFilmInfoStore();
const filmInfos = ref<FilmInfo[]>([]);
const draft = ref<FilmInfo | null>(null);
const intermissionInput = ref('');
const loading = ref(true);
const loadError = ref<string | null>(null);

const relatedFilmInfos = computed(() => {
    const showPrefix = props.show.feature.trim().toUpperCase().split('_')[0];

    return filmInfos.value
        .filter(filmInfo => filmInfo.cpl.trim().toUpperCase().split('_')[0] === showPrefix)
        .sort((a, b) => {
            const aIsExactMatch = a.cpl === props.show.feature;
            const bIsExactMatch = b.cpl === props.show.feature;
            if (aIsExactMatch !== bIsExactMatch) return aIsExactMatch ? -1 : 1;
            return Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
                || a.cpl.localeCompare(b.cpl);
        });
});

const hasExactMatch = computed(() =>
    relatedFilmInfos.value.some(filmInfo => filmInfo.cpl === props.show.feature)
);

const otherFilmInfos = computed(() =>
    relatedFilmInfos.value.filter(filmInfo => filmInfo.cpl !== props.show.feature)
);

onMounted(async () => {
    try {
        await filmInfoStore.loadFilmInfo();
        filmInfos.value = [...filmInfoStore.records];

        const exactMatch = filmInfos.value.find(filmInfo => filmInfo.cpl === props.show.feature);
        draft.value = exactMatch
            ? { ...exactMatch }
            : {
                cpl: props.show.feature,
                hasCreditsStinger: null,
                intermissionTimeMs: null,
                updatedAt: '',
            };
        intermissionInput.value = draft.value.intermissionTimeMs === null
            ? ''
            : formatMilliseconds(draft.value.intermissionTimeMs);
    } catch (error) {
        loadError.value = error instanceof Error ? error.message : String(error);
    } finally {
        loading.value = false;
    }
});

function updateIntermissionTime(value: string | number) {
    if (!draft.value) return;

    intermissionInput.value = String(value);
    draft.value.intermissionTimeMs = parseIntermissionTime(intermissionInput.value);
}

function parseIntermissionTime(value: string): number | null {
    const match = /^(\d{2,}):([0-5]\d):([0-5]\d)$/.exec(value);
    if (!match) return null;

    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    const seconds = Number(match[3]);
    const milliseconds = ((hours * 60 + minutes) * 60 + seconds) * 1000;

    return Number.isSafeInteger(milliseconds) ? milliseconds : null;
}

function formatMilliseconds(ms: number): string {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
    const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
    const seconds = String(totalSeconds % 60).padStart(2, '0');

    return `${hours}:${minutes}:${seconds}`;
}

</script>

<template>
    <Teleport to="body">
        <Transition>
            <ModalDialog @dismiss="$emit('dismiss')">
                <h3>Filmgegevens bewerken</h3>
                <p style="margin-top: -16px;">{{ show.title }}</p>

                <p>
                    Er wordt gewerkt aan deze functionaliteit! Je kunt nog niet opslaan.
                </p>

                <p v-if="loading">Filmgegevens laden…</p>
                <p v-else-if="loadError" role="alert">
                    Filmgegevens konden niet worden geladen: {{ loadError }}
                </p>
                <template v-else>

                    <div class="film-info-list">
                        <div v-if="draft && show.feature" class="film-info-entry primary">
                            <div class="flex">
                                <code>{{ draft.cpl }}</code>
                                <Chip>Deze CPL</Chip>
                            </div>
                            <small v-if="hasExactMatch">
                                Bijgewerkt op {{ format(draft.updatedAt, 'PPPp', { locale: nl }) }}
                            </small>
                            <small v-else>Er is nog niets ingediend voor deze CPL</small>

                            <div class="cols2">
                                <div>
                                    <InputGroup type="text" id="film-intermission-time" inputmode="numeric"
                                        :model-value="intermissionInput" placeholder="HH:MM:SS"
                                        @update:model-value="updateIntermissionTime">
                                        <template #label>Pauzetijd</template>
                                        <span class="unit">vanaf start hoofdfilm</span>
                                    </InputGroup>
                                    <!-- <small v-if="draft.intermissionTimeMs !== null">
                                        {{ draft.intermissionTimeMs }} ms
                                    </small> -->
                                </div>
                                <div>
                                    <div class="label">Trage uitloop</div>
                                    <Select v-model="draft.hasCreditsStinger">
                                        <option :value="null">Onbekend</option>
                                        <option :value="true">Ja</option>
                                        <option :value="false">Nee</option>
                                    </Select>
                                    <small>
                                        Of bezoekers geneigd zijn te blijven zitten, bijvoorbeeld bij een
                                        post-credits-scène.
                                    </small>
                                </div>
                            </div>

                            <div class="film-edit-actions">
                                <Button class="primary" disabled>
                                    <Icon>save</Icon> Opslaan
                                </Button>
                            </div>
                        </div>

                        <div v-for="filmInfo in otherFilmInfos" :key="filmInfo.cpl" class="film-info-entry">
                            <div class="flex">
                                <code>{{ filmInfo.cpl }}</code>
                            </div>
                            <small>Bijgewerkt op {{ format(filmInfo.updatedAt, 'PPPp', { locale: nl }) }}</small>

                            <div class="cols2">
                                <div>
                                    <div class="label">Pauzetijd</div>
                                    <template v-if="filmInfo.intermissionTimeMs !== null">
                                        <div>
                                            {{ formatMilliseconds(filmInfo.intermissionTimeMs) }} vanaf start hoofdfilm
                                            <!-- <small>({{ filmInfo.intermissionTimeMs }} ms)</small> -->
                                        </div>
                                    </template>
                                    <template v-else>
                                        <div>Onbekend</div>
                                    </template>
                                </div>
                                <div>
                                    <div class="label">Trage uitloop</div>
                                    <div>{{ filmInfo.hasCreditsStinger === null ? 'Onbekend' :
                                        filmInfo.hasCreditsStinger
                                            ?
                                            'Ja' : 'Nee' }}</div>
                                </div>
                            </div>
                        </div>

                    </div>
                </template>
            </ModalDialog>
        </Transition>
    </Teleport>
</template>

<style scoped>
.film-info-entry {
    display: flex;
    flex-direction: column;
    gap: 8px;
    border: 1px solid #ffffff14;
    border-radius: 6px;
    padding: 12px 16px;
    margin-block: 12px;

    &.primary {
        border: none;
        background-color: #ffffff0d;
    }

    .flex code {
        word-break: break-all;
    }

    .chip {
        display: inline-flex;
        float: right;
    }

    small {
        opacity: .5;
    }
}

.cols2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-block: 12px;
}

.film-edit-actions {
    display: flex;
    gap: 8px;
}
</style>
