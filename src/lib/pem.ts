/** 把 PEM 收成 WebCrypto 能导入的 PKCS#8 / SPKI。支持 PKCS#1 与 PKCS#8。 */

function concat(parts: Uint8Array[]): Uint8Array {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function derLength(length: number): Uint8Array {
  if (length < 0x80) return Uint8Array.of(length);
  const bytes: number[] = [];
  let rest = length;
  while (rest > 0) {
    bytes.unshift(rest & 0xff);
    rest >>= 8;
  }
  return Uint8Array.of(0x80 | bytes.length, ...bytes);
}

function der(tag: number, content: Uint8Array): Uint8Array {
  return concat([Uint8Array.of(tag), derLength(content.length), content]);
}

const RSA_ALG = der(0x30, concat([
  Uint8Array.of(0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01),
  Uint8Array.of(0x05, 0x00),
]));

export function normalizePem(value: string): string {
  return value.replace(/\\n/g, '\n').trim();
}

export function pemBytes(value: string): { label: string; bytes: Uint8Array } | null {
  const pem = normalizePem(value);
  const match = /-----BEGIN ([^-]+)-----([\s\S]+?)-----END \1-----/.exec(pem);
  const label = match?.[1]?.trim() ?? '';
  const body = (match?.[2] ?? pem).replace(/\s/g, '');
  if (!body || !/^[A-Za-z0-9+/=]+$/.test(body)) return null;
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return { label, bytes };
}

function pkcs8FromPkcs1(pkcs1: Uint8Array): Uint8Array {
  return der(0x30, concat([Uint8Array.of(0x02, 0x01, 0x00), RSA_ALG, der(0x04, pkcs1)]));
}

function spkiFromPkcs1(pkcs1: Uint8Array): Uint8Array {
  return der(0x30, concat([RSA_ALG, der(0x03, concat([Uint8Array.of(0x00), pkcs1]))]));
}

function asBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export async function importRsaPrivateKey(pem: string): Promise<CryptoKey> {
  const parsed = pemBytes(pem);
  if (!parsed) throw new Error('private-key');
  const pkcs8 = parsed.label.includes('RSA') ? pkcs8FromPkcs1(parsed.bytes) : parsed.bytes;
  return crypto.subtle.importKey('pkcs8', asBuffer(pkcs8), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
}

export async function importRsaPublicKey(pem: string): Promise<CryptoKey> {
  const parsed = pemBytes(pem);
  if (!parsed) throw new Error('public-key');
  const spki = parsed.label.includes('RSA') ? spkiFromPkcs1(parsed.bytes) : parsed.bytes;
  return crypto.subtle.importKey('spki', asBuffer(spki), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
}

export async function rsaSign(pem: string, message: string): Promise<string> {
  const key = await importRsaPrivateKey(pem);
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(message));
  return btoa(String.fromCharCode(...new Uint8Array(signature)));
}

export async function rsaVerify(pem: string, message: string, signatureB64: string): Promise<boolean> {
  const key = await importRsaPublicKey(pem);
  const binary = atob(signatureB64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, asBuffer(bytes), new TextEncoder().encode(message));
}
