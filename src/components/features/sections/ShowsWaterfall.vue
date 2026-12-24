<script setup lang="ts" generic="T extends Show">
import { computed, inject, ref, Ref } from 'vue';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';
import { useStorage } from '@vueuse/core';
import { Show } from '@/scripts/types';
import Waterfall from '@/components/ui/Waterfall.vue';

const props = withDefaults(defineProps<{
    shows: T[];
    colorByTitle?: boolean;
    colorByOccupancy?: boolean;
    selectable?: boolean;
    contextMenuEnabled?: boolean;
}>(), {
    colorByTitle: true,
    colorByOccupancy: false,
    selectable: true,
    contextMenuEnabled: false,
});

const emit = defineEmits<{
    select: [show: T];
    contextmenu: [show: T, event: MouseEvent];
}>();

defineSlots<{
    show(props: { show: T }): unknown;
}>();

const internetTime = inject<Ref<Date>>('internetTime', ref(new Date()));
const isHovering = ref(false);
const hoverPos = ref(0);
const defaultIntermissionDuration = useStorage('default-intermission-duration', 12);
const specialIntermissionDuration = useStorage('special-intermission-duration', 20);
const minimumWidthPx = 900;
const pixelsPerHour = 60;
const minimumWidthPerShow = 100;

const showsByAuditorium = computed(() => {
    const groups = new Map<string, T[]>();
    for (const show of props.shows) {
        const auditorium = show.auditorium || 'Geen zaal';
        const group = groups.get(auditorium) ?? [];
        group.push(show);
        groups.set(auditorium, group);
    }

    for (const group of groups.values()) {
        group.sort((a, b) => a.scheduledTime.getTime() - b.scheduledTime.getTime());
    }

    return groups;
});

const auditoriums = computed(() => [...showsByAuditorium.value.keys()]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true })));

const rangeStart = computed(() => {
    if (!props.shows.length) return new Date(internetTime.value.getTime() - 20 * 60000);

    const firstShow = props.shows.reduce((earliest, show) =>
        Math.min(earliest, show.scheduledTime.getTime()), Infinity);
    return new Date(firstShow - 20 * 60000);
});

const rangeEnd = computed(() => {
    if (!props.shows.length) return new Date(internetTime.value.getTime() + 20 * 60000);

    const lastShow = props.shows.reduce((latest, show) =>
        Math.max(latest, show.endTime.getTime()), -Infinity);
    return new Date(Math.max(lastShow, rangeStart.value.getTime() + 40 * 60000) + 20 * 60000);
});

const minimumWidth = computed(() => {
    const maximumShowCount = [...showsByAuditorium.value.values()]
        .reduce((maximum, group) => Math.max(maximum, group.length), 1);
    const durationHours = (rangeEnd.value.getTime() - rangeStart.value.getTime()) / 3600000;
    return Math.ceil(Math.max(
        minimumWidthPx,
        maximumShowCount * minimumWidthPerShow,
        durationHours * pixelsPerHour
    ));
});

