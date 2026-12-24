export type FileMetadata = {
    name: string;
    type: string;
    size: number;
    lastModified: number;
    uploadedDate: number;
    flags?: string[];
};

export type Show = {
    title: string;
    playlist: string;
    feature: string;
    featureRating: string;
    tags: string[];
    plfs: PLF[];
    auditorium: string;
    auditoriumNumber: number | null;
    scheduledTime: Date;
    showTime: Date;
    mainShowTime: Date;
    intermissionTime: Date | null;
    intermissionEndTime: Date | null;
    creditsTime: Date;
    endTime: Date;
    duration: string;
    hasIntermission: boolean;
    hasCreditsStinger: boolean;
};

export type UsherShow = Show & {
    sourceShow?: Show;
    overlapWithPLF?: boolean;
    nextStartTime?: Date;
    timeToNextUsherout?: number;
    nearbyPLFs?: PLF[];
    intermissionAfter?: boolean;
};

export type TimetableShow = {
    i: number,
    title: string,
    auditorium: string,
    scheduledTime: Date,
    endTime: Date,
    hasIntermission: boolean,
    intermissionTime: Date | null,
    intermissionEndTime: Date | null,
    tags: {
        plf: string[],
        language: string[],
        age: string[],
    }
}

export type TheAnyThingBooking = {
    // API-provided fields
    bookingId: string;
    productName: string;
    locationName: string;
    roomId: string;
    roomName: string;
    roomNumber: number;
    roomDirection: string;
    userGivenName: string;
    bookingFrom: Date;
    bookingUntil: Date;
    bookingUntilNotRounded: Date;
    bookingState: string;
    
    // custom fields
    estimatedEndTime: Date;
    nextBookingStartTime: Date | null;
}

export enum AnnouncementState {
    Pending = 'Pending',
    Generating = 'Generating',
    Ready = 'Ready',
    Playing = 'Playing',
    Finished = 'Finished',
}

export type AnnouncementSource = 'manual' | 'show' | 'theanything';
export type AnnouncementSegment = { spriteName: string; offset: number };
export type ScheduledAnnouncementDefinition =
    | {
        source: 'show';
        originKey: string;
        time: Date;
        segments: AnnouncementSegment[];
        tmsShow: Show;
    }
    | {
        source: 'theanything';
        originKey: string;
        time: Date;
        segments: AnnouncementSegment[];
        theAnyThingBooking: TheAnyThingBooking;
    };

let nextAnnouncementId = 0;

export class Announcement {
    readonly id = `announcement-${++nextAnnouncementId}`;
    readonly source: AnnouncementSource = 'manual';
    readonly originKey: string;
    time: Date;
    segments: AnnouncementSegment[];
    state: AnnouncementState = AnnouncementState.Pending;
    audio?: HTMLAudioElement;
    generatePromise?: Promise<void>;
    revision = 0;
    isOverridden = false;

    constructor(time: Date, segments: AnnouncementSegment[], originKey?: string) {
        this.originKey = originKey ?? this.id;
        this.time = new Date(time);
        this.segments = segments.map(segment => ({ ...segment }));
    }
}

export class TmsAnnouncement extends Announcement {
    readonly source: AnnouncementSource = 'show';
    tmsShow: Show;

    constructor(time: Date, segments: AnnouncementSegment[], tmsShow: Show, originKey: string) {
        super(time, segments, originKey);
        this.tmsShow = tmsShow;
    }
}

export class TheAnyThingAnnouncement extends Announcement {
    readonly source: AnnouncementSource = 'theanything';
    theAnyThingBooking: TheAnyThingBooking;

    constructor(time: Date, segments: AnnouncementSegment[], theAnyThingBooking: TheAnyThingBooking, originKey: string) {
        super(time, segments, originKey);
        this.theAnyThingBooking = theAnyThingBooking;
    }
}

