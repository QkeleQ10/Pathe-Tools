<script setup lang="ts">
import { ref, watch } from 'vue';
import { AnnouncementRule } from '@/scripts/types.ts';
import { getSoundName } from '@/scripts/voices';
import AnnouncementBuilder from './AnnouncementBuilder.vue';

const showAnnouncementBuilder = ref(false);
const showEditDialog = ref(false);

const rules = defineModel<AnnouncementRule[]>()
const emit = defineEmits(['change']);

// Emit a 'change' event whenever the rules array or its items change
watch(rules, (newVal) => emit('change', newVal), { deep: true });

// Function to toggle a rule's enabled state and trigger reactivity
function toggleRule(rule: AnnouncementRule) {
    rule.enabled = !rule.enabled;
    // Trigger the computed setter by reassigning the array
    if (rules.value) {
        rules.value = [...rules.value];
    }
}
const props = defineProps({
    toggleOnly: {
        type: Boolean,
        default: false
    },
})

const properties = {
    scheduledTime: 'inloop',
    showTime: 'start voorprogramma',
    mainShowTime: 'start hoofdfilm',
    intermissionTime: 'pauze',
    creditsTime: 'aftiteling',
    endTime: 'einde voorstelling'
}

const propertiesLong = {
    scheduledTime: 'de aanvangstijd van',
    showTime: 'de start van het voorprogramma van',
    mainShowTime: 'de start van de hoofdfilm van',
    intermissionTime: 'de pauze van',
    creditsTime: 'de aftiteling van',
    endTime: 'het einde van'
}

function formatPreponeTime(preponeMinutes: number): string {
    const totalSeconds = Math.round(Math.abs(preponeMinutes) * 60);
    if (totalSeconds === 0) return 'bij';

    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const duration = [
        ...(minutes ? [`${minutes} min.`] : []),
        ...(seconds ? [`${seconds} s`] : [])
    ].join(' ');

    return `${duration} ${preponeMinutes < 0 ? 'na' : 'vóór'}`;
}

function addRule() {
    const rule: AnnouncementRule = {
        id: Date.now().toString(),
        enabled: false,
        segments: [
            { spriteName: 'doorsopen', offset: 0 },
            { spriteName: 'auditorium#', offset: 0 }
        ],
        trigger: {
            property: 'scheduledTime',
            preponeMinutes: 0
        },
        filter: {
            plfOnly: false,
            withIntermissionOnly: false,
            lastShowOnly: false,
            firstShowOnly: false,
            playlistTitleIncludes: '',
            playlistTitleExcludes: ''
        },
    };
    if (rules.value) {
        rules.value.push(rule);
        showEditDialog.value = true;
    }
}
</script>

