import { describe, expect, it } from 'vitest';
import type { FilePickerMode } from '../types';
import { createUrl } from '../utils/url';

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
    });
});
