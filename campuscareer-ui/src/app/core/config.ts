// Small app-wide constants in one place.

/** Every backend call is a relative URL: the dev proxy (proxy.conf.json) forwards /api to :8080. */
export const API = '/api';

/** Base of the activation link the admin copies (no email server in dev, see the API contract). */
export const ACTIVATION_LINK_BASE = 'http://localhost:4200/activate?token=';

/** How often the notification bell asks for the unread count. */
export const NOTIFICATION_POLL_MS = 30_000;

/** Client-side upload limits (the server checks again; never trust only the browser). */
export const MAX_RESUME_BYTES = 2 * 1024 * 1024;
export const MAX_CSV_BYTES = 1024 * 1024;
