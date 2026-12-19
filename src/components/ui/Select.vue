<script setup lang="ts">
const model = defineModel();
defineProps<{ type?: string }>();
</script>

<template>
    <select v-model="model">
        <button>
            <component :is="'selectedcontent'" />
        </button>
        <slot></slot>
    </select>
</template>

<style>
select {
    height: 40px;
    width: 100%;
    padding: 0 12px;
    font: 16px Heebo, arial, sans-serif;
    border: 1px solid #ffffff14;
    background-color: #ffffff06;
    color: currentColor;
    border-radius: 6px;
}

select:focus-visible,
select:open {
    outline: 2px solid var(--yellow2);
}

select option {
    height: 26px;
    background-color: light-dark(#fff, #303030);
    color: light-dark(#000, #fff);
    font: 14px Heebo, arial, sans-serif;

    &:hover {
        background-color: light-dark(#f0f0f0, #505050);
    }

    &:checked {
        background-color: var(--yellow2);
        color: #000;
    }

    &::checkmark {
        content: 'check';
        font-size: 20px;
        font-family: 'Material Symbols Outlined';
        font-weight: 600;
        font-variation-settings:
            'FILL' 0,
            'wght' 700,
            'GRAD' 0,
            'opsz' 20;
    }
}

@supports (appearance: base-select) {
    select {
        appearance: base-select;
        display: flex;
        align-items: center;
    }

    select>button {
        display: flex;
        flex: 1;
        align-items: center;
        min-width: 0;
        height: 100%;
        padding: 0;
        border: 0;
        appearance: none;
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: start;
    }

    select>button>selectedcontent {
        display: block;
    }

    select::picker(select) {
        appearance: base-select;

        margin-block: 6px;

        border: 1px solid var(--yellow2);
        border-radius: 6px;

        clip-path: inset(50% 0 0 0 round 6px);
        transform: translateY(-50%);
        opacity: 0;
        transform-origin: top;
        transition:
            opacity 150ms ease-out,
            clip-path 150ms ease-out,
            transform 150ms ease-out,
            display 150ms allow-discrete,
            overlay 150ms allow-discrete;
    }

    select:open::picker(select) {
        clip-path: inset(0 0 0 0 round 6px);
        transform: translateY(0);
        opacity: 1;
    }

    @starting-style {
        select:open::picker(select) {
            clip-path: inset(50% 0 0 0 round 6px);
            transform: translateY(-50%);
            opacity: 0;
        }
    }
}
</style>