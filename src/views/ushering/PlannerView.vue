<script setup lang="ts">
import { computed, inject, ref, useTemplateRef, Ref } from 'vue'
import { useStorage, useDropZone } from '@vueuse/core'
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';

import { Show, UsherShow } from '@/scripts/types.ts'
import { useTmsScheduleStore } from '@/stores/tmsSchedule'
import { usePosScheduleStore } from '@/stores/posSchedule';

import TimetableUploadSection from '@features/sections/TimetableUploadSection.vue';
import PosScheduleUploadSection from '@/components/features/sections/PosScheduleUploadSection.vue';
import ShowsWaterfall from '@/components/features/sections/ShowsWaterfall.vue';
import Waterfall from '@/components/ui/Waterfall.vue';
import ShowsTable from '@/components/features/ushering/planner/ShowsTable.vue';

type ShowWithSeats = Show & { seatsSold: number; seatsTotal: number; occupancy: number };
type AdmitsOverride = Pick<ShowWithSeats, 'seatsSold' | 'seatsTotal'>;

const tmsScheduleStore = useTmsScheduleStore();
const posScheduleStore = usePosScheduleStore();

const internetTime = inject<Ref<Date>>('internetTime');

const colourHueTitle = useStorage('planner-colour-hue-title', false);
const colourSaturationOccupancy = useStorage('planner-colour-saturation-occupancy', false);
const admitsOverrides = ref<Record<string, AdmitsOverride>>({});

const showsWithSeats = computed((): ShowWithSeats[] => {
    return tmsScheduleStore.table.map((show: UsherShow) => {
        const posShow = posScheduleStore.shows.find((s: any) =>
            s.feature._attributes?.title.replace(/[\W_]+/g, '') === show.playlist.replace(/[\W_]+/g, '')
            && s._attributes?.time === format(show.scheduledTime, 'yyyyMMdd HHmm')
        );

        const override = admitsOverrides.value[getAdmitsKey(show)];
        const seatsSold = override?.seatsSold ?? (posShow ? Number(posShow._attributes.seatsSold) : 0);
        const seatsTotal = override?.seatsTotal ?? (posShow ? Number(posShow._attributes.seatsTotal) : 0);
        const occupancy = seatsTotal > 0 ? seatsSold / seatsTotal : 0;

        return {
            ...show,
            seatsSold,
            seatsTotal,
            occupancy
        };
    });
});

const rangeStart = computed(() => {
    if (showsWithSeats.value.length === 0) return new Date();
    const rangeStart = new Date(Math.min(...showsWithSeats.value.map((show: ShowWithSeats) => show.scheduledTime.getTime())));
    rangeStart.setMinutes(rangeStart.getMinutes() - 20);
    return rangeStart;
});

const rangeEnd = computed(() => {
    if (showsWithSeats.value.length === 0) return new Date();
    const rangeEnd = new Date(Math.max(...showsWithSeats.value.map((show: ShowWithSeats) => show.endTime.getTime())));
    rangeEnd.setMinutes(rangeEnd.getMinutes() + 20);
    return rangeEnd;
});

const waterfallMinimumWidth = computed(() => {
    const durationHours = (rangeEnd.value.getTime() - rangeStart.value.getTime()) / 3600000;
    const showCountsByAuditorium = new Map<string, number>();
    for (const show of showsWithSeats.value) {
        const auditorium = show.auditorium || 'Geen zaal';
        showCountsByAuditorium.set(auditorium, (showCountsByAuditorium.get(auditorium) ?? 0) + 1);
    }
    const maximumShowCount = Math.max(1, ...showCountsByAuditorium.values());
    return Math.ceil(Math.max(900, durationHours * 90, maximumShowCount * 140));
});

function normalise(value: number, min: number, max: number): number {
    return max === min ? 0 : (value - min) / (max - min);
}

function normaliseDate(date: Date, minDate: Date = rangeStart.value, maxDate: Date = rangeEnd.value): number {
    return normalise(date.getTime(), minDate.getTime(), maxDate.getTime());
}

const { isOverDropZone } = useDropZone(useTemplateRef('main'), {
    onDrop: (f) => {
        if (f[0].name.endsWith('.xml'))
            posScheduleStore.uploadXml(f);
        else
            tmsScheduleStore.filesUploaded(f);
    },
    multiple: false
})

