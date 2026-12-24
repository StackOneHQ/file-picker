import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    MAX_ALLOWED_FILE_TYPES,
    MAX_ALLOWED_FILE_TYPES_PARAM_LENGTH,
    MAX_ALLOWED_FILE_TYPE_LENGTH,
    MAX_URL_LENGTH,
    createUrl,
    normalizeAllowedFileTypes,
    normalizeLocale,
    normalizeMaxItems,
    resolveExpectedOrigin,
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

        describe('parity options', () => {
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
                        },
                    ),
                );

                expect(parsedUrl.searchParams.get('allowedFileTypes')).toBe(
                    'docs,application/pdf,sheets,image/*,folders',
                );
                expect(parsedUrl.searchParams.get('maxItems')).toBe('10');
                expect(parsedUrl.searchParams.get('mineOnly')).toBe('true');
                expect(parsedUrl.searchParams.get('hideTitleBar')).toBe('true');
                expect(parsedUrl.searchParams.get('locale')).toBe('en-US');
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
                        {
                            mineOnly: false,
                            hideTitleBar: false,
                        },
                    ),
                );

                expect(parsedUrl.searchParams.get('mineOnly')).toBe('false');
                expect(parsedUrl.searchParams.get('hideTitleBar')).toBe('false');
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
                        {
                            allowedFileTypes: ['', '   ', 'a,b', 'bad\nvalue'],
                            maxItems: 0,
                            mineOnly: 'yes' as unknown as boolean,
                            hideTitleBar: 1 as unknown as boolean,
                            locale: 'en<script>',
                        },
                    ),
                );

                expect(parsedUrl.searchParams.has('allowedFileTypes')).toBe(false);
                expect(parsedUrl.searchParams.has('maxItems')).toBe(false);
                expect(parsedUrl.searchParams.has('mineOnly')).toBe(false);
                expect(parsedUrl.searchParams.has('hideTitleBar')).toBe(false);
                expect(parsedUrl.searchParams.has('locale')).toBe(false);
            });

            it('allows URLs up to MAX_URL_LENGTH and throws at MAX_URL_LENGTH + 1 when parity options are set', () => {
                const baseline = createUrl(
                    baseUrl,
                    '',
                    origin,
                    undefined,
                    undefined,
                    true,
                    false,
                    false,
                    { maxItems: 1 },
                );
                const exactFitToken = 'x'.repeat(MAX_URL_LENGTH - baseline.length);
                expect(
                    createUrl(
                        baseUrl,
                        exactFitToken,
                        origin,
                        undefined,
                        undefined,
                        true,
                        false,
                        false,
                        { maxItems: 1 },
                    ),
                ).toHaveLength(MAX_URL_LENGTH);

                const overflowToken = `${exactFitToken}x`;
                expect(() =>
                    createUrl(
                        baseUrl,
                        overflowToken,
                        origin,
                        undefined,
                        undefined,
                        true,
                        false,
                        false,
                        { maxItems: 1 },
                    ),
                ).toThrow(/exceeds maximum allowed length/);
            });

            it('does not throw over MAX_URL_LENGTH when no parity options are set', () => {
                const longToken = 'x'.repeat(MAX_URL_LENGTH);
                expect(createUrl(baseUrl, longToken, origin).length).toBeGreaterThan(
                    MAX_URL_LENGTH,
                );
            });

            it('warns when allowedFileTypes is invalid/non-array and stays silent for empty array', () => {
                const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
                for (const badInput of [
                    ['.pdf', 'docx', '*/*'],
                    'pdf' as unknown as string[],
                    null as unknown as string[],
                ]) {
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
                            { allowedFileTypes: badInput },
                        ),
                    );
                    expect(parsedUrl.searchParams.has('allowedFileTypes')).toBe(false);
                }
                expect(warnSpy).toHaveBeenCalledTimes(3);

                warnSpy.mockClear();
                const emptyUrl = new URL(
                    createUrl(
                        baseUrl,
                        sessionToken,
                        origin,
                        undefined,
                        undefined,
                        true,
                        false,
                        false,
                        { allowedFileTypes: [] },
                    ),
                );
                expect(emptyUrl.searchParams.has('allowedFileTypes')).toBe(false);
                expect(warnSpy).not.toHaveBeenCalled();
                warnSpy.mockRestore();
            });
        });
    });

    describe('normalization helpers', () => {
        afterEach(() => {
            vi.restoreAllMocks();
        });

        describe('.resolveExpectedOrigin', () => {
            it('accepts https URLs without query/hash and http loopback URLs only', () => {
                expect(resolveExpectedOrigin('https://app.stackone.com')).toBe(
                    'https://app.stackone.com',
                );
                expect(resolveExpectedOrigin('  https://app.stackone.com/subpath/  ')).toBe(
                    'https://app.stackone.com',
                );
                expect(resolveExpectedOrigin('http://localhost:3000/path')).toBe(
                    'http://localhost:3000',
                );
                expect(resolveExpectedOrigin('http://app.localhost:3000')).toBe(
                    'http://app.localhost:3000',
                );
                expect(resolveExpectedOrigin('http://127.0.0.1:8080')).toBe(
                    'http://127.0.0.1:8080',
                );
                expect(resolveExpectedOrigin('http://[::1]:3000')).toBe('http://[::1]:3000');
                expect(resolveExpectedOrigin('https://app.stackone.com?env=dev')).toBeNull();
                expect(resolveExpectedOrigin('https://app.stackone.com?')).toBeNull();
                expect(resolveExpectedOrigin('https://app.stackone.com#section')).toBeNull();
                expect(resolveExpectedOrigin('https://app.stackone.com/#')).toBeNull();
                expect(resolveExpectedOrigin('https://app.stackone.com/#/')).toBeNull();
                expect(resolveExpectedOrigin('http://app.stackone.com')).toBeNull();
                expect(resolveExpectedOrigin('http://evil.example.com')).toBeNull();
                expect(resolveExpectedOrigin('file:///tmp/picker')).toBeNull();
                expect(resolveExpectedOrigin('not-a-url')).toBeNull();
            });
        });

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
                    'image/*',
                    '.pdf',
                    'docx',
                    '*/*',
                    'slides,sheets',
                    'bad\u0000type',
                    'bad\u007ftype',
                    '\uD83D',
                    'bad\uDC00surrogate',
                    123 as unknown as string,
                    `application/${'a'.repeat(MAX_ALLOWED_FILE_TYPE_LENGTH)}`,
                    'images',
                ]);

                expect(result).toEqual(['docs', 'pdf', 'application/pdf', 'image/*', 'images']);
            });

            it('returns empty array for non-array input', () => {
                expect(normalizeAllowedFileTypes(undefined)).toEqual([]);
                expect(normalizeAllowedFileTypes('pdf')).toEqual([]);
            });

            it('caps total number of entries at MAX_ALLOWED_FILE_TYPES', () => {
                const many = Array.from(
                    { length: MAX_ALLOWED_FILE_TYPES + 25 },
                    (_, i) => `application/x-type-${i}`,
                );
                const result = normalizeAllowedFileTypes(many);

                expect(result).toHaveLength(MAX_ALLOWED_FILE_TYPES);
                expect(result[0]).toBe('application/x-type-0');
                expect(result[result.length - 1]).toBe(
                    `application/x-type-${MAX_ALLOWED_FILE_TYPES - 1}`,
                );
            });

            it('caps actual URLSearchParams serialized length at MAX_ALLOWED_FILE_TYPES_PARAM_LENGTH and keeps shorter later entries', () => {
                const plusHeavy = Array.from(
                    { length: 20 },
                    (_, i) => `application/${'+'.repeat(90)}-${i}`,
                );
                const result = normalizeAllowedFileTypes([...plusHeavy, 'pdf']);
                const serialized = new URLSearchParams([['x', result.join(',')]])
                    .toString()
                    .slice(2);

                expect(result.length).toBeGreaterThan(0);
                expect(result.length).toBeLessThan(plusHeavy.length + 1);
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
