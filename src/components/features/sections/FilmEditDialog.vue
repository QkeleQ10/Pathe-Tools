<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { Show } from '@/scripts/types';
import { FilmInfo, getCplPrefix, useFilmInfoStore } from '@/stores/filmInfo';
import { useAuthStore } from '@/stores/auth';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';

const props = defineProps<{
    show: Show;
}>();

defineEmits<{
    dismiss: [];
}>();

const filmInfoStore = useFilmInfoStore();
const auth = useAuthStore();
const filmInfos = ref<FilmInfo[]>([]);
const draft = ref<FilmInfo | null>(null);
const intermissionInput = ref('');
const loading = ref(true);
const loadError = ref<string | null>(null);
const saving = ref(false);
const saveError = ref<string | null>(null);
const saved = ref(false);
const intermissionInputIsValid = computed(() =>
    intermissionInput.value === '' || parseIntermissionTime(intermissionInput.value) !== null
);

const relatedFilmInfos = computed(() => {
    const showPrefix = getCplPrefix(props.show.feature);

    return filmInfos.value
        .filter(filmInfo => getCplPrefix(filmInfo.cpl) === showPrefix)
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
                updatedBy: '',
                updatedByProfile: null,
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

function getUpdatedByName(filmInfo: FilmInfo): string {
    if (!filmInfo.updatedBy) return 'administrator';
    return filmInfo.updatedByProfile?.username || 'Onbekende gebruiker';
}

async function saveFilmInfo() {
    if (!draft.value || !auth.user || saving.value) return;

    saving.value = true;
    saveError.value = null;
    saved.value = false;
    try {
        const savedFilmInfo = await filmInfoStore.saveFilmInfo(draft.value);
        draft.value = { ...savedFilmInfo };
        filmInfos.value = [...filmInfoStore.records];
        intermissionInput.value = savedFilmInfo.intermissionTimeMs === null
            ? ''
            : formatMilliseconds(savedFilmInfo.intermissionTimeMs);
        saved.value = true;
    } catch (cause) {
        saveError.value = cause instanceof Error ? cause.message : String(cause);
    } finally {
        saving.value = false;
    }
}

</script>

<template>
    <Teleport to="body">
        <Transition>
            <ModalDialog @dismiss="$emit('dismiss')">
                <h3>Filmgegevens bewerken</h3>
                <p style="margin-top: -16px;">{{ show.title }}</p>

                <p v-if="loading">Filmgegevens laden…</p>
                <p v-else-if="loadError" role="alert">
                    Filmgegevens konden niet worden geladen: {{ loadError }}
                </p>
                <template v-else>

                    <div class="film-info-list">

                        <em class="label">Deze CPL</em>
                        <div class="section" v-if="draft">
                            <h4><code>{{ draft.cpl }}</code></h4>
                            <small v-if="hasExactMatch" class="film-info-author">
                                <img v-if="draft.updatedByProfile?.avatarUrl" :src="draft.updatedByProfile.avatarUrl">
                                <span>
                                    Ingediend door {{ getUpdatedByName(draft) }}
                                    op {{ format(draft.updatedAt, 'PPPp', { locale: nl }) }}
                                </span>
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
                                <Button class="primary" :disabled="!auth.user || saving || !intermissionInputIsValid"
                                    @click="saveFilmInfo">
                                    <Icon>save</Icon> Opslaan
                                </Button>
                            </div>
                            <p v-if="!intermissionInputIsValid" role="alert" class="error">
                                Vul de pauzetijd in als HH:MM:SS.
                            </p>
                            <p v-if="!auth.user" class="hint">
                                Log in om filmgegevens op te slaan.
                            </p>
                            <p v-if="saveError" role="alert" class="error">Filmgegevens konden niet worden opgeslagen:
                                {{ saveError }}
                            </p>
                            <p v-else-if="saved" role="status" class="hint">Filmgegevens opgeslagen.</p>
                        </div>


                        <template v-if="otherFilmInfos.length">
                            <em class="label">Andere CPL's</em>
                            <div class="section">
                                <p v-if="!hasExactMatch">Dit zijn gegevens van andere CPL's van dezelfde film.<br>
                                    Omdat er geen gegevens zijn ingediend voor de CPL van de gekozen voorstelling,
                                    worden de best beschikbare gegevens gebruikt (bovenste in deze lijst).</p>
                                <p v-else>Dit zijn gegevens van andere CPL's van dezelfde film. Deze worden
                                    gebruikt als er geen gegevens zijn voor de CPL van deze voorstelling.</p>
                                <div v-for="filmInfo in otherFilmInfos" :key="filmInfo.cpl" class="film-info-entry">
                                    <h4><code>{{ filmInfo.cpl }}</code></h4>
                                    <small class="film-info-author">
                                        <img v-if="filmInfo.updatedByProfile?.avatarUrl"
                                            :src="filmInfo.updatedByProfile.avatarUrl">
                                        <span>
                                            Ingediend door {{ getUpdatedByName(filmInfo) }}
                                            op {{ format(filmInfo.updatedAt, 'PPPp', { locale: nl }) }}
                                        </span>
                                    </small>
                                    <div class="cols2">
                                        <div>
                                            <div class="label">Pauzetijd</div>
                                            <template v-if="filmInfo.intermissionTimeMs !== null">
                                                <div>
                                                    {{ formatMilliseconds(filmInfo.intermissionTimeMs) }} vanaf start
                                                    hoofdfilm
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

                    </div>
                </template>
            </ModalDialog>
        </Transition>
    </Teleport>
</template>

<style scoped>
.section {
    padding: 16px;
    margin-top: 6px;
    margin-bottom: 16px;
    border-radius: 6px;
    background-color: #ffffff0d;

    *>p:first-child {
        margin-top: 0;
    }
}

h4 {
    font-size: 14px;
    word-break: break-all;
    text-wrap: balance;
    margin: 0;
}

small {
    color: #808080;
}

.film-info-author {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 4px;
}

.film-info-author img {
    width: 22px;
    height: 22px;
    border-radius: 4px;
    object-fit: cover;
}

.film-info-entry {
    margin-top: 16px;
    padding-top: 16px;
    border-top: 1px solid #ffffff14;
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

.hint {
    color: #ffffffa6;
}

.error {
    color: #ff8a8a;
    overflow-wrap: anywhere;
}
</style>