const titleHueMap = computed(() => {
    const titles = [...new Set(showsWithSeats.value.map(show => show.title).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    return new Map(titles.map((title, index) => [title, (360 / titles.length) * index]));
});

function getTitleHue(title: string): number {
    return titleHueMap.value.get(title) ?? 230;
}

function getOccupancyChroma(occupancy: number): number {
    return occupancy * 132;
}

const showsByExitTime = computed(() =>
    [...showsWithSeats.value].sort((a, b) => a.creditsTime.getTime() - b.creditsTime.getTime())
);

const showsByEntryTime = computed(() =>
    [...showsWithSeats.value].sort((a, b) => a.scheduledTime.getTime() - b.scheduledTime.getTime())
);

const showsWithIntermission = computed(() =>
    showsWithSeats.value.filter(show => show.hasIntermission && show.intermissionTime)
);

const showsWith4dx = computed(() =>
    showsWithSeats.value.filter(show => show.tags.includes('4DX'))
);

function getAdmitsKey(show: Show): string {
    return `${show.feature}|${show.auditorium}|${show.scheduledTime.getTime()}`;
}

function updateAdmits(show: ShowWithSeats, field: keyof AdmitsOverride, value: string) {
    const parsedValue = Number(value);
    if (!Number.isFinite(parsedValue) || parsedValue < 0) return;

    const key = getAdmitsKey(show);
    const current = admitsOverrides.value[key] ?? {
        seatsSold: show.seatsSold,
        seatsTotal: show.seatsTotal,
    };
    admitsOverrides.value[key] = { ...current, [field]: parsedValue };
}
</script>

<template>
    <div ref="main" class="content">
        <div class="layout">

            <main>
                <h1>Planner</h1>
                <p id="upload-hint" v-if="!showsWithSeats.length">Upload eerst een bestand.</p>

                <div class="planner-section">
                    <h3>Werkdruk</h3>
                    <div class="planner-waterfall-scroll">
                    <div class="planner-waterfall-rows" :style="{ minWidth: `${waterfallMinimumWidth}px` }">
                        <Waterfall class="black" title="Ushering">
                        <template v-for="show in showsWithSeats" :key="show.playlist + show.scheduledTime">
                            <div class="exit-workload" :style="{
                                left: (normaliseDate(show.creditsTime) * 100) + '%',
                                width: (normaliseDate(new Date(show.endTime.getTime() + 1200000)) - normaliseDate(show.creditsTime)) * 100 + '%',
                                '--hue': colourHueTitle ? getTitleHue(show.title) : 80,
                                '--chroma': colourSaturationOccupancy ? getOccupancyChroma(show.occupancy) : 50,
                                '--admits': show.occupancy,
                            }">
                            </div>
                        </template>
                        <template v-for="show in showsWithIntermission" :key="show.playlist + show.scheduledTime">
                            <div class="intermission-workload" :style="{
                                left: (normaliseDate(show.intermissionTime) * 100) + '%',
                                width: (normaliseDate(new Date(show.intermissionTime.getTime() + 300000)) - normaliseDate(show.intermissionTime)) * 100 + '%',
                                '--hue': colourHueTitle ? getTitleHue(show.title) : 80,
                                '--chroma': colourSaturationOccupancy ? getOccupancyChroma(show.occupancy) : 50,
                                '--admits': show.occupancy,
                            }">
                            </div>
                        </template>
                        <template v-for="show in showsWith4dx" :key="show.playlist + show.scheduledTime">
                            <div class="plf-workload" :style="{
                                left: (normaliseDate(new Date(show.scheduledTime.getTime() - 900000)) * 100) + '%',
                                width: (normaliseDate(show.mainShowTime) - normaliseDate(new Date(show.scheduledTime.getTime() - 900000))) * 100 + '%',
                                '--hue': colourHueTitle ? getTitleHue(show.title) : 80,
                                '--chroma': colourSaturationOccupancy ? getOccupancyChroma(show.occupancy) : 50,
                                '--admits': show.occupancy,
                            }">
                            </div>
                        </template>
                    </Waterfall>

                        <Waterfall class="black" title="Portier en F&B">
                        <template v-for="show in showsWithSeats" :key="show.playlist + show.scheduledTime">
                            <div class="enter-workload" :style="{
                                left: (normaliseDate(new Date(show.scheduledTime.getTime() - 1200000)) * 100) + '%',
                                width: (normaliseDate(new Date(show.scheduledTime.getTime() + 1200000)) - normaliseDate(new Date(show.scheduledTime.getTime() - 1200000))) * 100 + '%',
                                '--hue': colourHueTitle ? getTitleHue(show.title) : 80,
                                '--chroma': colourSaturationOccupancy ? getOccupancyChroma(show.occupancy) : 50,
                                '--admits': show.occupancy,
                            }">
                            </div>
                        </template>
                    </Waterfall>

                        <Waterfall class="black" title="Totaal">
                        <template v-for="show in showsWithSeats" :key="show.playlist + show.scheduledTime">
                            <div class="exit-workload" :style="{
                                left: (normaliseDate(show.creditsTime) * 100) + '%',
                                width: (normaliseDate(new Date(show.endTime.getTime() + 1200000)) - normaliseDate(show.creditsTime)) * 100 + '%',
                                '--hue': colourHueTitle ? getTitleHue(show.title) : 80,
                                '--chroma': colourSaturationOccupancy ? getOccupancyChroma(show.occupancy) : 50,
                                '--admits': show.occupancy,
                            }">
                            </div>
                        </template>
                        <template v-for="show in showsWithSeats" :key="show.playlist + show.scheduledTime">
                            <div class="enter-workload" :style="{
                                left: (normaliseDate(new Date(show.scheduledTime.getTime() - 1200000)) * 100) + '%',
                                width: (normaliseDate(new Date(show.scheduledTime.getTime() + 1200000)) - normaliseDate(new Date(show.scheduledTime.getTime() - 1200000))) * 100 + '%',
                                '--hue': colourHueTitle ? getTitleHue(show.title) : 80,
                                '--chroma': colourSaturationOccupancy ? getOccupancyChroma(show.occupancy) : 50,
                                '--admits': show.occupancy,
                            }">
                            </div>
                        </template>
                        <template v-for="show in showsWithIntermission" :key="show.playlist + show.scheduledTime">
                            <div class="intermission-workload" :style="{
                                left: (normaliseDate(show.intermissionTime) * 100) + '%',
                                width: (normaliseDate(new Date(show.intermissionTime.getTime() + 300000)) - normaliseDate(show.intermissionTime)) * 100 + '%',
                                '--hue': colourHueTitle ? getTitleHue(show.title) : 80,
                                '--chroma': colourSaturationOccupancy ? getOccupancyChroma(show.occupancy) : 50,
                                '--admits': show.occupancy,
                            }">
                            </div>
                        </template>
                        <template v-for="show in showsWith4dx" :key="show.playlist + show.scheduledTime">
                            <div class="plf-workload" :style="{
                                left: (normaliseDate(new Date(show.scheduledTime.getTime() - 900000)) * 100) + '%',
                                width: (normaliseDate(show.mainShowTime) - normaliseDate(new Date(show.scheduledTime.getTime() - 900000))) * 100 + '%',
                                '--hue': colourHueTitle ? getTitleHue(show.title) : 80,
                                '--chroma': colourSaturationOccupancy ? getOccupancyChroma(show.occupancy) : 50,
                                '--admits': show.occupancy,
                            }">
                            </div>
                        </template>
                        </Waterfall>
                    </div>
                    </div>
                </div>

                <div class="planner-section">
                    <h3>Zalen</h3>
                    <ShowsWaterfall
                        :shows="showsWithSeats"
                        :color-by-title="colourHueTitle"
                        :color-by-occupancy="colourSaturationOccupancy"
                        :selectable="false">
                        <template #show="{ show }">
                            <strong class="show-title">{{ show.title || show.playlist }}</strong>
                            <span class="show-time">
                                {{ format(show.scheduledTime, 'HH:mm', { locale: nl }) }}–{{ format(show.endTime, 'HH:mm', { locale: nl }) }}
                            </span>
                            <span class="admits">
                                <input type="number" min="0" step="1" :value="show.seatsSold"
                                    :aria-label="`${show.title}: toegelaten bezoekers`"
                                    @input="updateAdmits(show, 'seatsSold', ($event.target as HTMLInputElement).value)" />
                                /
                                {{ show.seatsTotal }}
                            </span>
                        </template>
                    </ShowsWaterfall>
                </div>
            </main>

            <SidePanel>
                <div class="flex" style="flex-direction: column;">
                    <TimetableUploadSection />

                    <PosScheduleUploadSection v-show="tmsScheduleStore.table.length" />

                    <Tabs>

                        <Tab value="Uitlopen">
                            <ShowsTable :shows="showsByExitTime" :now="internetTime"
                                :timestamp="posScheduleStore.metadata?.timestamp" />
                        </Tab>

                        <Tab value="Inlopen">
                            <ShowsTable :shows="showsByEntryTime" :now="internetTime"
                                :timestamp="posScheduleStore.metadata?.timestamp" />
                        </Tab>

                        <Tab value="Opties">
                            <fieldset>
                                <legend>Weergave</legend>
                                <InputSwitch v-model="colourHueTitle" identifier="colourHueTitle">
                                    <span>Kleurtint afhankelijk van titel</span>
                                </InputSwitch>
                                <InputSwitch v-model="colourSaturationOccupancy" identifier="colourSaturationOccupancy">
                                    <span>Kleurchroma afhankelijk van bezetting</span>
                                </InputSwitch>
                            </fieldset>
                        </Tab>

                    </Tabs>
                </div>

                <div class="spacer"></div>

                <div class="flex" style="flex-direction: column;">
                </div>
            </SidePanel>

        </div>

        <div v-if="isOverDropZone" class="dropzone">
            Laat los om bestand te uploaden
        </div>
    </div>
