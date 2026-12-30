// Decrypts in the browser. There is nothing to bypass: without the password the data is unreadable.
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const tidy = s => s.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
export async function unlock(sealed, password) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(sealed.salt), iterations: sealed.rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const zipped = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(sealed.iv) }, key, bytes(sealed.data));
  return new Response(new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
}