<template>
    <ul class="list rule-list" :class="{ 'toggle-only': toggleOnly }">
        <li class="rule" v-for="(rule, i) in rules" :key="rule.id" :class="{ active: rule.enabled }">
            <InputSwitch :identifier="rule.id + 'enabled'" :modelValue="rule.enabled"
                @update:modelValue="toggleRule(rule)">
                {{rule.name || ('\'' + rule.segments.map(segment => getSoundName(segment.spriteName)).join(' ') +
                    '\'')
                }}
            </InputSwitch>

            <small>
                {{ formatPreponeTime(rule.trigger.preponeMinutes) }}
                {{ propertiesLong[rule.trigger.property] }}
                <template v-if="rule.filter.lastShowOnly">de laatste </template>
                <template v-else-if="rule.filter.firstShowOnly">de eerste </template>
                <template v-else>elke </template>
                <template v-if="rule.filter.plfOnly">4DX-voorstelling </template>
                <template v-else>voorstelling </template>
                <template v-if="rule.filter.withIntermissionOnly">met pauze </template>
                <template v-if="rule.filter.playlistTitleIncludes">met <i>{{
                    rule.filter.playlistTitleIncludes
                        }}</i> in de titel
                </template>
                <template v-if="rule.filter.playlistTitleExcludes">zonder <i>{{
                    rule.filter.playlistTitleExcludes }}</i>
                    in de titel
                </template>
            </small>

            <div class="actions" v-if="!toggleOnly && rules">
                <Icon class="edit" @click="showEditDialog = true">
                    edit</Icon>
                <Icon class="delete" @click="rules.splice(i, 1)">
                    delete</Icon>
            </div>

            <Transition>
                <ModalDialog v-if="showEditDialog" @dismiss="showEditDialog = false" class="filters">
                    <h3>Regel bewerken</h3>

                    <em class="label">Trigger</em>
                    <div class="dialog-section-container timing-input">
                        <div style="position: relative;">
                            <Input type="number" :id="rule.id + 'triggerPreponeMinutes'"
                                v-model="rule.trigger.preponeMinutes" style="width: 75px;" />
                            <span class="unit"
                                style="position: absolute; left: 48px; top: 12px; opacity: .5; font-size: 12px;">min.</span>
                        </div>
                        vóór
                        <Select :id="rule.id + 'triggerProperty'" v-model="rule.trigger.property" style="width: 200px;">
                            <option v-for="(value, key) in properties" :key="key" :value="key">
                                {{ value }}
                            </option>
                        </Select>
                    </div>

                    <em class="label">Omroepinhoud</em>
                    <div class="dialog-section-container">
                        '{{rule.segments.map(segment => getSoundName(segment.spriteName)).join(' ')}}'
                        <br>
                        <Button class="tertiary" @click="showAnnouncementBuilder = true">
                            Bewerken
                        </Button>
                    </div>
                    <AnnouncementBuilder v-if="showAnnouncementBuilder" v-model="rule.segments" :auditorium-known="true"
                        :show-actions="false" @dismiss="showAnnouncementBuilder = false" />

                    <em class="label">Voorwaarden</em>
                    <div class="dialog-section-container">
                        <InputCheckbox :identifier="rule.id + 'plfOnly'" v-model="rule.filter.plfOnly">
                            Alleen 4DX-voorstellingen
                        </InputCheckbox>
                        <InputCheckbox :identifier="rule.id + 'withIntermissionOnly'"
                            v-model="rule.filter.withIntermissionOnly">
                            Alleen voorstellingen met pauze
                        </InputCheckbox>
                        <InputCheckbox :identifier="rule.id + 'lastShowOnly'" v-model="rule.filter.lastShowOnly">
                            Alleen de laatste overeenkomst
                        </InputCheckbox>
                        <InputCheckbox :identifier="rule.id + 'firstShowOnly'" v-model="rule.filter.firstShowOnly">
                            Alleen de eerste overeenkomst
                        </InputCheckbox>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                            <InputGroup type="text" :id="rule.id + 'playlistTitleIncludes'"
                                v-model="rule.filter.playlistTitleIncludes">
                                <template #label>Titel moet bevatten</template>
                            </InputGroup>
                            <InputGroup type="text" :id="rule.id + 'playlistTitleExcludes'"
                                v-model="rule.filter.playlistTitleExcludes">
                                <template #label>Titel mag niet bevatten</template>
                            </InputGroup>
                        </div>
                    </div>

                    <div class="buttons" v-if="rules">
                        <Button class="tertiary" @click="rules.splice(i, 1); showEditDialog = false;">
                            Regel verwijderen
                        </Button>
                    </div>
                </ModalDialog>
            </Transition>
        </li>
        <li class="dummy add" v-if="!toggleOnly">
            <Button class="tertiary" @click="addRule">
                Regel toevoegen
            </Button>
        </li>
    </ul>
</template>

<style scoped>
.rule-list {
    &.toggle-only .rule>a>u {
        text-decoration: none;
    }

    &:not(.toggle-only) .rule>a {
        cursor: pointer;

        span {
            text-decoration: underline;
        }
    }
}

.rule {
    position: relative;

    &:not(.active) {

        label.switch-input>:deep(.title) {
            opacity: 0.5;
        }

        small {
            opacity: 0.25;
        }
    }

    &>a {
        display: inline-block;
    }

    small {
        opacity: .75;
    }

    .timing-input {
        display: flex;
        align-items: center;
        justify-content: start;
        gap: 12px;
    }

    .actions {
        position: absolute;
        right: 12px;
        bottom: 8px;
        display: flex;
        gap: 4px;
    }

    .buttons {
        display: flex;
        gap: 8px;
    }
}

.dialog-section-container {
    padding: 1rem;
    padding-block: 8px;
    padding-bottom: 8px;
    margin-top: 6px;
    margin-bottom: 16px;
    border-radius: 6px;
    background-color: #ffffff0d;

    &>p:first-child {
        margin-top: 8px;
    }

    &>.input {
        margin-block: 8px;
    }
}
</style>