</template>

<style scoped>
.planner-section {
    h3 {
        margin-bottom: 8px;
    }
}

.planner-waterfall-scroll {
    max-width: 100%;
    overflow-x: auto;
    padding-bottom: 10px;
}

.planner-waterfall-rows {
    position: relative;
    width: 100%;
    overflow: hidden;
    border: 1px solid #ffffff1a;
    border-radius: 6px;
    background-color: #111316;
}

.waterfall {
    .enter-workload {
        position: absolute;
        background-color: hsl(var(--hue) 50% 30%);
        background-color: lch(50 var(--chroma) var(--hue));
        mask-image: linear-gradient(to right,
                transparent 0%,
                black 40%,
                black 60%,
                transparent 100%);
        mix-blend-mode: screen;
        box-sizing: border-box;
        height: calc(100% - 8px);

        /* transform: scaleX(calc(0.0075 * var(--admits) + 0.167)); */

        opacity: min(calc(var(--admits) + 0.15), 1);
    }

    .plf-workload {
        position: absolute;
        background-color: hsl(var(--hue) 50% 30%);
        background-color: lch(50 var(--chroma) var(--hue));
        /* mask-image: linear-gradient(to right,
                transparent 0%,
                black 40%,
                black 60%,
                transparent 100%); */
        mix-blend-mode: screen;
        box-sizing: border-box;
        height: calc(100% - 8px);

        transform: scaleY(0.5)
            /* scaleX(calc(0.0075 * var(--admits) + 0.167)) */
        ;
        transform-origin: bottom;

        opacity: min(calc(var(--admits) + 0.15), 1);
    }

    .exit-workload {
        position: absolute;
        background-color: hsl(var(--hue) 50% 30%);
        background-color: lch(50 var(--chroma) var(--hue));
        mask-image: linear-gradient(to right,
                black 0%,
                black 50%,
                transparent 100%);
        mix-blend-mode: screen;
        box-sizing: border-box;
        height: calc(100% - 8px);

        /* transform: scaleX(calc(0.0075 * var(--admits) + 0.167)); */
        transform-origin: left;

        opacity: min(calc(var(--admits) + 0.15), 1);
    }

    .intermission-workload {
        position: absolute;
        background-color: hsl(var(--hue) 50% 30%);
        background-color: lch(50 var(--chroma) var(--hue));
        mask-image: linear-gradient(to right,
                black 0%,
                black 50%,
                transparent 100%);
        mix-blend-mode: screen;
        box-sizing: border-box;
        height: calc(100% - 8px);

        transform: scaleY(0.5)
            /* scaleX(calc(0.0075 * var(--admits) + 0.167)) */
        ;
        transform-origin: top;

        opacity: min(calc(var(--admits) + 0.15), 1);
    }
}

.planner-section :deep(.shows-waterfall .show .admits) {
    position: absolute;
    right: 5px;
    bottom: 2px;
    z-index: 1;
    text-align: right;
    opacity: 0.85;

    input[type=number] {
        width: 3.2em;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: right;
    }

    input[type=number]::-webkit-inner-spin-button,
    input[type=number]::-webkit-outer-spin-button {
        -webkit-appearance: none;
        -moz-appearance: none;
        appearance: none;
        margin: 0;
    }
}
</style>
