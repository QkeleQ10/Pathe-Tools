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
    color: currentColor;
    font: 14px Heebo, arial, sans-serif;
    border-radius: 6px;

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
        padding: 6px;
        min-width: min(240px, calc(100vw - 24px));
        max-width: calc(100vw - 24px);
        color: #fff;
        background-color: #303030;
        border: 1px solid #ffffff14;
        border-radius: 8px;
        box-shadow: 6px 6px 16px 2px #000000bb;
        animation: dropdownIn 100ms ease both;
    }

    select option {
        display: flex;
        align-items: center;
        min-height: 38px;
        padding: 6px 12px;
        color: inherit;
        background: transparent;
        font: 500 14px Heebo, Arial, sans-serif;
        border-radius: 6px;
    }

    select option:hover,
    select option:checked {
        background-color: #ffffff14;
    }

    select option:checked {
        font-weight: 600;
    }
}
</style>