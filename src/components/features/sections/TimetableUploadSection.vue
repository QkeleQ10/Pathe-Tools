<script setup lang="ts">
import { ref, watch } from 'vue';
import { format, intervalToDuration } from 'date-fns';
import { nl } from 'date-fns/locale';
import { useTmsScheduleStore } from '@/stores/tmsSchedule';
import ShowsEditor from '@/components/features/sections/ShowsEditor.vue';

const store = useTmsScheduleStore();

const showFileTypeNotification = ref(false),
    showDateNotification = ref(false),
    showDataAgeNotification = ref(false);

watch(store, () => {
    if (store.metadata && (
        store.metadata.type.includes('csv') ||
        store.metadata.flags.includes('times-only')
    ))
        showFileTypeNotification.value = true

    else if (store.metadata && (Date.now() - store.table[0].scheduledTime.getTime() > 8 * 60 * 60 * 1000)) // first show started more than 8 hours ago
        showDateNotification.value = true

    else if (store.metadata && (Date.now() - store.metadata.lastModified > 8 * 60 * 60 * 1000)) // file modified more than 8 hours ago
        showDataAgeNotification.value = true

}, { deep: true });

function formatAge(date: Date | number) {
    const duration = intervalToDuration({ start: date, end: Date.now() });

    for (const [key, value] of Object.entries(duration)) {
        if (value > 0) {
            return `${value} ${{ years: "jaar", months: "maanden", days: "dagen", hours: "uur", minutes: "minuten", seconds: "seconden" }[key]}`;
        }
    }
}
</script>

<template>
    <div id="upload">
        <div class="section-content">
            <FileUploadBlock @files-uploaded="store.filesUploaded" accept="text/csv,.csv,text/tsv,.tsv"
                :highlight="!store.table.length">
                <p v-if="store.metadata" style="margin: 0; flex-grow: 1;"
                    :title="[`Bestandsnaam: ${store.metadata.name}`, `Gewijzigd op: ${format(store.metadata.lastModified, 'PPpp', { locale: nl })}`, `Geüpload op: ${format(store.metadata.uploadedDate, 'PPpp', { locale: nl })}`].join('\n')">
                    <span v-if="store.metadata.flags.includes('times-only')">{{ store.metadata.name }}</span>
                    <span v-else-if="store.table.length">
                        Programmering van {{ format(store.table[0].scheduledTime, 'PPPP', { locale: nl }) }}
                    </span>
                    <span v-else>{{ store.metadata.name }}</span>
                    <br>
                    <small>
                        {{ store.table.length }} voorstellingen
                        &bull;
                        Gegevens van {{ format(store.metadata.lastModified, 'PPp', { locale: nl }) }}
                    </small>
                </p>
                <p v-else style="margin: 0; flex-grow: 1;">
                    Geen gegevens
                    <br>
                    <small>Upload een <b>TSV</b>-bestand uit RosettaBridge (optie <b>Dates - ISO</b>) met de knop of
                        door hem hierheen te slepen.</small>
                </p>
                <template #buttons>
                    <InvokableModalDialog dialog-class="timetable-shows-dialog"
                        :dialog-style="{ '--modal-max-width': '1500px' }">
                        <template #button-content>
                            <Icon>view_timeline</Icon> Voorstellingen
                        </template>
                        <template #dialog-content>
                            <ShowsEditor />
                        </template>
                    </InvokableModalDialog>
                    <slot name="buttons"></slot>
                </template>
            </FileUploadBlock>
        </div>

        <Transition>
            <ModalDialog v-if="showFileTypeNotification && store.metadata" @dismiss="showFileTypeNotification = false">
                <h3>Opmerking</h3>
                <p id="file-upload-notice">
                    Je hebt een <span v-if="store.metadata.type.includes('csv')"><b>CSV</b>-</span>bestand
                    <span v-if="store.metadata.flags.includes('times-only')">met de optie <b>Times only</b></span>
                    geüpload. Voor tijdenlijstjes is dat meestal prima, maar soms kunnen er problemen optreden.
                    <br>
                    <br>Kies in RosettaBridge liever
                    <span v-if="store.metadata.flags.includes('times-only')">
                        <em>Dates - ISO</em> in plaats van <i>Dates - Times only</i>.
                    </span>
                    <span v-if="store.metadata.type.includes('csv')">
                        <span v-if="store.metadata.flags.includes('times-only')">
                            <br>Klik dan op
                        </span>
                        <em>TSV</em> in plaats van <i>CSV</i>.
                    </span>
                    Dankjewel!
                </p>
            </ModalDialog>
        </Transition>
        <Transition>
            <ModalDialog v-if="showDateNotification" @dismiss="showDateNotification = false">
                <h3>Voorstellingen in het verleden</h3>
                <p id="file-upload-notice">
                    Het geüploade bestand bevat voorstellingen van
                    {{ format(store.table[0].scheduledTime, 'PPPP', { locale: nl }) }}
                    ({{ formatAge(store.table[0].scheduledTime) }} geleden).
                    Controleer of dit de gewenste datum is.
                </p>
            </ModalDialog>
        </Transition>
        <Transition>
            <ModalDialog v-if="showDataAgeNotification && store.metadata" @dismiss="showDataAgeNotification = false">
                <h3>Verouderde gegevens</h3>
                <p id="file-upload-notice">
                    Het geüploade bestand is aangemaakt op
                    {{ format(store.metadata.lastModified, 'PPPP', { locale: nl }) }}
                    ({{ formatAge(store.metadata.lastModified) }} geleden).
                    De programmering kan veranderd zijn.
                </p>
            </ModalDialog>
        </Transition>
    </div>
</template>

<style scoped>
#upload {
    .floating {
        width: 90%;
        display: flex;
        justify-content: end;
    }
}

#upload-status {
    height: 53px;
    /* float: right; */
    display: flex;
    align-items: center;

    background-color: transparent;
    border: none;
    color: currentColor;
    font: 16px Heebo, arial, sans-serif;
    text-shadow: 0px 0px 8px #000;

    cursor: pointer;

    &:hover,
    &:focus {
        text-decoration: underline;
    }

    #upload-status-light {
        box-shadow: 0px 0px 8px #000;
    }
}

#upload-status-light {
    display: inline-block;
    position: relative;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    margin-right: 10px;
    --background-color: hsl(0, 0%, 55%);
    background-color: var(--background-color);

    &.sent,
    &.received {
        --background-color: hsl(134, 80%, 55%);
    }

    &.error,
    &.send-error,
    &.receive-error {
        --background-color: hsl(354, 80%, 55%);
    }

    &.sending,
    &.receiving {
        --background-color: hsl(208, 80%, 55%);

        &::after {
            content: '';
            border: 2px solid var(--background-color);
            border-radius: 50%;
            position: absolute;
            top: -4px;
            left: -4px;
            right: -4px;
            bottom: -4px;
            animation: pulsate 750ms infinite;
        }
    }

    &.receiving {
        &::after {
            animation: pulsate 750ms infinite reverse;
        }
    }
}

.server-options-container {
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

@keyframes pulsate {
    0% {
        scale: 0.8;
        opacity: 0.0;
    }

    50% {
        opacity: 1.0;
    }

    100% {
        scale: 1.3;
        opacity: 0.0;
    }
}

#file-upload-notice em {
    font-style: normal;
    font-weight: bold;
    color: #a6f678;
}

#file-upload-notice i {
    font-style: normal;
    color: #d78787;
}

.hover-text {
    .text-alt {
        display: none;
    }

    &:hover {
        .text-norm {
            display: none;
        }

        .text-alt {
            display: unset;
        }
    }
}
</style>