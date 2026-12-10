// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { preconnectToeicMedia } from './toeicMediaPreconnect';

const origin = `https://${'a'.repeat(32)}.r2.cloudflarestorage.com`;
afterEach(() => { document.head.innerHTML = ''; });

it('adds one plain preconnect hint for the R2 media host', () => {
  preconnectToeicMedia(origin);
  preconnectToeicMedia(origin);
  const links = document.head.querySelectorAll('link[rel="preconnect"]');
  expect(links).toHaveLength(1);
  expect(links[0].getAttribute('href')).toBe(origin);
  expect(links[0].hasAttribute('crossorigin')).toBe(false);
});

it('ignores a missing or non-R2 origin', () => {
  preconnectToeicMedia('');
  preconnectToeicMedia(undefined);
  preconnectToeicMedia('https://evil.example.com');
  preconnectToeicMedia(`http://${'a'.repeat(32)}.r2.cloudflarestorage.com`);
  expect(document.head.querySelectorAll('link')).toHaveLength(0);
});
