import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FilePicker } from '../filePicker';
import type { FilePickerMode } from '../types';

describe('#FilePicker', () => {
    describe('.constructor', () => {
        describe('when provided with options', () => {
            it('returns a new instance of FilePicker', () => {
                const picker = new FilePicker({
                    containerId: 'custom-container',
                    sessionToken: 'test-token',
                    baseUrl: 'https://custom.example.com',
                });

                expect(picker).toBeInstanceOf(FilePicker);
            });
        });
    });

    describe('When the picker is closed', () => {
        it('calls the onClose callback', () => {
            const mockOnClose = vi.fn();

            const picker = new FilePicker({
                sessionToken: 'test-token',
                onClose: mockOnClose,
            });

            picker.close();

            expect(mockOnClose).toHaveBeenCalledTimes(1);
        });
    });

    describe('.open', () => {
        let mockIFrame: {
            id: string;
            name: string;
            style: Record<string, string>;
            contentWindow: Record<string, never>;
            src: string;
            remove: ReturnType<typeof vi.fn>;
        };

        beforeEach(() => {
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
            const mockDocument = {
                getElementById: vi.fn().mockReturnValue(mockRootElement),
                createElement: vi.fn().mockReturnValue(mockIFrame),
            };
            const mockWindow = {
                document: mockDocument,
                origin: 'https://myapp.com',
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
            };

            vi.stubGlobal('window', mockWindow);
            vi.stubGlobal('document', mockDocument);
            vi.stubGlobal('getComputedStyle', () => ({ position: 'relative' }));
        });

        afterEach(() => {
            vi.unstubAllGlobals();
        });

        it('does not include pickerMode query param when omitted', () => {
            const picker = new FilePicker({
                sessionToken: 'test-token',
            });

            picker.open();

            const parsedUrl = new URL(mockIFrame.src);
            expect(parsedUrl.pathname).toBe('/embedded/files_picker');
            expect(parsedUrl.searchParams.has('pickerMode')).toBe(false);
        });

        it('includes pickerMode=native query param when pickerMode is native', () => {
            const picker = new FilePicker({
                sessionToken: 'test-token',
                pickerMode: 'native',
            });

            picker.open();

            const parsedUrl = new URL(mockIFrame.src);
            expect(parsedUrl.pathname).toBe('/embedded/files_picker');
            expect(parsedUrl.searchParams.get('pickerMode')).toBe('native');
        });

        it('includes pickerMode=unified query param when pickerMode is unified', () => {
            const picker = new FilePicker({
                sessionToken: 'test-token',
                pickerMode: 'unified',
            });

            picker.open();

            const parsedUrl = new URL(mockIFrame.src);
            expect(parsedUrl.pathname).toBe('/embedded/files_picker');
            expect(parsedUrl.searchParams.get('pickerMode')).toBe('unified');
        });

        it('ignores invalid pickerMode values and omits query param', () => {
            const picker = new FilePicker({
                sessionToken: 'test-token',
                pickerMode: 'legacy' as unknown as FilePickerMode,
            });

            picker.open();

            const parsedUrl = new URL(mockIFrame.src);
            expect(parsedUrl.pathname).toBe('/embedded/files_picker');
            expect(parsedUrl.searchParams.has('pickerMode')).toBe(false);
        });
    });
});
