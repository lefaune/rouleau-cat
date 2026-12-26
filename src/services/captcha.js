/**
 * The browser's half of the sign-up captcha (public/api/_captcha.php): find the number the server picked by trying
 * them all. crypto.subtle works off the main thread, so the page and a screen reader stay responsive.
 */
const hex = (buffer) => Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
const BATCH = 8;

/** @returns {Promise<{salt: string, expires: number, signature: string, number: number}>} */
export async function solveCaptcha({ salt, expires, signature, key, max, iterations }) {
  const text = new TextEncoder();
  const derive = async (n) => {
    const base = await crypto.subtle.importKey('raw', text.encode(String(n)), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: text.encode(salt), iterations }, base, 256));
  };
  for (let start = 0; start < max; start += BATCH) {
    const numbers = Array.from({ length: Math.min(BATCH, max - start) }, (_, i) => start + i);
    const found = (await Promise.all(numbers.map(derive))).indexOf(key);
    if (found >= 0) return { salt, expires, signature, number: numbers[found] };
  }
  throw new Error('La vérification anti-robot a échoué. Réessayez.');
}
