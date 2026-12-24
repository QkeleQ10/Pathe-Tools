<template>
    <div class="chip">
        <slot></slot>
    </div>
</template>

<style scoped>
div {
    flex: 0 0 max-content;

    display: flex;
    width: max-content;
    height: max-content;
    gap: 4px;
    align-items: center;
    background-color: #ffc10514;
    background-color: hsl(from var(--yellow2) h s l / 0.1);
    color: var(--yellow2);
    font: 500 14px Heebo, arial, sans-serif;
    line-height: 20px;
    padding: 4px 8px;
    border-radius: 4px;
}

div.secondary {
    background-color: #82828214;
    color: #fff;
}
</style>
