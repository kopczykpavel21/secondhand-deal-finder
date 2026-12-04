import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedListingUrl } from './safe-fetch';

const CZ = ['bazos.cz', 'aukro.cz', 'vinted.cz', 'sbazar.cz', 'facebook.com'];

test('allows listing pages on allowed hosts and their subdomains', () => {
  assert.equal(isAllowedListingUrl('https://bazos.cz/inzerat/123', CZ), true);
  assert.equal(isAllowedListingUrl('https://mobil.bazos.cz/inzerat/123/iphone.php', CZ), true);
  assert.equal(isAllowedListingUrl('https://www.vinted.cz/items/1-x', CZ), true);
  assert.equal(isAllowedListingUrl('http://www.sbazar.cz/a/b', CZ), true);
  assert.equal(isAllowedListingUrl('https://WWW.AUKRO.CZ/x', CZ), true);
  assert.equal(isAllowedListingUrl('https://aukro.cz./x', CZ), true);
});

test('rejects an allowed domain that only appears in the path or query', () => {
  assert.equal(isAllowedListingUrl('https://github.com/?x=bazos.cz', CZ), false);
  assert.equal(isAllowedListingUrl('https://evil.example/bazos.cz', CZ), false);
  assert.equal(isAllowedListingUrl('http://169.254.169.254/latest/meta-data/?bazos.cz', CZ), false);
});

test('rejects look-alike hosts', () => {
  assert.equal(isAllowedListingUrl('https://bazos.cz.evil.example/', CZ), false);
  assert.equal(isAllowedListingUrl('https://notbazos.cz/', CZ), false);
  assert.equal(isAllowedListingUrl('https://bazos.cz@evil.example/', CZ), false);
  assert.equal(isAllowedListingUrl('https://user:pw@bazos.cz/', CZ), false);
});

test('rejects internal addresses, odd ports and other schemes', () => {
  assert.equal(isAllowedListingUrl('http://localhost:3000/?bazos.cz', CZ), false);
  assert.equal(isAllowedListingUrl('http://10.0.0.5/bazos.cz', CZ), false);
  assert.equal(isAllowedListingUrl('https://bazos.cz:8443/', CZ), false);
  assert.equal(isAllowedListingUrl('file:///etc/passwd#bazos.cz', CZ), false);
  assert.equal(isAllowedListingUrl('ftp://bazos.cz/', CZ), false);
  assert.equal(isAllowedListingUrl('not a url bazos.cz', CZ), false);
});
