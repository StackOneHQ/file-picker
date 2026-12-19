import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FilePicker } from '../filePicker';
import type { FilePickerMode, FilePickerView } from '../types';
import { MAX_URL_LENGTH } from '../utils/url';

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

        it('omits all Stage 2 parity query params when not provided', () => {
            const picker = new FilePicker({
                sessionToken: 'test-token',
            });

            picker.open();

            const parsedUrl = new URL(mockIFrame.src);
            expect(parsedUrl.searchParams.has('allowedFileTypes')).toBe(false);
            expect(parsedUrl.searchParams.has('maxItems')).toBe(false);
            expect(parsedUrl.searchParams.has('mineOnly')).toBe(false);
            expect(parsedUrl.searchParams.has('hideTitleBar')).toBe(false);
            expect(parsedUrl.searchParams.has('locale')).toBe(false);
            expect(parsedUrl.searchParams.has('defaultView')).toBe(false);
        });

        it('serializes normalized Stage 2 parity options onto the iframe URL', () => {
            const picker = new FilePicker({
                sessionToken: 'test-token',
                pickerMode: 'native',
                allowedFileTypes: ['  Docs ', '', 'pdf', 'DOCS', 'application/pdf', '  '],
                maxItems: 5,
                mineOnly: true,
                hideTitleBar: true,
                locale: '  en-US  ',
                defaultView: 'grid',
            });

            picker.open();

            const parsedUrl = new URL(mockIFrame.src);
            expect(parsedUrl.searchParams.get('pickerMode')).toBe('native');
            expect(parsedUrl.searchParams.get('allowedFileTypes')).toBe('docs,pdf,application/pdf');
            expect(parsedUrl.searchParams.get('maxItems')).toBe('5');
            expect(parsedUrl.searchParams.get('mineOnly')).toBe('true');
            expect(parsedUrl.searchParams.get('hideTitleBar')).toBe('true');
            expect(parsedUrl.searchParams.get('locale')).toBe('en-US');
            expect(parsedUrl.searchParams.get('defaultView')).toBe('grid');
        });

        it('serializes mineOnly=false, hideTitleBar=false, and defaultView=list explicitly', () => {
            const picker = new FilePicker({
                sessionToken: 'test-token',
                mineOnly: false,
                hideTitleBar: false,
                defaultView: 'list',
            });

            picker.open();

            const parsedUrl = new URL(mockIFrame.src);
            expect(parsedUrl.searchParams.get('mineOnly')).toBe('false');
            expect(parsedUrl.searchParams.get('hideTitleBar')).toBe('false');
            expect(parsedUrl.searchParams.get('defaultView')).toBe('list');
        });

        it('omits invalid maxItems, empty allowedFileTypes, blank locale, and invalid defaultView', () => {
            for (const invalidMax of [
                0,
                -1,
                2.5,
                Number.NaN,
                Number.POSITIVE_INFINITY,
                Number.NEGATIVE_INFINITY,
            ]) {
                mockIFrame.src = '';
                const picker = new FilePicker({
                    sessionToken: 'test-token',
                    allowedFileTypes: ['', '   '],
                    maxItems: invalidMax,
                    locale: '   ',
                    defaultView: 'masonry' as unknown as FilePickerView,
                });

                picker.open();

                const parsedUrl = new URL(mockIFrame.src);
                expect(parsedUrl.searchParams.has('allowedFileTypes')).toBe(false);
                expect(parsedUrl.searchParams.has('maxItems')).toBe(false);
                expect(parsedUrl.searchParams.has('locale')).toBe(false);
                expect(parsedUrl.searchParams.has('defaultView')).toBe(false);
            }
        });

        it('does not attach listener or create iframe if URL exceeds MAX_URL_LENGTH', () => {
            const picker = new FilePicker({
                sessionToken: 'a'.repeat(MAX_URL_LENGTH),
            });

            expect(() => picker.open()).toThrow(/exceeds maximum allowed length/);
            expect(window.addEventListener).not.toHaveBeenCalled();
            expect(document.createElement).not.toHaveBeenCalled();
        });
    });
});
