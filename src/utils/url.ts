import {
    type FilePickerMode,
    type FilePickerUrlOptions,
    isFilePickerMode,
    isFilePickerView,
} from '../types';

export const MAX_ALLOWED_FILE_TYPES = 50;
export const MAX_ALLOWED_FILE_TYPE_LENGTH = 128;
export const MAX_ALLOWED_FILE_TYPES_PARAM_LENGTH = 2048;
export const MAX_URL_LENGTH = 8192;

const LOCALE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,34}$/;

const hasControlChars = (value: string): boolean => {
    for (let i = 0; i < value.length; i++) {
        const code = value.charCodeAt(i);
        if (code <= 0x1f || code === 0x7f) {
            return true;
        }
    }
    return false;
};

const hasLoneSurrogate = (value: string): boolean => {
    for (let i = 0; i < value.length; i++) {
        const code = value.charCodeAt(i);
        if (code >= 0xd800 && code <= 0xdbff) {
            const next = value.charCodeAt(i + 1);
            if (next >= 0xdc00 && next <= 0xdfff) {
                i++;
                continue;
            }
            return true;
        }
        if (code >= 0xdc00 && code <= 0xdfff) {
            return true;
        }
    }
    return false;
};

const serializedQueryValueLength = (value: string): number =>
    new URLSearchParams([['x', value]]).toString().length - 2;

export const normalizeAllowedFileTypes = (allowedFileTypes: unknown): string[] => {
    if (!Array.isArray(allowedFileTypes)) {
        return [];
    }

    const seen = new Set<string>();
    const result: string[] = [];

    for (const raw of allowedFileTypes) {
        if (result.length >= MAX_ALLOWED_FILE_TYPES) {
            break;
        }
        if (typeof raw !== 'string') {
            continue;
        }

        const normalized = raw.trim().toLowerCase();
        if (
            normalized.length === 0 ||
            normalized.length > MAX_ALLOWED_FILE_TYPE_LENGTH ||
            normalized.includes(',') ||
            hasControlChars(normalized) ||
            hasLoneSurrogate(normalized) ||
            seen.has(normalized)
        ) {
            continue;
        }

        const candidate = result.length > 0 ? `${result.join(',')},${normalized}` : normalized;
        if (serializedQueryValueLength(candidate) > MAX_ALLOWED_FILE_TYPES_PARAM_LENGTH) {
            continue;
        }

        seen.add(normalized);
        result.push(normalized);
    }

    return result;
};

export const normalizeMaxItems = (maxItems: unknown): number | undefined => {
    if (typeof maxItems !== 'number' || !Number.isSafeInteger(maxItems) || maxItems <= 0) {
        return undefined;
    }
    return maxItems;
};

export const normalizeLocale = (locale: unknown): string | undefined => {
    if (typeof locale !== 'string') {
        return undefined;
    }
    const trimmed = locale.trim();
    if (trimmed.length === 0 || !LOCALE_PATTERN.test(trimmed)) {
        return undefined;
    }
    return trimmed;
};

export const createUrl = (
    baseUrl: string,
    sessionToken: string,
    origin: string,
    fields?: string[],
    apiUrl?: string,
    showBranding?: boolean,
    folderSelectionEnabled?: boolean,
    driveSelectionEnabled?: boolean,
    pickerMode?: FilePickerMode,
    extraOptions?: FilePickerUrlOptions,
) => {
    const url = new URL(baseUrl);
    url.searchParams.set('token', sessionToken);
    url.searchParams.set('origin', btoa(origin));
    url.searchParams.set('showBranding', showBranding ? 'true' : 'false');
    url.searchParams.set('folderSelectionEnabled', folderSelectionEnabled ? 'true' : 'false');
    url.searchParams.set('driveSelectionEnabled', driveSelectionEnabled ? 'true' : 'false');

    if (fields) {
        url.searchParams.set('fields', btoa(JSON.stringify(fields)));
    }

    if (apiUrl && validateApiUrl(apiUrl)) {
        url.searchParams.set('apiUrl', btoa(apiUrl));
    }

    if (isFilePickerMode(pickerMode)) {
        url.searchParams.set('pickerMode', pickerMode);
    }

    if (extraOptions) {
        const normalizedAllowedFileTypes = normalizeAllowedFileTypes(extraOptions.allowedFileTypes);
        if (normalizedAllowedFileTypes.length > 0) {
            url.searchParams.set('allowedFileTypes', normalizedAllowedFileTypes.join(','));
        }

        const normalizedMaxItems = normalizeMaxItems(extraOptions.maxItems);
        if (normalizedMaxItems !== undefined) {
            url.searchParams.set('maxItems', String(normalizedMaxItems));
        }

        if (typeof extraOptions.mineOnly === 'boolean') {
            url.searchParams.set('mineOnly', extraOptions.mineOnly ? 'true' : 'false');
        }

        if (typeof extraOptions.hideTitleBar === 'boolean') {
            url.searchParams.set('hideTitleBar', extraOptions.hideTitleBar ? 'true' : 'false');
        }

        const normalizedLocale = normalizeLocale(extraOptions.locale);
        if (normalizedLocale !== undefined) {
            url.searchParams.set('locale', normalizedLocale);
        }

        if (isFilePickerView(extraOptions.defaultView)) {
            url.searchParams.set('defaultView', extraOptions.defaultView);
        }
    }

    const result = url.toString();
    if (result.length > MAX_URL_LENGTH) {
        throw new Error('Failed to create file picker URL: URL exceeds maximum allowed length');
    }

    return result;
};

const validateApiUrl = (apiUrl: string): boolean => {
    try {
        const url = new URL(apiUrl);
        const validDomains = ['localhost', 'api.stackone-dev.com', 'api.stackone.com'];

        return (
            validDomains.includes(url.hostname) &&
            (url.protocol === 'http:' || url.protocol === 'https:')
        );
    } catch (_e) {
        return false;
    }
};
