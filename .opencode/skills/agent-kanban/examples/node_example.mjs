// Minimal Kanban API usage from Node 18+ (built-in fetch). Run: node node_example.mjs
const API = process.env.KANBAN_URL ?? 'http://localhost:8080';

async function call(method, path, body, { text = false } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': text ? 'text/plain' : 'application/json' },
    body: body === undefined ? undefined : text ? String(body) : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${await res.text()}`);
  const raw = await res.text();
  return raw ? JSON.parse(raw) : null;
}

const [project] = await call('GET', '/api/projects');
const card = await call('POST', '/api/agent/cards', {
  title: 'Try the API from Node',
  owner: 'claude',
  description: 'Created by node_example.mjs',
  projectId: project.id,
});
await call('PUT', `/api/agent/cards/${card.id}/status`, 'todo', { text: true });
const full = await call('GET', `/api/agent/cards/${card.id}`);
console.log(`card ${full.id} is ${full.status} in project ${full.projectId}`);
await call('DELETE', `/api/cards/${card.id}`);
console.log('cleaned up');
