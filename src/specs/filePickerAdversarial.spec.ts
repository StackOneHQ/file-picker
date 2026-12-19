import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FilePicker } from '../filePicker';

describe('#FilePicker adversarial & edge-case suite', () => {
    let mockIFrame: {
        id: string;
        name: string;
        style: Record<string, string>;
        contentWindow: Record<string, never>;
        src: string;
        remove: ReturnType<typeof vi.fn>;
    };
    let listeners: Array<(event: MessageEvent) => void>;
    let mockWindow: {
        document: {
            getElementById: ReturnType<typeof vi.fn>;
            createElement: ReturnType<typeof vi.fn>;
        };
        origin: string;
        addEventListener: ReturnType<typeof vi.fn>;
        removeEventListener: ReturnType<typeof vi.fn>;
    };

    beforeEach(() => {
        listeners = [];
        mockIFrame = {
            id: '',
            name: '',
            style: {},
            contentWindow: {},
            src: '',
            remove: vi.fn(),
        };
        const mockRootElement = {
            style: { position: 'relative' },
            appendChild: vi.fn(),
        };
        mockWindow = {
            document: {
                getElementById: vi.fn().mockReturnValue(mockRootElement),
                createElement: vi.fn().mockReturnValue(mockIFrame),
            },
            origin: 'https://kinfolk.example.com',
            addEventListener: vi.fn((_type: string, cb: (event: MessageEvent) => void) => {
                listeners.push(cb);
            }),
            removeEventListener: vi.fn((_type: string, cb: (event: MessageEvent) => void) => {
                listeners = listeners.filter((l) => l !== cb);
            }),
        };

        vi.stubGlobal('window', mockWindow);
        vi.stubGlobal('document', mockWindow.document);
        vi.stubGlobal('getComputedStyle', () => ({ position: 'relative' }));
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    const emit = (event: Partial<MessageEvent>) => {
        for (const cb of [...listeners]) {
            cb(event as MessageEvent);
        }
    };

    it('accepts messages when baseUrl has a trailing slash', () => {
        const onFilesPicked = vi.fn();
        const picker = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com/',
            onFilesPicked,
        });

        picker.open(mockWindow as unknown as Window & typeof globalThis);
        emit({
            origin: 'https://app.stackone.com',
            data: { type: 'FILE_PICKER_FILES_SELECTED', payload: { files: [{ id: '1' }] } },
        });

        expect(onFilesPicked).toHaveBeenCalledWith({ files: [{ id: '1' }] });
    });

    it('ignores null, primitive, and foreign-origin postMessages without throwing', () => {
        const onFilesPicked = vi.fn();
        const picker = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com',
            onFilesPicked,
        });

        picker.open(mockWindow as unknown as Window & typeof globalThis);
        expect(() => {
            emit({ origin: 'https://app.stackone.com', data: null });
            emit({ origin: 'https://app.stackone.com', data: undefined });
            emit({ origin: 'https://app.stackone.com', data: 'string-noise' });
            emit({
                origin: 'https://evil.example.com',
                data: { type: 'FILE_PICKER_FILES_SELECTED', payload: { files: [{ id: 'x' }] } },
            });
        }).not.toThrow();
        expect(onFilesPicked).not.toHaveBeenCalled();
    });

    it('fires onClose only once when onFilesPicked synchronously calls picker.close()', () => {
        const onClose = vi.fn();
        const ref: { picker?: FilePicker } = {};
        const picker = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com',
            onFilesPicked: () => ref.picker?.close(),
            onClose,
        });
        ref.picker = picker;

        picker.open(mockWindow as unknown as Window & typeof globalThis);
        emit({
            origin: 'https://app.stackone.com',
            data: { type: 'FILE_PICKER_FILES_SELECTED', payload: { files: [{ id: '1' }] } },
        });

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('removes the message listener from the same custom window passed to open()', () => {
        const globalWindow = mockWindow;
        const customWin = {
            ...mockWindow,
            addEventListener: vi.fn((_type: string, cb: (event: MessageEvent) => void) => {
                listeners.push(cb);
            }),
            removeEventListener: vi.fn(),
        };

        const picker = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com',
        });

        picker.open(customWin as unknown as Window & typeof globalThis);
        picker.close();

        expect(customWin.removeEventListener).toHaveBeenCalledTimes(1);
        expect(globalWindow.removeEventListener).not.toHaveBeenCalled();
    });

    it('ignores repeated open() calls while already open and preserves query params', () => {
        const picker = new FilePicker({
            sessionToken: 'tok-123',
            baseUrl: 'https://app.stackone.com',
            folderSelectionEnabled: true,
            pickerMode: 'unified',
        });

        picker.open(mockWindow as unknown as Window & typeof globalThis);
        picker.open(mockWindow as unknown as Window & typeof globalThis);

        expect(mockWindow.document.createElement).toHaveBeenCalledTimes(1);
        expect(mockWindow.addEventListener).toHaveBeenCalledTimes(1);
        expect(new URL(mockIFrame.src).searchParams.get('folderSelectionEnabled')).toBe('true');
        expect(new URL(mockIFrame.src).searchParams.get('pickerMode')).toBe('unified');
    });
});
