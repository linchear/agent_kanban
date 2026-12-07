// API base URL, baked in at build time. Set NEXT_PUBLIC_API_URL when building
// for a remote host (e.g. NEXT_PUBLIC_API_URL=http://your-server:8090).
export const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

// Base path for all REST endpoints
export const API = `${API_BASE}/api`;

// Server-Sent Events stream used by useLiveUpdates
export const EVENTS_URL = `${API_BASE}/api/events`;