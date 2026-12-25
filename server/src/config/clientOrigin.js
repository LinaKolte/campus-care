const defaultClientOrigin = 'http://localhost:5173';
const localOriginPattern = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/;

export function isAllowedClientOrigin(origin) {
  if (!origin) return true;

  const configuredOrigins = (process.env.CLIENT_ORIGIN || defaultClientOrigin)
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);

  return configuredOrigins.includes(origin)
    || (process.env.NODE_ENV !== 'production' && localOriginPattern.test(origin));
}

export function clientOriginCallback(origin, callback) {
  callback(null, isAllowedClientOrigin(origin));
}
