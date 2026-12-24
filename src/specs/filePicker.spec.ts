import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FilePicker } from '../filePicker';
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
        beforeEach(() => {
            const mockIFrame = {
                id: '',
                name: '',
                style: {},
                isConnected: true,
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

        it('calls the onClose callback once when closing an open session', () => {
            const mockOnClose = vi.fn();

            const picker = new FilePicker({
                sessionToken: 'test-token',
                onClose: mockOnClose,
            });

            picker.open();
            picker.close();
            picker.close();

            expect(mockOnClose).toHaveBeenCalledTimes(1);
        });

        it('does not call onClose when closing a picker that was never opened', () => {
            const mockOnClose = vi.fn();

            const picker = new FilePicker({
                sessionToken: 'test-token',
                onClose: mockOnClose,
            });

            picker.close();

            expect(mockOnClose).not.toHaveBeenCalled();
        });
    });

    describe('.open', () => {
        let mockIFrame: {
            id: string;
            name: string;
            style: Record<string, string>;
            isConnected: boolean;
            contentWindow: Record<string, never>;
            src: string;
            remove: ReturnType<typeof vi.fn>;
        };

        beforeEach(() => {
            mockIFrame = {
                id: '',
                name: '',
                style: {},
                isConnected: true,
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

        it('omits all parity query params when not provided', () => {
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
        });

        it('serializes normalized parity options onto the iframe URL', () => {
            const picker = new FilePicker({
                sessionToken: 'test-token',
                allowedFileTypes: ['  Docs ', '', 'pdf', 'DOCS', 'application/pdf', '  '],
                maxItems: 5,
                mineOnly: true,
                hideTitleBar: true,
                locale: '  en-US  ',
            });

            picker.open();

            const parsedUrl = new URL(mockIFrame.src);
            expect(parsedUrl.searchParams.get('allowedFileTypes')).toBe('docs,pdf,application/pdf');
            expect(parsedUrl.searchParams.get('maxItems')).toBe('5');
            expect(parsedUrl.searchParams.get('mineOnly')).toBe('true');
            expect(parsedUrl.searchParams.get('hideTitleBar')).toBe('true');
            expect(parsedUrl.searchParams.get('locale')).toBe('en-US');
        });

        it('serializes mineOnly=false and hideTitleBar=false explicitly', () => {
            const picker = new FilePicker({
                sessionToken: 'test-token',
                mineOnly: false,
                hideTitleBar: false,
            });

            picker.open();

            const parsedUrl = new URL(mockIFrame.src);
            expect(parsedUrl.searchParams.get('mineOnly')).toBe('false');
            expect(parsedUrl.searchParams.get('hideTitleBar')).toBe('false');
        });

        it('omits invalid maxItems, empty allowedFileTypes, and blank locale', () => {
            const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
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
                });

                picker.open();

                const parsedUrl = new URL(mockIFrame.src);
                expect(parsedUrl.searchParams.has('allowedFileTypes')).toBe(false);
                expect(parsedUrl.searchParams.has('maxItems')).toBe(false);
                expect(parsedUrl.searchParams.has('locale')).toBe(false);
            }
            expect(warnSpy).toHaveBeenCalledTimes(6);
            warnSpy.mockRestore();
        });

        it('does not attach listener or create iframe if URL exceeds MAX_URL_LENGTH with parity options', () => {
            const picker = new FilePicker({
                sessionToken: 'a'.repeat(MAX_URL_LENGTH),
                maxItems: 1,
            });

            expect(() => picker.open()).toThrow(/exceeds maximum allowed length/);
            expect(window.addEventListener).not.toHaveBeenCalled();
            expect(document.createElement).not.toHaveBeenCalled();
        });

        it('allows legacy callers without parity options to exceed MAX_URL_LENGTH', () => {
            const picker = new FilePicker({
                sessionToken: 'a'.repeat(MAX_URL_LENGTH),
            });

            expect(() => picker.open()).not.toThrow();
            expect(mockIFrame.src.length).toBeGreaterThan(MAX_URL_LENGTH);
        });
    });
});
