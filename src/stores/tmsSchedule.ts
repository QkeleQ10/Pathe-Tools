import { ref, h } from 'vue'
import { useStorage } from '@vueuse/core';
import { defineStore } from 'pinia'
import { FileMetadata, PLF, Show } from '@/scripts/types.ts'
import { showDialog } from '@/scripts/dialogManager';
import { getAuditoriumNumber } from '@/scripts/auditoriums';
import { useFilmInfoStore } from '@/stores/filmInfo';

interface TmsScheduleJson {
    timetable: Show[],
    metadata: FileMetadata
}

export const useTmsScheduleStore = defineStore('tmsSchedule', () => {
    const filmInfoStore = useFilmInfoStore();
    const useSupabaseIntermissionTime = useStorage('use-supabase-intermission-time1', true);

    const table = ref<Show[]>([]);
    const metadata = ref<FileMetadata | null>(null);
    const status = ref<'no-connection' | 'no-credentials' | 'sending' | 'sent' | 'send-error' | 'receiving' | 'received' | 'receive-error' | 'error'>('no-connection');
    const flags = ref<string[]>([]);

    async function filesUploaded(fileList: File[] | FileList | null) {
        try {
            const file = Array.isArray(fileList) ? fileList[0] : fileList?.item(0);
            if (!file) throw new Error("No file provided");

            let json: TmsScheduleJson;
            try {
                json = await transformToJson(file);
            } catch (error) {
                throw new Error("Error transforming file to JSON: " + (error instanceof Error ? error.message : String(error)));
            }
            try {
                await importJson(json);
            } catch (error) {
                throw new Error("Error importing JSON: " + (error instanceof Error ? error.message : String(error)));
            }
        } catch (error) {
            console.error("Error processing file:", error);
            // alert(`Fout bij verwerken van bestand: ${error.message}`);

            showDialog([
                h('h3', "Fout"),
                h('p', [
                    "Fout bij verwerken van bestand.", h('br'),
                    h('code', (error instanceof Error ? error.message : String(error)))
                ])
            ])
            throw error;
        }
    }

    async function importJson(json: TmsScheduleJson): Promise<void> {
        if (!json || !Object.values(json)?.[0] || !('timetable' in json) || !('metadata' in json)) {
            throw new Error('Invalid JSON format');
        }

        const parsedTable = json.timetable.map(obj => {
            let { title, tags, plfs } = extractTags(obj.playlist);

            return {
                ...obj,
                title,
                tags,
                plfs,
                hasCreditsStinger: obj.hasCreditsStinger ?? false,
                scheduledTime: obj.scheduledTime && new Date(obj.scheduledTime),
                showTime: obj.showTime && new Date(obj.showTime),
                mainShowTime: obj.mainShowTime && new Date(obj.mainShowTime),
                intermissionTime: obj.intermissionTime ? new Date(obj.intermissionTime) : null,
                intermissionEndTime: obj.intermissionEndTime ? new Date(obj.intermissionEndTime) : null,
                creditsTime: obj.creditsTime && new Date(obj.creditsTime),
                endTime: obj.endTime && new Date(obj.endTime)
            }
        });

        const shiftedTable = shouldShiftToToday() ? shiftScheduleToToday(parsedTable) : parsedTable;
        const filmInfos = await Promise.all(
            shiftedTable.map(show => filmInfoStore.getFilmInfo(show.feature))
        );

        const enrichedTable = shiftedTable.map((show, index) => {
            const filmInfo = filmInfos[index];
            if (!filmInfo) {
                console.warn(`No film info found for CPL ${show.feature}`);
                return {
                    ...show,
                    intermissionTime: null,
                    hasCreditsStinger: false,
                };
            }

            let intermissionTime: Date | null = null;
            if (useSupabaseIntermissionTime.value && filmInfo.intermissionTimeMs !== null) {
                // TODO: Currently opt-in during testing phase!
                // TODO: Verify what intermissionTimeMs is relative to.
                intermissionTime = new Date(show.mainShowTime.getTime() + filmInfo.intermissionTimeMs);
            }

            return {
                ...show,
                intermissionTime,
                hasCreditsStinger: filmInfo.hasCreditsStinger === true,
            };
        });

        table.value = enrichedTable;
        metadata.value = json.metadata;
    }

    async function transformToJson(file: File): Promise<TmsScheduleJson> {
        return new Promise<TmsScheduleJson>(async (resolve, reject) => {
            flags.value = [];

            if (!file || !(isCsvFile(file) || isTsvFile(file))) return reject(new Error('Invalid file type'));

            const text = await file.text();
            const rows = text.split('\n');
            const headers = splitData(rows[0]);

            const parsedTable = rows
                .slice(1)
                .map(row => {
                    const data = splitData(row);
                    return headers.reduce((obj, header, index) => {
                        obj[header.trim()] = data[index]?.trim();
                        return obj;
                    }, {} as Record<string, string>);
                })
                .filter(obj => ['TMS-BLACK', 'DC Daily Startup', 'DC Daily Shutdown'].every(str => !obj.PLAYLIST.includes(str)))
                .map(obj => {
                    let { title, tags, plfs } = extractTags(obj.PLAYLIST);

                    const show: Show = {
                        title,
                        tags,
                        plfs,
                        playlist: obj.PLAYLIST,
                        feature: obj.FEATURE,
                        featureRating: obj.FEATURE_RATING,
                        auditorium: obj.AUDITORIUM,
                        auditoriumNumber: auditoriumToNumber(obj.AUDITORIUM),
                        scheduledTime: timeStringToDate(obj.SCHEDULED_TIME),
                        showTime: timeStringToDate(obj.SHOW_TIME),
                        mainShowTime: timeStringToDate(obj.FEATURE_TIME),
                        intermissionTime: null,
                        intermissionEndTime: null,
                        creditsTime: timeStringToDate(obj.CREDITS_TIME) || timeStringToDate(obj.END_TIME),
                        endTime: timeStringToDate(obj.END_TIME),
                        duration: obj.DURATION,
                        hasIntermission: obj.PLAYLIST.includes('PAUZE'),
                        hasCreditsStinger: false,
                    };

                    return show;
                });

            resolve({
                timetable: parsedTable,
                metadata: {
                    name: file.name,
                    type: file.type,
                    lastModified: file.lastModified,
                    uploadedDate: Date.now(),
                    size: file.size,
                    flags: flags.value,
                }
            });
        });
    }

    function isCsvFile(file: File): boolean {
        return file.type === 'text/csv' || file.name.endsWith('.csv');
    }

    function isTsvFile(file: File): boolean {
        return file.type === 'text/tsv' || file.name.endsWith('.tsv');
    }

    function splitTsv(str: string): string[] {
        const regex = /"([^"]*)"/g;
        let match;
        const result: string[] = [];

        while ((match = regex.exec(str)) !== null) {
            result.push(match[1]);
        }

        return result;
    }

    function splitCsv(str: string): string[] {
        const tokens = [];
        let token = '';
        let insideQuotes = false;

        for (const char of str) {
            if (char === '"') {
                insideQuotes = !insideQuotes;
            } else if (char === ',' && !insideQuotes) {
                tokens.push(token.trim());
                token = '';
            } else {
                token += char;
            }
        }
        tokens.push(token.trim());
        return tokens;
    }

    function splitData(str: string): string[] {
        const tsvPattern = /"[^"]*"\t"[^"]*"/;
        return tsvPattern.test(str) ? splitTsv(str) : splitCsv(str);
    }

    function auditoriumToNumber(auditorium: string): number | null {
        return getAuditoriumNumber(auditorium);
    }

    function timeStringToDate(timeString: string): Date | null {
        try {
            if (!timeString) return null; // No string provided

            const date = new Date(timeString);

            if (date.getTime() > 0) return date; // 'ISO' or 'Friendly' format
            else { // 'Times-only' format
                if (!flags.value.includes('times-only')) flags.value.push('times-only');

                const now = new Date();
                if (now.getHours() < 6) now.setDate(now.getDate() - 1);

                const date = new Date(`${now.toDateString()} ${timeString}`);
                if (date.getHours() < 6) date.setDate(date.getDate() + 1);

                if (date.getTime() === 0) return null;

                return date;
            }
        } catch (error) {
            console.error("Error converting time string to date:", error);
            return null;
        }
    }

    function extractTags(string: string): {
        title: string, tags: string[], plfs: PLF[]
    } {
        let plfs: PLF[] = [];
        ['4DX', 'IMX', 'DOLBY', 'ATMOS', 'SCREENX'].forEach(plf => {
            if (string.includes(plf)) plfs.push(plf as PLF);
        });

        let transformedString = string
            .replace(/^[\.,]+|[\.,]+$/, '')
            .replace("Nederlandse versie", "NL")
            .replace("Originele versie", "OV")
            .replace(" IMX", " IMAX")
            .replace(" PAUZE", '')

        const possibleTags = ['4DX', 'ATMOS', 'IMAX', 'DOLBY', 'SCREENX', '3D', 'ROOFTOP', 'Music', 'Pride', 'PrideNight', 'Ladies', 'FILM\\+', 'Award', 'Premiere', 'Bollywood', 'KLEUTER', 'BESLOTEN', 'Besloten', 'Re-release', 'NL', 'HFR'];
        const tagsString = transformedString
            .match(new RegExp(`(\\s((${possibleTags.join(')|(')})|\\([A-Z]+\\)))+`, 'g'))?.[0].slice(1) || '';
        return {
            title: transformedString.replace(tagsString, '').trim(),
            tags: tagsString.length > 0 ? tagsString.split(' ') : [],
            plfs
        };
    }

    function shouldShiftToToday(): boolean {
        return Boolean((globalThis as any).shiftToToday);
    }

    function shiftScheduleToToday(schedule: Show[]): Show[] {
        const firstScheduledTime = schedule.find(show => show.scheduledTime)?.scheduledTime;

        if (!firstScheduledTime) return schedule;

        const today = new Date();
        const dayOffset = Math.floor((startOfDay(today).getTime() - startOfDay(firstScheduledTime).getTime()) / 86400000);

        if (dayOffset === 0) return schedule;

        return schedule.map(show => shiftShowDates(show, dayOffset));
    }

    function shiftShowDates(show: Show, dayOffset: number): Show {
        const shiftDate = (date: Date) => new Date(date.getTime() + (dayOffset * 86400000));

        return {
            ...show,
            scheduledTime: show.scheduledTime && shiftDate(show.scheduledTime),
            showTime: show.showTime && shiftDate(show.showTime),
            mainShowTime: show.mainShowTime && shiftDate(show.mainShowTime),
            intermissionTime: show.intermissionTime ? shiftDate(show.intermissionTime) : null,
            intermissionEndTime: show.intermissionEndTime ? shiftDate(show.intermissionEndTime) : null,
            creditsTime: show.creditsTime && shiftDate(show.creditsTime),
            endTime: show.endTime && shiftDate(show.endTime)
        };
    }

    function startOfDay(date: Date): Date {
        const start = new Date(date);
        start.setHours(0, 0, 0, 0);
        return start;
    }

    return { table, metadata, filesUploaded, status };
});