export type AnnouncementRule = {
    id: string;
    name?: string;
    enabled: boolean;
    segments: { spriteName: string; offset: number }[];
    trigger: {
        property: "scheduledTime" | "showTime" | "mainShowTime" | "intermissionTime" | "creditsTime" | "endTime";
        preponeMinutes: number;
    };
    filter: {
        plfOnly: boolean;
        withIntermissionOnly: boolean;
        lastShowOnly: boolean;
        firstShowOnly: boolean;
        playlistTitleIncludes: string;
        playlistTitleExcludes: string;
    };
};

export type PatheApiShow = {
    slug: string;
    title: string;
    releaseAt: string[];
    posterPath: {
        lg: string;
        md: string;
    };
    backgroundPath: {
        lg: string;
        md: string;
        sm: string;
    };
    label: string | null;
    contentRating: {
        ref: string;
        description: string;
        extendedDescription: string;
    };
    cinechecks: {
        ref: string;
        description: string;
    }[];
    isMovie: boolean;
    isNew: boolean;
    isEventSpecial: boolean;
    isComingSoon: boolean;
    homeOrder: number;
    genericOrder: number;
    hubbleCasting: string;
    type: string;
    upcomingOrder: number;
    mostAwaitedOrder: number;
    duration: number;
    genres: string[];
    warning: string | null;
    directors: string[];
    flag: string | null;
    flagColor: string | null;
    next24ShowtimesCount: number;
    notComingSoon: boolean;
    salesOpeningDatetime: string | null;
    showtimesDisplayDatetime: string | null;
    backgroundDominantColor: string;
    labelFlagColor: string | null;
    originalReleaseAt: string | null;
    showRef: string;
    specialEvent: boolean;
}

export type PatheApiShowDetails = {
    slug: string;
    title: string;
    titleTracking: string;
    releaseAt: Record<string, string>;
    contentRating: {
        ref: string;
        description: string;
        extendedDescription: string;
    };
    cinechecks: {
        ref: string;
        description: string;
    }[];
    genres: string[];
    genresTracking: string[];
    duration: number;
    directors: string;
    actors: string;
    synopsis: string;
    entertainementLogo: string | null;
    entertainementSubtitle: string | null;
    distribution: string | null;
    entertainementCasting: string;
    posterPath: {
        lg: string;
        md: string;
    };
    backgroundPath: {
        lg: string;
        md: string;
        sm: string;
    };
    backgroundDominantColor: string;
    isMovie: boolean;
    trailers: {
        externalId: string;
        videoType: string;
        title: string;
        snapshot: string;
        isMain: boolean;
        language: string;
    }[];
    presentation: string | null;
    calendar: string | null;
    warning: string | null;
    nationality: string | null;
    nationalityTracking: string | null;
    originalTitle: string;
    feelings: {
        countWishList: number;
        countEmotionDisappointed: number;
        countEmotionLike: number;
        countEmotionLove: number;
    };
    similarShows: any[];
    event: any[];
    redirectSlug: string | null;
    refHubble: string;
    isNew: boolean;
    notComingSoon: boolean;
    visaHubble: string | null;
    copiesCount: number;
    next24ShowtimesCount: number;
    tags: string[];
    salesOpeningDatetime: string | null;
    showtimesDisplayDatetime: string | null;
    vodAvailability: boolean;
    vod: any | null;
    refVista: string;
    labelFlagColor: string | null;
    label: string | null;
    originalReleaseAt: string | null;
    extraInformation: string | null;
    logoTitle: string | null;
}

export interface DisplayLine {
    fcolor: 0x00 | 0x01 | 0x02 | 0x03;
    bcolor: 0x00 | 0x01 | 0x02 | 0x03;
    enabled: boolean;
    textString: string;
    align: 'left' | 'center' | 'right' | 'marquee' | 'marquee-reverse';
    speed: number;
}

export type PLF = '4DX' | 'IMX' | 'DOLBY' | 'ATMOS' | 'SCREENX';