import { describe, expect, it } from 'vitest';
import type { FilePickerMode, FilePickerView } from '../types';
import {
    MAX_ALLOWED_FILE_TYPES,
    MAX_ALLOWED_FILE_TYPES_PARAM_LENGTH,
    MAX_ALLOWED_FILE_TYPE_LENGTH,
    MAX_URL_LENGTH,
    createUrl,
    normalizeAllowedFileTypes,
    normalizeLocale,
    normalizeMaxItems,
} from '../utils/url';

describe('#url', () => {
    describe('.createUrl', () => {
        describe('when provided with required parameters', () => {
            it('creates a URL with token and origin', () => {
                const baseUrl = 'https://example.com';
                const sessionToken = 'test-token';
                const origin = 'https://myapp.com';

                const url = createUrl(baseUrl, sessionToken, origin);
                const parsedUrl = new URL(url);

                expect(parsedUrl.toString()).toContain(baseUrl);
                expect(parsedUrl.searchParams.get('token')).toBe(sessionToken);
                expect(parsedUrl.searchParams.get('origin')).toBe(btoa(origin));
            });
        });

        describe('when provided with fields', () => {
            it('includes fields in the URL', () => {
                const baseUrl = 'https://example.com';
                const sessionToken = 'test-token';
                const origin = 'https://myapp.com';
                const fields = ['name', 'size', 'type'];

                const url = createUrl(baseUrl, sessionToken, origin, fields);
                const parsedUrl = new URL(url);

                expect(parsedUrl.searchParams.get('fields')).toBe(btoa(JSON.stringify(fields)));
            });
        });

        describe('when fields are not provided', () => {
            it('creates URL without fields parameter', () => {
                const baseUrl = 'https://example.com';
                const sessionToken = 'test-token';
                const origin = 'https://myapp.com';

                const url = createUrl(baseUrl, sessionToken, origin);
                const parsedUrl = new URL(url);

                expect(parsedUrl.searchParams.has('fields')).toBe(false);
            });
        });

        describe('when showBranding is false', () => {
            it('creates URL without showBranding parameter', () => {
                const baseUrl = 'https://example.com';
                const sessionToken = 'test-token';
                const origin = 'https://myapp.com';
                const showBranding = false;

                const url = createUrl(
                    baseUrl,
                    sessionToken,
                    origin,
                    undefined,
                    undefined,
                    showBranding,
                );
                const parsedUrl = new URL(url);

                expect(parsedUrl.searchParams.get('showBranding')).toBe('false');
            });
        });

        describe('pickerMode parameter', () => {
            const baseUrl = 'https://example.com';
            const sessionToken = 'test-token';
            const origin = 'https://myapp.com';

            it('omits pickerMode when not provided', () => {
                const url = createUrl(baseUrl, sessionToken, origin);
                const parsedUrl = new URL(url);

                expect(parsedUrl.searchParams.has('pickerMode')).toBe(false);
            });

            it('includes pickerMode=native when pickerMode is native', () => {
                const url = createUrl(
                    baseUrl,
                    sessionToken,
                    origin,
                    undefined,
                    undefined,
                    true,
                    false,
                    false,
                    'native',
                );
                const parsedUrl = new URL(url);

                expect(parsedUrl.searchParams.get('pickerMode')).toBe('native');
            });

            it('includes pickerMode=unified when pickerMode is unified', () => {
                const url = createUrl(
                    baseUrl,
                    sessionToken,
                    origin,
                    undefined,
                    undefined,
                    true,
                    false,
                    false,
                    'unified',
                );
                const parsedUrl = new URL(url);

                expect(parsedUrl.searchParams.get('pickerMode')).toBe('unified');
            });

            it('omits pickerMode when given an invalid value', () => {
                const url = createUrl(
                    baseUrl,
                    sessionToken,
                    origin,
                    undefined,
                    undefined,
                    true,
                    false,
                    false,
                    'invalid' as unknown as FilePickerMode,
                );
                const parsedUrl = new URL(url);

                expect(parsedUrl.searchParams.has('pickerMode')).toBe(false);
            });
        });

        describe('Stage 2 native Google Picker parity options', () => {
            const baseUrl = 'https://example.com';
            const sessionToken = 'test-token';
            const origin = 'https://myapp.com';

            it('omits all parity params when extraOptions is omitted', () => {
                const parsedUrl = new URL(createUrl(baseUrl, sessionToken, origin));

                expect(parsedUrl.searchParams.has('allowedFileTypes')).toBe(false);
                expect(parsedUrl.searchParams.has('maxItems')).toBe(false);
                expect(parsedUrl.searchParams.has('mineOnly')).toBe(false);
                expect(parsedUrl.searchParams.has('hideTitleBar')).toBe(false);
                expect(parsedUrl.searchParams.has('locale')).toBe(false);
                expect(parsedUrl.searchParams.has('defaultView')).toBe(false);
            });

            it('serializes all valid parity options together', () => {
                const parsedUrl = new URL(
                    createUrl(
                        baseUrl,
                        sessionToken,
                        origin,
                        undefined,
                        undefined,
                        true,
                        true,
                        false,
                        'native',
                        {
                            allowedFileTypes: [
                                'docs',
                                'application/pdf',
                                'sheets',
                                'image/*',
                                'folders',
                            ],
                            maxItems: 10,
                            mineOnly: true,
                            hideTitleBar: true,
                            locale: 'en-US',
                            defaultView: 'grid',
                        },
                    ),
                );

                expect(parsedUrl.searchParams.get('pickerMode')).toBe('native');
                expect(parsedUrl.searchParams.get('allowedFileTypes')).toBe(
                    'docs,application/pdf,sheets,image/*,folders',
                );
                expect(parsedUrl.searchParams.get('maxItems')).toBe('10');
                expect(parsedUrl.searchParams.get('mineOnly')).toBe('true');
                expect(parsedUrl.searchParams.get('hideTitleBar')).toBe('true');
                expect(parsedUrl.searchParams.get('locale')).toBe('en-US');
                expect(parsedUrl.searchParams.get('defaultView')).toBe('grid');
            });

            it('serializes explicit false values for mineOnly and hideTitleBar', () => {
                const parsedUrl = new URL(
                    createUrl(
                        baseUrl,
                        sessionToken,
                        origin,
                        undefined,
                        undefined,
                        true,
                        false,
                        false,
                        undefined,
                        {
                            mineOnly: false,
                            hideTitleBar: false,
                            defaultView: 'list',
                        },
                    ),
                );

                expect(parsedUrl.searchParams.get('mineOnly')).toBe('false');
                expect(parsedUrl.searchParams.get('hideTitleBar')).toBe('false');
                expect(parsedUrl.searchParams.get('defaultView')).toBe('list');
            });

            it('ignores invalid runtime values for all parity options', () => {
                const parsedUrl = new URL(
                    createUrl(
                        baseUrl,
                        sessionToken,
                        origin,
                        undefined,
                        undefined,
                        true,
                        false,
                        false,
                        undefined,
                        {
                            allowedFileTypes: ['', '   ', 'a,b', 'bad\nvalue'],
                            maxItems: 0,
                            mineOnly: 'yes' as unknown as boolean,
                            hideTitleBar: 1 as unknown as boolean,
                            locale: 'en<script>',
                            defaultView: 'cards' as unknown as FilePickerView,
                        },
                    ),
                );

                expect(parsedUrl.searchParams.has('allowedFileTypes')).toBe(false);
                expect(parsedUrl.searchParams.has('maxItems')).toBe(false);
                expect(parsedUrl.searchParams.has('mineOnly')).toBe(false);
                expect(parsedUrl.searchParams.has('hideTitleBar')).toBe(false);
                expect(parsedUrl.searchParams.has('locale')).toBe(false);
                expect(parsedUrl.searchParams.has('defaultView')).toBe(false);
            });

            it('allows URLs up to MAX_URL_LENGTH and throws at MAX_URL_LENGTH + 1', () => {
                const baseline = createUrl(baseUrl, '', origin);
                const exactFitToken = 'x'.repeat(MAX_URL_LENGTH - baseline.length);
                expect(createUrl(baseUrl, exactFitToken, origin)).toHaveLength(MAX_URL_LENGTH);

                const overflowToken = `${exactFitToken}x`;
                expect(() => createUrl(baseUrl, overflowToken, origin)).toThrow(
                    /exceeds maximum allowed length/,
                );
            });
        });
    });

    describe('normalization helpers', () => {
        describe('.normalizeAllowedFileTypes', () => {
            it('trims, lowercases, dedupes in order, and drops invalid entries', () => {
                const result = normalizeAllowedFileTypes([
                    '  Docs  ',
                    'PDF',
                    '',
                    '   ',
                    'docs',
                    'application/pdf',
                    'APPLICATION/PDF',
                    'slides,sheets',
                    'bad\u0000type',
                    'bad\u007ftype',
                    '\uD83D',
                    'bad\uDC00surrogate',
                    123 as unknown as string,
                    'a'.repeat(MAX_ALLOWED_FILE_TYPE_LENGTH + 1),
                    'images',
                ]);

                expect(result).toEqual(['docs', 'pdf', 'application/pdf', 'images']);
            });

            it('returns empty array for non-array input', () => {
                expect(normalizeAllowedFileTypes(undefined)).toEqual([]);
                expect(normalizeAllowedFileTypes('pdf')).toEqual([]);
            });

            it('caps total number of entries at MAX_ALLOWED_FILE_TYPES', () => {
                const many = Array.from({ length: MAX_ALLOWED_FILE_TYPES + 25 }, (_, i) => `t${i}`);
                const result = normalizeAllowedFileTypes(many);

                expect(result).toHaveLength(MAX_ALLOWED_FILE_TYPES);
                expect(result[0]).toBe('t0');
                expect(result[result.length - 1]).toBe(`t${MAX_ALLOWED_FILE_TYPES - 1}`);
            });

            it('caps actual URLSearchParams serialized length at MAX_ALLOWED_FILE_TYPES_PARAM_LENGTH and keeps shorter later entries', () => {
                const tildeHeavy = Array.from({ length: 20 }, (_, i) => `${'~'.repeat(100)}-${i}`);
                const result = normalizeAllowedFileTypes([...tildeHeavy, 'pdf']);
                const serialized = new URLSearchParams([['x', result.join(',')]])
                    .toString()
                    .slice(2);

                expect(result.length).toBeGreaterThan(0);
                expect(result.length).toBeLessThan(tildeHeavy.length + 1);
                expect(result).toContain('pdf');
                expect(serialized.length).toBeLessThanOrEqual(MAX_ALLOWED_FILE_TYPES_PARAM_LENGTH);
            });
        });

        describe('.normalizeMaxItems', () => {
            it('accepts positive safe integers', () => {
                expect(normalizeMaxItems(1)).toBe(1);
                expect(normalizeMaxItems(25)).toBe(25);
                expect(normalizeMaxItems(Number.MAX_SAFE_INTEGER)).toBe(Number.MAX_SAFE_INTEGER);
            });

            it('rejects zero, negative, non-integer, non-finite, unsafe, and non-number values', () => {
                expect(normalizeMaxItems(0)).toBeUndefined();
                expect(normalizeMaxItems(-1)).toBeUndefined();
                expect(normalizeMaxItems(1.5)).toBeUndefined();
                expect(normalizeMaxItems(Number.NaN)).toBeUndefined();
                expect(normalizeMaxItems(Number.POSITIVE_INFINITY)).toBeUndefined();
                expect(normalizeMaxItems(Number.NEGATIVE_INFINITY)).toBeUndefined();
                expect(normalizeMaxItems(Number.MAX_SAFE_INTEGER + 1)).toBeUndefined();
                expect(normalizeMaxItems('5')).toBeUndefined();
                expect(normalizeMaxItems(undefined)).toBeUndefined();
            });
        });

        describe('.normalizeLocale', () => {
            it('trims and preserves case for valid locale strings', () => {
                expect(normalizeLocale('en-US')).toBe('en-US');
                expect(normalizeLocale('  fr  ')).toBe('fr');
                expect(normalizeLocale('pt_BR')).toBe('pt_BR');
                expect(normalizeLocale('zh-Hant-TW')).toBe('zh-Hant-TW');
                expect(normalizeLocale('es-419')).toBe('es-419');
            });

            it('rejects empty, whitespace-only, non-string, oversized, or unsafe strings', () => {
                expect(normalizeLocale('')).toBeUndefined();
                expect(normalizeLocale('   ')).toBeUndefined();
                expect(normalizeLocale('en US')).toBeUndefined();
                expect(normalizeLocale('en&x=1')).toBeUndefined();
                expect(normalizeLocale('<script>')).toBeUndefined();
                expect(normalizeLocale('-leading-dash')).toBeUndefined();
                expect(normalizeLocale('a'.repeat(35))).toBe('a'.repeat(35));
                expect(normalizeLocale('a'.repeat(36))).toBeUndefined();
                expect(normalizeLocale(null)).toBeUndefined();
            });
        });
    });
});
