// One admin password, kept in the ADMIN_PASSWORD environment variable. Signing in
// gives a cookie that is signed with it, so changing the password signs everyone out.
import { createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE = 'manika_admin';
const HOURS = 12;

const sign = (text) => createHmac('sha256', `manika:${process.env.ADMIN_PASSWORD}`).update(text).digest('hex');
const same = (a, b) => {
  const x = createHmac('sha256', 'compare').update(a).digest();
  const y = createHmac('sha256', 'compare').update(b).digest();
  return timingSafeEqual(x, y);
};

export const configured = () => Boolean(process.env.ADMIN_PASSWORD);
export const passwordMatches = (given) => configured() && typeof given === 'string' && same(given, process.env.ADMIN_PASSWORD);

export function sessionCookie(request, { end = false } = {}) {
  const until = String(Date.now() + HOURS * 3600e3);
  const value = end ? '' : `${until}.${sign(until)}`;
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE}=${value}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${end ? 0 : HOURS * 3600}${secure}`;
}

export function signedIn(request) {
  if (!configured()) return false;
  const value = request.headers.get('cookie')?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`))?.[1];
  const [until, mac] = value?.split('.') ?? [];
  return Boolean(mac) && Number(until) > Date.now() && same(mac, sign(until));
}
