// Daily password and encryption. Run as: node src/lock.mjs open|seal
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, pbkdf2Sync, randomBytes } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const CHANGE_HOUR_UTC = 4; // 06:00 in South Africa, which has no daylight saving
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // no I, L, O or U, so nothing is easily misread
const need = s => { if (typeof s !== 'string' || s.length < 40) throw new Error('SITE_SECRET is missing or too short'); return s; };

export const dayOf = (now = new Date()) => new Date(now - CHANGE_HOUR_UTC * 36e5).toISOString().slice(0, 10);
export const dayEnds = day => new Date(Date.parse(`${day}T00:00:00Z`) + (24 + CHANGE_HOUR_UTC) * 36e5);
export function passwordFor(secret, day) {
  const bytes = createHmac('sha256', need(secret)).update(`password:${day}`).digest();
  return [...bytes.subarray(0, 20)].map(b => ALPHABET[b & 31]).join('').replace(/.{5}(?=.)/g, '$&-');
}
function encrypt(obj, key) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv);
  return { iv: iv.toString('base64'), data: Buffer.concat([c.update(gzipSync(JSON.stringify(obj))), c.final(), c.getAuthTag()]).toString('base64') };
}
export function sealForSite(obj, password, rounds = 600000) {
  const salt = randomBytes(16);
  return { v: 1, rounds, salt: salt.toString('base64'), ...encrypt(obj, pbkdf2Sync(password.replaceAll('-', ''), salt, rounds, 32, 'sha256')) };
}
const stateKey = secret => Buffer.from(hkdfSync('sha256', need(secret), '', 'saved-history', 32));
export const sealState = (obj, secret) => encrypt(obj, stateKey(secret));
export function openState({ iv, data }, secret) {
  const b = Buffer.from(data, 'base64'), d = createDecipheriv('aes-256-gcm', stateKey(secret), Buffer.from(iv, 'base64'), { authTagLength: 16 });
  d.setAuthTag(b.subarray(-16));
  return JSON.parse(gunzipSync(Buffer.concat([d.update(b.subarray(0, -16)), d.final()])));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const secret = need(process.env.SITE_SECRET), read = f => JSON.parse(readFileSync(f, 'utf8'));
  if (process.argv[2] === 'open') {
    if (existsSync('data/state.enc')) writeFileSync('data/data.json', JSON.stringify(openState(read('data/state.enc'), secret)));
  } else if (process.argv[2] === 'seal') {
    if (existsSync('site/data.json')) throw new Error('Refusing to continue: readable data in the site folder');
    const { emailedDay, ...pub } = read('data/data.json');
    writeFileSync('site/data.enc', JSON.stringify(sealForSite(pub, passwordFor(secret, dayOf()))));
  } else if (process.argv[2] === 'save') {
    writeFileSync('data/state.enc', JSON.stringify(sealState(read('data/data.json'), secret)));
  } else throw new Error('Use open, seal or save');
}
