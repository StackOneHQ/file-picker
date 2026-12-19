export type File = {
    id: string;
    name?: string;
    path?: string;
    driveId?: string;
};

export type Folder = {
    id: string;
    name?: string;
    path?: string;
    driveId?: string;
};

export type Drive = {
    id: string;
    name?: string;
    type?: 'site';
    createdAt?: string;
};

export const FILE_PICKER_MODES = ['unified', 'native'] as const;
export type FilePickerMode = (typeof FILE_PICKER_MODES)[number];
export const isFilePickerMode = (value: unknown): value is FilePickerMode =>
    typeof value === 'string' && (FILE_PICKER_MODES as readonly string[]).includes(value);

export const FILE_PICKER_VIEWS = ['list', 'grid'] as const;
export type FilePickerView = (typeof FILE_PICKER_VIEWS)[number];
export const isFilePickerView = (value: unknown): value is FilePickerView =>
    typeof value === 'string' && (FILE_PICKER_VIEWS as readonly string[]).includes(value);

export interface FilePickerOptions {
    sessionToken: string;
    containerId?: string;
    baseUrl?: string;
    apiUrl?: string;
    fields?: string[];
    showBranding?: boolean;
    folderSelectionEnabled?: boolean;
    driveSelectionEnabled?: boolean;
    pickerMode?: FilePickerMode;
    /**
     * MIME types or semantic categories (e.g. `'docs'`, `'sheets'`, `'slides'`, `'pdf'`, `'images'`, `'folders'`).
     * Capped at 50 entries, 128 chars per entry, and 2048 URL-encoded chars total; invalid entries (empty, commas, control chars, or unpaired surrogates) are ignored.
     */
    allowedFileTypes?: string[];
    /** Positive integer cap on the number of items that can be selected. */
    maxItems?: number;
    /** Default filter to items owned by the connected account. */
    mineOnly?: boolean;
    /** Hide the picker header/title bar for compact embeds. */
    hideTitleBar?: boolean;
    /** BCP 47-like locale string (e.g. `'en-US'`, `'fr'`). */
    locale?: string;
    /** Initial view mode; omitted values default to `'list'` on the server. */
    defaultView?: FilePickerView;
    onFilesPicked?: (data: {
        files?: File[];
        folders?: Folder[];
        drives?: Drive[];
    }) => void;
    onError?: (error: Error) => void;
    onClose?: () => void;
    onOpen?: () => void;
    onCancel?: () => void;
}

export type FilePickerUrlOptions = Pick<
    FilePickerOptions,
    'allowedFileTypes' | 'maxItems' | 'mineOnly' | 'hideTitleBar' | 'locale' | 'defaultView'
>;
