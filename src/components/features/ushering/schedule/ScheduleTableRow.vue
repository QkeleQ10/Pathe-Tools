<script setup lang="ts">
import { ref } from 'vue';
import { useStorage } from '@vueuse/core';
import { format } from 'date-fns';
import { PLF, UsherShow } from '@/scripts/types.ts';
import { getDefaultScheduleAuditoriumName } from '@/scripts/auditoriums.ts';
import { colTypes } from './ColsBuilder.vue';
import ShowEditDialog from '@/components/features/sections/ShowEditDialog.vue';
import FilmEditDialog from '@/components/features/sections/FilmEditDialog.vue';
import AuditoriumEditDialog from '@/components/features/sections/AuditoriumEditDialog.vue';

import Icon4dx from '@/assets/symbols/Icon4dx.vue';
import IconImax from '@/assets/symbols/IconImax.vue';
import IconDolbyCinema from '@/assets/symbols/IconDolbyCinema.vue';
import IconDolbyAtmos from '@/assets/symbols/IconDolbyAtmos.vue';
import IconScreenx from '@/assets/symbols/IconScreenx.vue';

const props = defineProps<{
    show: UsherShow;
    sortBy: "scheduledTime" | "creditsTime";
    columns: { type: string; width: number }[];
}>();

const auditoriumMappings = useStorage<Record<string, string>>('schedule-auditorium-mappings', {});

const displayPreshowDuration = useStorage('show-preshow-duration', 1);
const displayCreditsDuration = useStorage('show-credits-duration', 1);
const shortGapInterval = useStorage('short-gap-interval', 10);
const longGapInterval = useStorage('long-gap-interval', 35);

const plfTypes = useStorage<Record<PLF, boolean>>('plf-types', {
    '4DX': true,
    'DOLBY': false,
    'ATMOS': false,
    'IMX': false,
    'SCREENX': false,
})

const contextMenuVisible = ref(false);
const contextMenuX = ref(0);
const contextMenuY = ref(0);
const contextMenuTrigger = ref<HTMLElement | null>(null);
const printRow = ref(true);
const showEditDialogVisible = ref(false);
const filmEditDialogVisible = ref(false);
const auditoriumEditDialogVisible = ref(false);

function displayContextMenu(event: MouseEvent) {
    event.preventDefault();
    contextMenuTrigger.value = event.currentTarget as HTMLElement;
    contextMenuX.value = event.clientX;
    contextMenuY.value = event.clientY;
    contextMenuVisible.value = true;
}

function openShowEditDialog() {
    contextMenuVisible.value = false;
    showEditDialogVisible.value = true;
}

function openFilmEditDialog() {
    contextMenuVisible.value = false;
    filmEditDialogVisible.value = true;
}

function openAuditoriumEditDialog() {
    contextMenuVisible.value = false;
    auditoriumEditDialogVisible.value = true;
}

const plfIcons: Record<PLF, any> = {
    '4DX': Icon4dx,
    'DOLBY': IconDolbyCinema,
    'ATMOS': IconDolbyAtmos,
    'IMX': IconImax,
    'SCREENX': IconScreenx,
}
</script>

