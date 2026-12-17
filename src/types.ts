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