const titleHueMap = computed(() => {
    const titles = [...new Set(props.shows.map(show => show.title).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    return new Map(titles.map((title, index) => [title, (360 / titles.length) * index]));
});

function normaliseDate(date: Date): number {
    return (date.getTime() - rangeStart.value.getTime())
        / (rangeEnd.value.getTime() - rangeStart.value.getTime());
}

function updateHoverPosition(event: PointerEvent) {
    const rows = event.currentTarget as HTMLElement;
    const strip = rows.querySelector<HTMLElement>('.waterfall-strip');
    if (!strip) return;

    const stripRect = strip.getBoundingClientRect();
    hoverPos.value = Math.max(0, Math.min(1, (event.clientX - stripRect.left) / stripRect.width));
    isHovering.value = true;
}

function stopHovering() {
    isHovering.value = false;
}

function handleShowContextMenu(show: T, event: MouseEvent) {
    if (!props.contextMenuEnabled) return;

    event.preventDefault();
    event.stopPropagation();
    emit('contextmenu', show, event);
}

const nowPosition = computed(() => Math.max(0, Math.min(1, normaliseDate(internetTime.value))));

function getTitleHue(title: string): number {
    return titleHueMap.value.get(title) ?? 230;
}

function getShowStyle(show: T) {
    const hue = props.colorByTitle ? getTitleHue(show.title) : 80;
    const rawOccupancy = 'occupancy' in show ? Number(show.occupancy) : NaN;
    const occupancy = props.colorByOccupancy && Number.isFinite(rawOccupancy)
        ? Math.max(0, Math.min(1, rawOccupancy))
        : null;

    return {
        left: `${normaliseDate(show.scheduledTime) * 100}%`,
        width: `${Math.max(0, normaliseDate(show.endTime) - normaliseDate(show.scheduledTime)) * 100}%`,
        '--hue': hue,
        ...(occupancy === null ? {} : { '--show-background': `lch(50 ${occupancy * 132} ${hue})` }),
    };
}

function getIntermissionStyle(show: T): { left: string; width: string } | null {
    if (!show.hasIntermission || !show.intermissionTime) return null;

    const showDuration = show.endTime.getTime() - show.scheduledTime.getTime();
    if (showDuration <= 0) return null;

    const intermissionEnd = show.intermissionEndTime
        ?? new Date(show.intermissionTime.getTime()
            + (show.playlist.includes('FILM+') ? specialIntermissionDuration.value : defaultIntermissionDuration.value) * 60000);
    const start = Math.max(0, Math.min(1,
        (show.intermissionTime.getTime() - show.scheduledTime.getTime()) / showDuration));
    const end = Math.max(start, Math.min(1,
        (intermissionEnd.getTime() - show.scheduledTime.getTime()) / showDuration));

    return {
        left: `${start * 100}%`,
        width: `${(end - start) * 100}%`,
    };
}
</script>

<template>
    <div class="shows-waterfall">
        <div v-if="!shows.length" class="empty">Geen voorstellingen gepland.</div>
        <div v-else class="waterfall-scroll">
            <div class="marker-label-rail" :style="{ minWidth: `${minimumWidth}px` }">
                <div class="marker-label-track">
                    <span v-if="isHovering" class="marker-label hover-label" :style="{ '--left': `${hoverPos * 100}%` }">
                        {{ format(new Date(rangeStart.getTime() + hoverPos * (rangeEnd.getTime() - rangeStart.getTime())), 'HH:mm', { locale: nl }) }}
                    </span>
                </div>
            </div>
            <div class="waterfall-rows" :style="{ minWidth: `${minimumWidth}px` }"
                @pointermove="updateHoverPosition" @pointerleave="stopHovering">
                <div class="global-marker-track">
                    <div class="global-now-line" :style="{ left: `${nowPosition * 100}%` }"></div>
                    <div v-if="isHovering" class="global-hover-line" :style="{ left: `${hoverPos * 100}%` }"></div>
                </div>
                <Waterfall
                    v-for="auditorium in auditoriums"
                    :key="auditorium"
                    :title="auditorium">
                    <component
                        v-for="show in showsByAuditorium.get(auditorium) ?? []"
                        :key="`${show.playlist}-${show.scheduledTime.getTime()}`"
                        :is="selectable ? 'button' : 'div'"
                        class="show"
                        :class="{ selectable }"
                        :type="selectable ? 'button' : undefined"
                        :role="selectable ? 'button' : undefined"
                        :tabindex="selectable ? 0 : undefined"
                        :title="`${show.title} · ${format(show.scheduledTime, 'HH:mm')}–${format(show.endTime, 'HH:mm')}`"
                        :style="getShowStyle(show)"
                        @contextmenu="handleShowContextMenu(show, $event)"
                        @click="selectable && $emit('select', show)">
                        <slot name="show" :show="show">
                            <span class="show-title">{{ show.playlist || 'Onbekend' }}</span>
                            <span class="show-time">{{ format(show.scheduledTime, 'HH:mm', { locale: nl }) }}–{{ format(show.endTime, 'HH:mm', { locale: nl }) }}</span>
                        </slot>
                        <span v-if="getIntermissionStyle(show)" class="intermission-line"
                            :style="getIntermissionStyle(show) || undefined"></span>
                    </component>
                </Waterfall>
            </div>
        </div>
    </div>
</template>

<style scoped>
.shows-waterfall {
    min-width: 0;
}

.waterfall-scroll {
    max-width: 100%;
    overflow-x: auto;
    /* padding: 2px 4px 10px; */
}

.marker-label-rail {
    position: relative;
    width: 100%;
    height: 1.5em;
}

.marker-label-track {
    position: absolute;
    inset: 0 0 0 88px;
}

.marker-label {
    position: absolute;
    transform: translateX(-50%);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    pointer-events: none;
    top: 0;
    left: min(var(--left), calc(100% - 2.5ch));
}

.waterfall-rows {
    position: relative;
    width: 100%;
    overflow: hidden;
    border: 1px solid #ffffff1a;
    border-radius: 6px;
    background-color: #111316;
}

.global-marker-track {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 88px;
    right: 0;
    pointer-events: none;
    z-index: 3;
}

.global-now-line,
.global-hover-line {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    background-color: white;
    pointer-events: none;
}

.global-now-line {
    z-index: 1;
    background-color: #ff7f7f;
}

.global-hover-line {
    z-index: 2;
}

.show {
    position: absolute;
    top: 4px;
    height: calc(100% - 8px);
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 2px;
    overflow: hidden;
    box-sizing: border-box;
    padding: 2px 5px;
    border: 0;
    border-radius: 3px;
    background-color: var(--show-background, hsl(var(--hue) 50% 30%));
    color: #f7f7f7;
    font: inherit;
    font-size: 12px;
    text-align: left;
    white-space: nowrap;

    .intermission-line {
        position: absolute;
        bottom: 2px;
        height: 6px;
        border-radius: 3px;
        background-color: rgb(255, 255, 255);
        mix-blend-mode: overlay;
        pointer-events: none;
    }

    strong,
    span {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .show-title,
    :deep(.show-title) {
        color: #fff;
        font-weight: 700;
    }

    .show-time,
    :deep(.show-time) {
        color: #dedede;
        font-weight: 400;
    }

    &.selectable {
        cursor: pointer;

        &:hover,
        &:focus-visible {
            outline: 2px solid white;
            outline-offset: -2px;
            z-index: 2;
        }
    }
}

.empty {
    padding: 16px 0;
}
</style>
