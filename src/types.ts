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

export interface FilePickerOptions {
    sessionToken: string;
    containerId?: string;
    baseUrl?: string;
    apiUrl?: string;
    fields?: string[];
    showBranding?: boolean;
    folderSelectionEnabled?: boolean;
    driveSelectionEnabled?: boolean;
    /**
     * MIME types (matching `type/subtype` or `type/*`) or semantic categories (`'docs'`, `'sheets'`, `'slides'`, `'pdf'`, `'images'`, `'folders'`).
     * Honored by supporting (unified / non-native) pickers.
     * Capped at 50 entries, 128 chars per entry, and 2048 URL-encoded chars total; invalid entries are ignored.
     * If a non-empty list yields no valid entries, the filter is omitted (fails open) with a console warning.
     */
    allowedFileTypes?: string[];
    /** Positive integer cap on the number of items that can be selected. Honored by supporting (unified / non-native) pickers; not enforced by native provider pickers. */
    maxItems?: number;
    /** Default filter to items owned by the connected account. Honored by supporting (unified / non-native) pickers. */
    mineOnly?: boolean;
    /** Hide the picker header/title bar for compact embeds. */
    hideTitleBar?: boolean;
    /** BCP 47-like locale string (e.g. `'en-US'`, `'fr'`). */
    locale?: string;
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
    'allowedFileTypes' | 'maxItems' | 'mineOnly' | 'hideTitleBar' | 'locale'
>;
