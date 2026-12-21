import {
    type Drive,
    type File,
    type FilePickerMode,
    type FilePickerOptions,
    type Folder,
    isFilePickerMode,
} from './types';
import { createIFrameInDocument } from './utils/dom';
import {
    createUrl,
    normalizeAllowedFileTypes,
    normalizeLocale,
    normalizeMaxItems,
} from './utils/url';

export class FilePicker {
    #containerId: string | null;
    #sessionToken: string;
    #baseUrl: string;
    #expectedOrigin: string | null;
    #apiUrl: string;
    #iframe: HTMLIFrameElement | null = null;
    #win: Window | null = null;
    #isOpen = false;
    #isListenerAttached = false;
    #showBranding = true;
    #fields?: string[];
    #folderSelectionEnabled = false;
    #driveSelectionEnabled = false;
    #pickerMode?: FilePickerMode;
    #allowedFileTypes?: string[];
    #maxItems?: number;
    #mineOnly?: boolean;
    #hideTitleBar?: boolean;
    #locale?: string;
    #onFilesPicked: (data: {
        files?: File[];
        folders?: Folder[];
        drives?: Drive[];
    }) => void;
    #onClose: () => void;
    #onOpen: () => void;
    #onCancel: () => void;
    #onError: (error: Error) => void;

    constructor(options: FilePickerOptions) {
        const {
            containerId,
            sessionToken,
            baseUrl,
            apiUrl,
            fields,
            showBranding,
            folderSelectionEnabled,
            driveSelectionEnabled,
            pickerMode,
            allowedFileTypes,
            maxItems,
            mineOnly,
            hideTitleBar,
            locale,
            onFilesPicked,
            onClose,
            onOpen,
            onCancel,
            onError,
        } = options;
        this.#containerId = containerId ?? null;
        this.#sessionToken = sessionToken;
        this.#fields = fields;
        this.#baseUrl = (baseUrl ?? 'https://app.stackone.com').replace(/\/+$/, '');
        this.#expectedOrigin = (() => {
            try {
                const parsed = new URL(this.#baseUrl);
                if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
                    return null;
                }
                return parsed.origin === 'null' ? null : parsed.origin;
            } catch {
                return null;
            }
        })();
        this.#apiUrl = apiUrl ?? 'https://api.stackone.com';
        this.#showBranding = showBranding ?? true;
        this.#folderSelectionEnabled = folderSelectionEnabled ?? false;
        this.#driveSelectionEnabled = driveSelectionEnabled ?? false;
        this.#pickerMode = isFilePickerMode(pickerMode) ? pickerMode : undefined;
        const normalizedAllowedFileTypes = normalizeAllowedFileTypes(allowedFileTypes);
        this.#allowedFileTypes =
            normalizedAllowedFileTypes.length > 0 ? normalizedAllowedFileTypes : undefined;
        this.#maxItems = normalizeMaxItems(maxItems);
        this.#mineOnly = typeof mineOnly === 'boolean' ? mineOnly : undefined;
        this.#hideTitleBar = typeof hideTitleBar === 'boolean' ? hideTitleBar : undefined;
        this.#locale = normalizeLocale(locale);
        this.#onFilesPicked = onFilesPicked ?? (() => {});
        this.#onClose = onClose ?? (() => {});
        this.#onOpen = onOpen ?? (() => {});
        this.#onCancel = onCancel ?? (() => {});
        this.#onError = onError ?? (() => {});
    }

    open(win = window, rootElementId = 'root') {
        if (this.#iframe) {
            return;
        }
        if (!this.#expectedOrigin) {
            throw new Error(
                'Failed to open stackone file picker: baseUrl must be an absolute http(s) URL',
            );
        }
        const rootElement = win.document.getElementById(this.#containerId ?? rootElementId);

        if (!rootElement) {
            const error = 'Failed to open stackone file picker: root element not found';
            throw new Error(error);
        }

        const url = createUrl(
            `${this.#baseUrl}/embedded/files_picker`,
            this.#sessionToken,
            window.origin,
            this.#fields,
            this.#apiUrl,
            this.#showBranding,
            this.#folderSelectionEnabled,
            this.#driveSelectionEnabled,
            this.#pickerMode,
            {
                allowedFileTypes: this.#allowedFileTypes,
                maxItems: this.#maxItems,
                mineOnly: this.#mineOnly,
                hideTitleBar: this.#hideTitleBar,
                locale: this.#locale,
            },
        );

        if (!this.#isListenerAttached) {
            this.#win = win;
            win.addEventListener('message', this.#handleMessage);
            this.#isListenerAttached = true;
        }

        try {
            this.#iframe = createIFrameInDocument(rootElement);
        } catch (error) {
            if (this.#isListenerAttached) {
                (this.#win ?? window).removeEventListener('message', this.#handleMessage);
                this.#isListenerAttached = false;
                this.#win = null;
            }
            throw error;
        }
        this.#isOpen = true;
        const contentWindow = this.#iframe.contentWindow;

        if (!contentWindow) {
            this.#iframe.remove();
            this.#iframe = null;
            if (this.#isListenerAttached) {
                (this.#win ?? window).removeEventListener('message', this.#handleMessage);
                this.#isListenerAttached = false;
                this.#win = null;
            }
            this.#isOpen = false;
            const error = 'Failed to open stackone file picker: iframe content window not found';
            throw new Error(error);
        }

        this.#iframe.src = url;
    }

    close() {
        if (this.#iframe) {
            this.#iframe.remove();
            this.#iframe = null;
        }

        if (this.#isListenerAttached) {
            (this.#win ?? window).removeEventListener('message', this.#handleMessage);
            this.#isListenerAttached = false;
            this.#win = null;
        }

        this.#isOpen = false;
        this.#onClose?.();
    }

    #closeSessionIfActive(activeFrame: HTMLIFrameElement | null) {
        if (this.#isOpen && this.#iframe === activeFrame) {
            this.close();
        }
    }

    #handleMessage = (event: MessageEvent) => {
        if (!this.#expectedOrigin || event.origin !== this.#expectedOrigin) {
            return;
        }

        const expectedSource = this.#iframe?.contentWindow;
        if (!expectedSource || event.source !== expectedSource) {
            return;
        }

        if (!event.data || typeof event.data !== 'object') {
            return;
        }

        const activeFrame = this.#iframe;
        switch (event.data.type) {
            case 'FILE_PICKER_OPENED':
                this.#onOpen?.();
                break;
            case 'FILE_PICKER_CLOSED':
                this.#closeSessionIfActive(activeFrame);
                break;
            case 'FILE_PICKER_FILES_SELECTED':
                try {
                    this.#onFilesPicked(event.data.payload);
                } finally {
                    this.#closeSessionIfActive(activeFrame);
                }
                break;
            case 'FILE_PICKER_CANCELLED':
                try {
                    this.#onCancel?.();
                } finally {
                    this.#closeSessionIfActive(activeFrame);
                }
                break;
            case 'FILE_PICKER_ERROR':
                try {
                    this.#onError?.(event.data.payload);
                } finally {
                    this.#closeSessionIfActive(activeFrame);
                }
                break;
        }
    };
}
