// Solo servicios de push conocidos: evita que alguien use el server para pegarle a otras direcciones (SSRF).
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/, // Chrome, Edge en Android, la app TWA
  /^android\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/, // Firefox
  /^web\.push\.apple\.com$/, // Safari / iPhone
  /\.notify\.windows\.com$/, // Edge en Windows
];
export function isAllowedPushEndpoint(endpoint: string) {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && !u.port && PUSH_HOSTS.some((r) => r.test(u.hostname));
  } catch {
    return false;
  }
}