<template>
    <tr :class="{
        targeting: contextMenuVisible,
        'no-print': !printRow,
        italic: show.plfs.some(plf => plfTypes[plf]),
        bold: show.featureRating === '16' || show.featureRating === '18',
        'final-show': !show.nextStartTime
    }" @contextmenu="displayContextMenu">
        <template v-for="col in columns" :key="col.type">
            <td nowrap :class="{
                ['td-' + col.type]: true,
                translucent: col.type === 'ageRating' && ['AL', '6', '9', '12', '14'].includes(show.featureRating)
            }" :style="col.type === 'nextStartTime' ? 'font-weight: normal; font-style: normal;' : ''">

                <template v-if="col.type === 'scheduledTime'">

                    <span contenteditable>
                        {{ show.scheduledTime
                            ? format(show.scheduledTime, 'HH:mm')
                            : '' }}
                    </span>
                    <span class="preshow-duration" contenteditable v-if="
                        show.scheduledTime &&
                        ((displayPreshowDuration === 1 && show.plfs.some(plf => plfTypes[plf])) ||
                            displayPreshowDuration === 2)">
                        +{{ Math.round((show.mainShowTime.getTime() - show.scheduledTime.getTime()) /
                            60000) }}
                    </span>

                </template>

                <template v-else-if="col.type === 'creditsTime'">

                    <component class="plf-icon" v-for="plf in show.nearbyPLFs" :is="plfIcons[plf]" :key="plf"
                        v-if="sortBy === 'creditsTime'" />

                    <div class="double-usherout"
                        v-if="sortBy === 'creditsTime' && show.timeToNextUsherout <= shortGapInterval * 60000 && shortGapInterval > 0">
                    </div>
                    <div class="long-gap"
                        v-if="sortBy === 'creditsTime' && show.timeToNextUsherout >= longGapInterval * 60000 && longGapInterval > 0">
                    </div>
                    <div class="plf-overlap" v-if="show.overlapWithPLF"></div>
                    <span class="credits-time">
                        <span contenteditable
                            :style="{ opacity: show.creditsTime.getTime() === show.endTime.getTime() ? '.5' : '1' }">
                            {{ show.creditsTime
                                ? format(show.creditsTime, 'HH:mm:ss')
                                : '' }}
                        </span>
                        <span class="credits-duration" contenteditable
                            v-if="(show.creditsTime && show.endTime) && ((displayCreditsDuration === 1 && show.hasCreditsStinger) || displayCreditsDuration === 2)">
                            +{{ Math.round((show.endTime.getTime() - show.creditsTime.getTime()) /
                                60000) }}
                        </span>
                    </span>
                    <Icon v-if="!show.nextStartTime" class="final-show">dark_mode</Icon>

                </template>

                <template v-else-if="col.type === 'title'">

                    <span contenteditable>
                        {{colTypes.find(c => c.value === col.type).content(show)}}
                    </span>

                    <span contenteditable>
                        {{ show.tags.join(' ') }}
                    </span>

                </template>

                <template v-else-if="col.type === 'auditorium'">
                    <span contenteditable>
                        {{ auditoriumMappings?.[show.auditorium] ||
                            getDefaultScheduleAuditoriumName(show.auditorium) }}
                    </span>
                </template>

                <template v-else>
                    <span contenteditable>
                        {{colTypes.find(c => c.value === col.type).content(show)}}
                    </span>
                </template>

            </td>
        </template>
    </tr>

    <Popover :open="contextMenuVisible" :trigger="contextMenuTrigger" @click-outside="contextMenuVisible = false"
        :x="contextMenuX" :y="contextMenuY">
        <button @click="printRow = !printRow; contextMenuVisible = false">
            <!-- <div class="check" :class="{ 'empty': printRow }"></div> -->
            Deze regel verbergen
        </button>
        <hr>
        <button @click="openShowEditDialog">
            Voorstelling bewerken
        </button>
        <button @click="openFilmEditDialog">
            Filmgegevens bewerken
        </button>
        <button v-if="show.auditorium" @click="openAuditoriumEditDialog">
            Zaalaanduiding bewerken
        </button>
    </Popover>

    <ShowEditDialog v-if="showEditDialogVisible" :show="show.sourceShow ?? show" :is-new="false"
        @save="showEditDialogVisible = false" @remove="printRow = false; showEditDialogVisible = false"
        @dismiss="showEditDialogVisible = false" />
    <FilmEditDialog v-if="filmEditDialogVisible" :show="show" @dismiss="filmEditDialogVisible = false" />
    <AuditoriumEditDialog v-if="auditoriumEditDialogVisible" :auditorium="show.auditorium"
        @dismiss="auditoriumEditDialogVisible = false" />
</template>

<style scoped>
tr {
    font: inherit;
    height: var(--row-height);
    background-color: var(--row-color);

    &:nth-of-type(even) {
        background-color: var(--banded-row-color);
    }

    &.no-print {
        display: none;
    }

    &.targeting {
        background-color: #ffc52631;
        background-color: hsl(from var(--yellow1) h s l / 0.19);
    }

    &.italic {
        font-style: italic;
    }

    &.bold {
        font-weight: bold;
    }
}

tr:first-of-type>td .plf-icon {
    transform: translateY(50%);
}

td {
    position: relative;
    padding: 0 6px;
    vertical-align: middle;

    .plf-icon {
        position: absolute;
        top: 0;
        left: -2.75em;
        max-height: .8em;
        max-width: 2.2em;
        translate: 0 -50%;
        fill: var(--color);
    }

    .double-usherout {
        position: absolute;
        top: 50%;
        left: 0em;
        height: 100%;
        width: 1.76em;
        border-radius: 50%;
        outline: 2px solid var(--color);
        clip-path: inset(-.24em calc(100% - 5px) -.24em -.24em);
        opacity: .5;
    }

    .long-gap {
        position: absolute;
        bottom: -1px;
        left: 0em;
        width: 4.96em;
        border-bottom: 2px dotted var(--color);
        opacity: .5;
    }

    .plf-overlap {
        position: absolute;
        top: 0;
        bottom: 0;
        left: -0.5em;
        border-left: 2px dashed var(--color);
        opacity: .5;
    }

    .credits-duration,
    .preshow-duration {
        opacity: .4;
        font-weight: normal;
        font-style: normal;
    }

    .nicam-icon {
        fill: var(--color);
        position: absolute;
        top: 50%;
        left: 50%;
        translate: -50% -50%;
        width: 1.28em;
        height: 1.28em;
    }

    .final-show {
        position: absolute;
        left: -1em;
        --size: 12px;
        opacity: .5;
    }
}

.td-auditorium {
    overflow: hidden;
}

.td-mainShowTime,
.td-endTime,
.td-nextStartTime {
    opacity: .5;
}

.td-title {
    display: flex;
    align-items: center;
    height: var(--row-height);

    &>span:first-child {
        flex: 1;

        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    &>span:last-child {
        margin-left: auto;
    }
}

.td-ageRating {
    text-align: end;
    padding-left: 0;
}

[contenteditable]:hover {
    outline: 1px solid #ffffff88;
    outline-offset: -1px;
    background-color: #ffc52631;
    background-color: hsl(from var(--yellow1) h s l / 0.19);
}

[contenteditable]:focus-visible {
    outline: 1px solid var(--yellow1);
    outline-offset: -1px;
    background-color: #ffc52631;
    background-color: hsl(from var(--yellow1) h s l / 0.19);
}
</style>