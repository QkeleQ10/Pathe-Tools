<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue';

const props = defineProps<{
    open: boolean;
    x: number;
    y: number;
    trigger?: HTMLElement | null;
}>();
const emit = defineEmits<{
    'click-outside': [MouseEvent];
}>();

const target = ref<HTMLElement | null>(null);
const position = ref({ x: props.x, y: props.y });

function isWithin(event: MouseEvent, element: HTMLElement | null): boolean {
    if (!element) return false;
    return event.composedPath().includes(element)
        || (event.target instanceof Node && element.contains(event.target));
}

function onInteractOutside(event: MouseEvent) {
    if (!props.open || isWithin(event, target.value)) return;
    if (event.type === 'click' && isWithin(event, props.trigger ?? null)) return;
    emit('click-outside', event);
}

async function updatePosition() {
    if (position.value.x !== props.x || position.value.y !== props.y) {
        position.value = { x: props.x, y: props.y };
    }
    await nextTick();

    const element = target.value;
    if (!element) return;

    const rect = element.getBoundingClientRect();
    const margin = 12;
    const maxX = Math.max(margin, window.innerWidth - rect.width - margin);
    const maxY = Math.max(margin, window.innerHeight - rect.height - margin);
    const adjustedPosition = {
        x: Math.max(margin, Math.min(props.x, maxX)),
        y: Math.max(margin, Math.min(props.y, maxY)),
    };
    if (position.value.x !== adjustedPosition.x || position.value.y !== adjustedPosition.y) {
        position.value = adjustedPosition;
    }
}

watch(() => [props.open, props.x, props.y], () => {
    if (props.open) void updatePosition();
}, { flush: 'post' });
onMounted(() => {
    document.addEventListener('click', onInteractOutside);
    document.addEventListener('contextmenu', onInteractOutside, true);
    window.addEventListener('resize', updatePosition);
    if (props.open) void updatePosition();
});
onUnmounted(() => {
    document.removeEventListener('click', onInteractOutside);
    document.removeEventListener('contextmenu', onInteractOutside, true);
    window.removeEventListener('resize', updatePosition);
});
</script>

<template>
    <Teleport to="body">
        <Transition name="popover">
            <div v-if="open" ref="target" class="popover" role="menu"
                :style="{ left: `${position.x}px`, top: `${position.y}px` }">
                <slot></slot>
            </div>
        </Transition>
    </Teleport>
</template>

<style>
.popover-enter-active {
    animation: dropdownIn 100ms ease both;
}

.popover-leave-active {
    animation: dropdownOut 100ms ease both;
}

.popover {
    position: fixed;
    z-index: 1000;
    box-sizing: border-box;
    min-width: min(240px, calc(100vw - 24px));
    max-width: calc(100vw - 24px);
    max-height: calc(100vh - 24px);
    overflow: auto;
    padding: 6px;
    border: 1px solid #ffffff14;
    border-radius: 8px;
    background: #303030;
    color: #fff;
    box-shadow: 6px 6px 16px 2px #000000bb;
}

.popover > button {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 38px;
    padding: 6px 12px;
    margin: 0;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: inherit;
    font: 500 14px Heebo, Arial, sans-serif;
    text-align: left;
    cursor: pointer;
}

.popover > button:hover,
.popover > button:focus-visible {
    background: #ffffff14;
}

.popover > button:disabled {
    opacity: .55;
    cursor: wait;
}

.popover > hr {
    margin: 6px 4px;
    border: 0;
    border-top: 1px solid #ffffff26;
}

@keyframes dropdownIn {
    0% {
        clip-path: inset(50% 0 0 0 round 8px);
        transform: translateY(-50%);
        opacity: 0;
    }

    99% {
        clip-path: inset(0 0 0 0 round 8px);
    }

    100% {
        clip-path: none;
        transform: translateY(0);
        opacity: 1;
    }
}

@keyframes dropdownOut {
    0% {
        clip-path: inset(0 0 0 0 round 8px);
        transform: translateY(0);
        opacity: 1;
    }

    100% {
        clip-path: inset(50% 0 0 0 round 8px);
        transform: translateY(-50%);
        opacity: 0;
    }
}
</style>
