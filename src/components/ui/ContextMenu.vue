<script setup lang="ts">
import { ref } from 'vue';
import { onClickOutside } from '@vueuse/core';

const props = defineProps<{
    x?: number;
    y?: number;
}>();
const emit = defineEmits<{
    'click-outside': [MouseEvent];
}>();

const target = ref<HTMLElement | null>(null);

onClickOutside(target, (event: MouseEvent) => emit('click-outside', event));
</script>

<template>
    <div class="context-menu" ref="target" :style="{ top: props.y + 'px', left: props.x + 'px' }">
        <slot></slot>
    </div>
</template>

<style>
.context-menu {
    position: fixed;
    min-width: 150px;
    min-height: 32px;

    padding: 4px;

    background-color: light-dark(#fff, #303030);
    color: light-dark(#000, #fff);
    border: 1px solid #ffffff14;
    border-radius: 6px;
    box-shadow: 6px 6px 16px 2px #000000bb;

    overflow: hidden;
    z-index: 10;

    animation: dropdownIn 150ms ease;
}

.context-menu>button {
    display: flex;
    align-items: center;
    justify-content: start;

    height: 32px;
    width: 100%;
    min-width: 250px;

    padding: 8px 16px;

    background-color: light-dark(#fff, #303030);
    color: light-dark(#000, #fff);
    border: none;
    border-radius: 6px;
    font: 500 14px Heebo, arial, sans-serif;

    cursor: pointer;
}

.context-menu>button:hover {
    background-color: light-dark(#f0f0f0, #505050);
}

.context-menu>hr {
    margin-block: 4px;
    border: none;
    border-top: 1px solid #ffffff79;
}

@keyframes dropdownIn {
    0% {
        clip-path: inset(50% 0 0 0 round 6px);
        transform: translateY(-50%);
        opacity: 0;
    }

    99% {
        clip-path: inset(0 0 0 0 round 6px);
    }

    100% {
        clip-path: none;
        transform: translateY(0);
        opacity: 1;
    }
}
</style>