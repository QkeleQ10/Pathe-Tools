<script setup lang="ts">
defineProps<{
    title?: string;
}>();
</script>

<template>
    <div class="waterfall">
        <h4>{{ title }}</h4>
        <div class="waterfall-strip">
            <slot></slot>
        </div>
    </div>
</template>

<style scoped>
.waterfall {
    position: relative;
    display: grid;
    grid-template-columns: 80px 1fr;
    column-gap: 8px;
    align-items: center;
    margin: 0;
    /* padding-block: 6px; */
    border-bottom: 1px solid #ffffff1a;

    &:last-child {
        border-bottom: 0;
    }

    &>h4 {
        margin-top: 0;
        margin-bottom: 0;
        text-align: right;
        text-wrap: balance;
        line-height: 18px;
    }

    .waterfall-strip {
        position: relative;
        height: 50px;
        padding: 4px;
        overflow: hidden;
    }

}
</style>