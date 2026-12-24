<script setup lang="ts">
const model = defineModel();
defineProps<{ type?: string }>();
</script>

<template>
    <select v-model="model">
        <!-- <selectedcontent></selectedcontent> -->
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
    outline: 1px solid #ffffff14;
}

select option {
    height: 32px;
    background-color: transparent;
    color: light-dark(#000, #fff);
    font: 14px Heebo, arial, sans-serif;
    border-radius: 6px;

    &:hover {
        background-color: light-dark(#f0f0f0, #505050);
    }

    &:checked {
        font-weight: 600;
        outline: 2px solid var(--yellow2);
        outline-offset: -2px;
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

    select::picker(select) {
        appearance: base-select;

        margin-block: 6px;
        padding: 4px;

        background-color: light-dark(#fff, #3a3a3a);
        border: 1px solid #ffffff14;
        border-radius: 6px;
        box-shadow: 2px 2px 8px 2px #00000070;

        transform-origin: top;
        animation: dropdownIn 150ms ease;
    }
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