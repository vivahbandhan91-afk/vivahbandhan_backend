const DEFAULT_ALLOWED_ORIGINS = [
  'https://kalyanutsav.com',
  'https://www.kalyanutsav.com',
  'https://api.kalyanutsav.com',
  'https://vivahbandhan-backend.onrender.com',
  'https://vivah-bandhan-user.vercel.app',
  'https://vivha-bandhan-admin.vercel.app',
];

const ALLOWED_ORIGIN_PATTERNS: RegExp[] = [
  /^https:\/\/([a-z0-9-]+\.)*kalyanutsav\.com$/i,
  /^https:\/\/(vivah-?bandhan|vivha-?bandhan|vivah-?vendor|vivha-?vendor|kalyanutsav)[a-z0-9-]*\.vercel\.app$/i,
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i,
];

function getEnvAllowedOrigins(): string[] {
  const rawValues = [
    process.env.CORS_ORIGINS,
    process.env.FRONTEND_URL,
    process.env.VENDOR_URL,
    process.env.ADMIN_URL,
  ]
    .filter((v): v is string => Boolean(v && v.trim()))
    .join(',');

  if (!rawValues) {
    return [];
  }

  return rawValues
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

/**
 * Checks whether a request Origin is an authorized frontend or local dev origin.
 */
export function isAllowedCorsOrigin(origin?: string): boolean {
  // Non-browser / same-origin requests without an Origin header
  if (!origin) {
    return true;
  }

  const normalized = origin.trim().replace(/\/+$/, '');
  const exactAllowlist = new Set([
    ...DEFAULT_ALLOWED_ORIGINS,
    ...getEnvAllowedOrigins(),
  ]);

  if (exactAllowlist.has(normalized)) {
    return true;
  }

  return ALLOWED_ORIGIN_PATTERNS.some((pattern) => pattern.test(normalized));
}

/**
 * Express/Socket.IO CORS origin callback that rejects untrusted origins without reflecting them.
 */
export function corsOriginValidator(
  origin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void,
): void {
  callback(null, isAllowedCorsOrigin(origin));
}
