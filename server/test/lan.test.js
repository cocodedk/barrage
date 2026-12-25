import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseUrl } from '../lan.js';

const HOME = {
  lo: [{ family: 'IPv4', internal: true, address: '127.0.0.1' }],
  wlan0: [
    { family: 'IPv6', internal: false, address: 'fe80::1' },
    { family: 'IPv4', internal: false, address: '192.168.1.20' },
  ],
};

test('the join address is the home-network IPv4 address', () => {
  assert.equal(baseUrl({}, HOME, 8090), 'http://192.168.1.20:8090');
});

test('without a network the join address is localhost', () => {
  assert.equal(baseUrl({}, { lo: HOME.lo }, 8090), 'http://localhost:8090');
});

test('PUBLIC_URL wins, without its trailing slash', () => {
  assert.equal(baseUrl({ PUBLIC_URL: 'http://party.lan/' }, HOME, 8090), 'http://party.lan');
});
