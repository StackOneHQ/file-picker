import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FilePicker } from '../filePicker';

describe('#FilePicker adversarial & edge-case suite', () => {
    let mockIFrame: {
        id: string;
        name: string;
        style: Record<string, string>;
        isConnected: boolean;
        contentWindow: Record<string, never>;
        src: string;
        remove: ReturnType<typeof vi.fn>;
    };
    let listeners: Array<(event: MessageEvent) => void>;
    let mockRootElement: {
        style: { position: string };
        appendChild: ReturnType<typeof vi.fn>;
    };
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
            isConnected: true,
            contentWindow: {},
            src: '',
            remove: vi.fn(),
        };
        mockRootElement = {
            style: { position: 'relative' },
            appendChild: vi.fn(),
        };
        mockWindow = {
            document: {
                getElementById: vi.fn().mockReturnValue(mockRootElement),
                createElement: vi.fn().mockReturnValue(mockIFrame),
            },
            origin: 'https://myapp.example.com',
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

    it('accepts messages when baseUrl has a trailing slash and normalizes pathname', () => {
        const onFilesPicked = vi.fn();
        const picker = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com/',
            onFilesPicked,
        });

        picker.open(mockWindow as unknown as Window & typeof globalThis);
        expect(new URL(mockIFrame.src).pathname).toBe('/embedded/files_picker');
        emit({
            origin: 'https://app.stackone.com',
            source: mockIFrame.contentWindow as unknown as MessageEventSource,
            data: { type: 'FILE_PICKER_FILES_SELECTED', payload: { files: [{ id: '1' }] } },
        });

        expect(onFilesPicked).toHaveBeenCalledWith({ files: [{ id: '1' }] });
    });

    it('derives expected origin cleanly for baseUrl with path, default port, and uppercase host', () => {
        const onOpen = vi.fn();
        const picker = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'HTTPS://APP.STACKONE.COM:443/subpath/',
            onOpen,
        });

        picker.open(mockWindow as unknown as Window & typeof globalThis);
        emit({
            origin: 'https://app.stackone.com',
            source: mockIFrame.contentWindow as unknown as MessageEventSource,
            data: { type: 'FILE_PICKER_OPENED' },
        });

        expect(onOpen).toHaveBeenCalledTimes(1);
    });

    it('refuses to open when baseUrl is non-https, non-loopback http, has query/hash, or produces an opaque origin', () => {
        for (const badBaseUrl of [
            'localhost:3000',
            'http://app.stackone.com',
            'http://evil.example.com:8080',
            'https://app.stackone.com?env=dev',
            'https://app.stackone.com?',
            'https://app.stackone.com#section',
            'https://app.stackone.com/#',
            'https://app.stackone.com/#/',
            'file:///tmp/picker',
            'data:text/html,hi',
            'javascript:alert(1);//x',
            'blob:https://app.stackone.com/x',
            'ftp://app.stackone.com',
        ]) {
            const onFilesPicked = vi.fn();
            const picker = new FilePicker({
                sessionToken: 'tok',
                baseUrl: badBaseUrl,
                onFilesPicked,
            });

            expect(() => picker.open(mockWindow as unknown as Window & typeof globalThis)).toThrow(
                /baseUrl must be an absolute https:\/\/ URL/,
            );
            expect(mockWindow.document.createElement).not.toHaveBeenCalled();
            expect(mockWindow.addEventListener).not.toHaveBeenCalled();
            expect(onFilesPicked).not.toHaveBeenCalled();
        }
    });

    it('trims surrounding whitespace on baseUrl before building iframe URL', () => {
        const picker = new FilePicker({
            sessionToken: 'tok',
            baseUrl: '  https://app.stackone.com/  ',
        });

        picker.open(mockWindow as unknown as Window & typeof globalThis);
        expect(new URL(mockIFrame.src).pathname).toBe('/embedded/files_picker');
        picker.close();
    });

    it('accepts http baseUrl for loopback hosts only', () => {
        for (const loopbackUrl of [
            'http://localhost:3000',
            'http://app.localhost:3000',
            'http://127.0.0.1:3000',
            'http://[::1]:3000',
        ]) {
            const picker = new FilePicker({
                sessionToken: 'tok',
                baseUrl: loopbackUrl,
            });

            expect(() =>
                picker.open(mockWindow as unknown as Window & typeof globalThis),
            ).not.toThrow();
            picker.close();
        }
    });

    it('fails closed when iframe contentWindow becomes null after open()', () => {
        const onFilesPicked = vi.fn();
        const picker = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com',
            onFilesPicked,
        });

        picker.open(mockWindow as unknown as Window & typeof globalThis);
        mockIFrame.contentWindow = null as unknown as Record<string, never>;
        emit({
            origin: 'https://app.stackone.com',
            source: null,
            data: { type: 'FILE_PICKER_FILES_SELECTED', payload: { files: [{ id: '1' }] } },
        });
        expect(onFilesPicked).not.toHaveBeenCalled();
    });

    it('does not tear down a reopened session when a callback calls close() then open()', () => {
        const secondIFrame = {
            ...mockIFrame,
            contentWindow: {},
            src: '',
            remove: vi.fn(),
        };
        mockWindow.document.createElement
            .mockReturnValueOnce(mockIFrame)
            .mockReturnValueOnce(secondIFrame);

        const onClose = vi.fn();
        const ref: { picker?: FilePicker } = {};
        const picker = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com',
            onError: () => {
                ref.picker?.close();
                ref.picker?.open(mockWindow as unknown as Window & typeof globalThis);
            },
            onClose,
        });
        ref.picker = picker;

        picker.open(mockWindow as unknown as Window & typeof globalThis);
        emit({
            origin: 'https://app.stackone.com',
            source: mockIFrame.contentWindow as unknown as MessageEventSource,
            data: { type: 'FILE_PICKER_ERROR', payload: new Error('retry') },
        });

        expect(onClose).toHaveBeenCalledTimes(1);
        expect(mockIFrame.remove).toHaveBeenCalledTimes(1);
        expect(secondIFrame.remove).not.toHaveBeenCalled();
    });

    it('still closes iframe and detaches listener when onFilesPicked throws', () => {
        const onClose = vi.fn();
        const picker = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com',
            onFilesPicked: () => {
                throw new Error('consumer bug');
            },
            onClose,
        });

        picker.open(mockWindow as unknown as Window & typeof globalThis);
        expect(() =>
            emit({
                origin: 'https://app.stackone.com',
                source: mockIFrame.contentWindow as unknown as MessageEventSource,
                data: { type: 'FILE_PICKER_FILES_SELECTED', payload: { folders: [{ id: 'f1' }] } },
            }),
        ).toThrow('consumer bug');

        expect(mockIFrame.remove).toHaveBeenCalledTimes(1);
        expect(mockWindow.removeEventListener).toHaveBeenCalledTimes(1);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('ignores null, primitive, foreign-origin, and foreign-source postMessages without throwing', () => {
        const onFilesPicked = vi.fn();
        const picker = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com',
            onFilesPicked,
        });

        picker.open(mockWindow as unknown as Window & typeof globalThis);
        expect(() => {
            emit({
                origin: 'https://app.stackone.com',
                source: mockIFrame.contentWindow as unknown as MessageEventSource,
                data: null,
            });
            emit({
                origin: 'https://app.stackone.com',
                source: mockIFrame.contentWindow as unknown as MessageEventSource,
                data: undefined,
            });
            emit({
                origin: 'https://app.stackone.com',
                source: mockIFrame.contentWindow as unknown as MessageEventSource,
                data: 'string-noise',
            });
            emit({
                origin: 'https://evil.example.com',
                source: mockIFrame.contentWindow as unknown as MessageEventSource,
                data: { type: 'FILE_PICKER_FILES_SELECTED', payload: { files: [{ id: 'x' }] } },
            });
            emit({
                origin: 'https://app.stackone.com',
                source: {} as unknown as MessageEventSource,
                data: { type: 'FILE_PICKER_FILES_SELECTED', payload: { files: [{ id: 'y' }] } },
            });
        }).not.toThrow();
        expect(onFilesPicked).not.toHaveBeenCalled();
    });

    it('fires onClose only once when callbacks synchronously call picker.close()', () => {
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
            source: mockIFrame.contentWindow as unknown as MessageEventSource,
            data: { type: 'FILE_PICKER_FILES_SELECTED', payload: { files: [{ id: '1' }] } },
        });

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('handles FILE_PICKER_CLOSED, FILE_PICKER_CANCELLED, and FILE_PICKER_ERROR auto-close cleanly', () => {
        const onClose1 = vi.fn();
        const picker1 = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com',
            onClose: onClose1,
        });
        picker1.open(mockWindow as unknown as Window & typeof globalThis);
        emit({
            origin: 'https://app.stackone.com',
            source: mockIFrame.contentWindow as unknown as MessageEventSource,
            data: { type: 'FILE_PICKER_CLOSED' },
        });
        expect(onClose1).toHaveBeenCalledTimes(1);
        expect(mockIFrame.remove).toHaveBeenCalledTimes(1);

        const onCancel = vi.fn();
        const onClose2 = vi.fn();
        const picker2 = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com',
            onCancel,
            onClose: onClose2,
        });
        picker2.open(mockWindow as unknown as Window & typeof globalThis);
        emit({
            origin: 'https://app.stackone.com',
            source: mockIFrame.contentWindow as unknown as MessageEventSource,
            data: { type: 'FILE_PICKER_CANCELLED' },
        });
        expect(onCancel).toHaveBeenCalledTimes(1);
        expect(onClose2).toHaveBeenCalledTimes(1);
        expect(mockIFrame.remove).toHaveBeenCalledTimes(2);

        const onError = vi.fn();
        const onClose3 = vi.fn();
        const err = new Error('boom');
        const picker3 = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com',
            onError,
            onClose: onClose3,
        });
        picker3.open(mockWindow as unknown as Window & typeof globalThis);
        emit({
            origin: 'https://app.stackone.com',
            source: mockIFrame.contentWindow as unknown as MessageEventSource,
            data: { type: 'FILE_PICKER_ERROR', payload: err },
        });
        expect(onError).toHaveBeenCalledWith(err);
        expect(onClose3).toHaveBeenCalledTimes(1);
        expect(mockIFrame.remove).toHaveBeenCalledTimes(3);
    });

    it('still closes iframe and detaches listener when onCancel or onError throws', () => {
        const onCloseCancel = vi.fn();
        const picker1 = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com',
            onCancel: () => {
                throw new Error('cancel bug');
            },
            onClose: onCloseCancel,
        });
        picker1.open(mockWindow as unknown as Window & typeof globalThis);
        expect(() =>
            emit({
                origin: 'https://app.stackone.com',
                source: mockIFrame.contentWindow as unknown as MessageEventSource,
                data: { type: 'FILE_PICKER_CANCELLED' },
            }),
        ).toThrow('cancel bug');
        expect(onCloseCancel).toHaveBeenCalledTimes(1);
        expect(listeners).toHaveLength(0);

        const onCloseError = vi.fn();
        const picker2 = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com',
            onError: () => {
                throw new Error('error bug');
            },
            onClose: onCloseError,
        });
        picker2.open(mockWindow as unknown as Window & typeof globalThis);
        expect(() =>
            emit({
                origin: 'https://app.stackone.com',
                source: mockIFrame.contentWindow as unknown as MessageEventSource,
                data: { type: 'FILE_PICKER_ERROR', payload: new Error('boom') },
            }),
        ).toThrow('error bug');
        expect(onCloseError).toHaveBeenCalledTimes(1);
        expect(listeners).toHaveLength(0);
    });

    it('cleans up iframe and listener when contentWindow is missing so open() can be retried', () => {
        const picker = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com',
        });

        mockIFrame.contentWindow = null as unknown as Record<string, never>;
        expect(() => picker.open(mockWindow as unknown as Window & typeof globalThis)).toThrow(
            /iframe content window not found/,
        );
        expect(mockIFrame.remove).toHaveBeenCalledTimes(1);
        expect(mockWindow.removeEventListener).toHaveBeenCalledTimes(1);
        expect(listeners).toHaveLength(0);

        mockIFrame.contentWindow = {};
        expect(() =>
            picker.open(mockWindow as unknown as Window & typeof globalThis),
        ).not.toThrow();
        expect(listeners).toHaveLength(1);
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

    it('cleans up listener and propagates error when createIFrameInDocument throws so open() can be retried', () => {
        mockRootElement.appendChild.mockImplementationOnce(() => {
            throw new Error('dom failure');
        });
        const picker = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com',
        });

        expect(() => picker.open(mockWindow as unknown as Window & typeof globalThis)).toThrow(
            'dom failure',
        );
        expect(mockWindow.removeEventListener).toHaveBeenCalledTimes(1);
        expect(listeners).toHaveLength(0);

        expect(() =>
            picker.open(mockWindow as unknown as Window & typeof globalThis),
        ).not.toThrow();
        expect(listeners).toHaveLength(1);
    });

    it('reopens cleanly without firing onClose when the existing iframe was detached from the DOM', () => {
        const secondIFrame = {
            ...mockIFrame,
            isConnected: true,
            contentWindow: {},
            src: '',
            remove: vi.fn(),
        };
        mockWindow.document.createElement
            .mockReturnValueOnce(mockIFrame)
            .mockReturnValueOnce(secondIFrame);

        const onClose = vi.fn();
        const picker = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com',
            onClose,
        });

        picker.open(mockWindow as unknown as Window & typeof globalThis);
        mockIFrame.isConnected = false;

        picker.open(mockWindow as unknown as Window & typeof globalThis);

        expect(mockIFrame.remove).toHaveBeenCalledTimes(1);
        expect(mockWindow.removeEventListener).toHaveBeenCalledTimes(1);
        expect(onClose).not.toHaveBeenCalled();
        expect(listeners).toHaveLength(1);
        expect(secondIFrame.src).toContain('/embedded/files_picker');
    });

    it('does not recurse or fire onClose twice when onClose calls picker.close()', () => {
        const onClose = vi.fn();
        const ref: { picker?: FilePicker } = {};
        const picker = new FilePicker({
            sessionToken: 'tok',
            baseUrl: 'https://app.stackone.com',
            onClose: () => {
                onClose();
                ref.picker?.close();
            },
        });
        ref.picker = picker;

        picker.open(mockWindow as unknown as Window & typeof globalThis);
        picker.close();

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('ignores repeated open() calls while already open and preserves query params', () => {
        const picker = new FilePicker({
            sessionToken: 'tok-123',
            baseUrl: 'https://app.stackone.com',
            folderSelectionEnabled: true,
        });

        picker.open(mockWindow as unknown as Window & typeof globalThis);
        picker.open(mockWindow as unknown as Window & typeof globalThis);

        expect(mockWindow.document.createElement).toHaveBeenCalledTimes(1);
        expect(mockWindow.addEventListener).toHaveBeenCalledTimes(1);
        expect(new URL(mockIFrame.src).searchParams.get('folderSelectionEnabled')).toBe('true');
    });
});
