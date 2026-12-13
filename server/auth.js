const encoder = new TextEncoder();
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const unhex = text => Uint8Array.from(text.match(/.{2}/g) || [], s => parseInt(s, 16));

export async function digest(text) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text))));
}

export async function hashPassword(password, salt = hex(crypto.getRandomValues(new Uint8Array(16)))) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(salt), iterations: 100000 }, key, 256);
  return `pbkdf2$100000$${salt}$${hex(new Uint8Array(bits))}`;
}

export async function verifyPassword(password, stored) {
  if (typeof stored !== 'string') return false;
  if (!/^pbkdf2\$100000\$[0-9a-f]{32}\$[0-9a-f]{64}$/.test(stored)) return false;
  const actual = await hashPassword(password, stored.split('$')[2]);
  let mismatch = 0;
  for (let i = 0; i < actual.length; i++) mismatch |= actual.charCodeAt(i) ^ stored.charCodeAt(i);
  return mismatch === 0;
}

export function sessionToken(request) {
  return request.headers.get('Cookie')?.match(/(?:^|;\s*)gofit_session=([a-f0-9]{64})(?:;|$)/)?.[1];
}

export function sessionCookie(request, token = '', maxAge = 604800) {
  // Vercel terminates HTTPS at its proxy, so request.url alone may say http.
  const secure = new URL(request.url).protocol === 'https:' || request.headers.get('X-Forwarded-Proto') === 'https';
  return `gofit_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}
