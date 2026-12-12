// Seeds realistic sample data (users, meetings, notifications) into Supabase.
// Safe to re-run: it resets the sample accounts and their meetings/notifications
// and leaves every other account alone.
//
// Run:  node scripts/seed-demo-data.mjs
// Needs in .env.local: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
// DEMO_EMAIL, DEMO_PASSWORD, SEED_ADMIN_PASSWORD, SEED_USER_PASSWORD.
// All names are made up and every email uses example.com.

import fs from "node:fs";

const env = { ...process.env };
if (fs.existsSync(".env.local")) {
  for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const i = line.indexOf("=");
    if (i > 0 && !line.trim().startsWith("#")) env[line.slice(0, i).trim()] ??= line.slice(i + 1).trim();
  }
}

const URL_ = env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = env.SUPABASE_SERVICE_ROLE_KEY;
for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "DEMO_EMAIL", "DEMO_PASSWORD", "SEED_ADMIN_PASSWORD", "SEED_USER_PASSWORD"]) {
  if (!env[k]) throw new Error(`Missing ${k} in .env.local`);
}

const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
async function api(path, options = {}) {
  const res = await fetch(URL_ + path, { headers, ...options });
  const text = await res.text();
  if (!res.ok) throw new Error(`${options.method ?? "GET"} ${path} -> ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

const now = Date.now();
const DAY = 24 * 60 * 60 * 1000;
const at = (daysAgo, hour, minute = 0) => {
  const d = new Date(now - daysAgo * DAY);
  d.setUTCHours(hour, minute, 0, 0);
  return d.toISOString();
};

// key, name, email, role, status, password (only the 3 login accounts get a known password)
const PEOPLE = [
  { key: "maya", full_name: "Maya Chen", email: "maya.chen@example.com", role: "admin", password: env.SEED_ADMIN_PASSWORD, joined: 120 },
  { key: "daniel", full_name: "Daniel Brooks", email: "daniel.brooks@example.com", role: "user", password: env.SEED_USER_PASSWORD, joined: 95 },
  { key: "demo", full_name: "Jordan Rivera", email: env.DEMO_EMAIL, role: "user", password: env.DEMO_PASSWORD, joined: 60 },
  { key: "priya", full_name: "Priya Patel", email: "priya.patel@example.com", role: "admin", joined: 110 },
  { key: "lucas", full_name: "Lucas Martin", email: "lucas.martin@example.com", role: "user", joined: 88 },
  { key: "sofia", full_name: "Sofia Alvarez", email: "sofia.alvarez@example.com", role: "user", joined: 80 },
  { key: "ethan", full_name: "Ethan Walker", email: "ethan.walker@example.com", role: "user", joined: 74 },
  { key: "amara", full_name: "Amara Okafor", email: "amara.okafor@example.com", role: "user", joined: 70 },
  { key: "noah", full_name: "Noah Kim", email: "noah.kim@example.com", role: "user", joined: 52 },
  { key: "hannah", full_name: "Hannah Schmidt", email: "hannah.schmidt@example.com", role: "user", joined: 45 },
  { key: "omar", full_name: "Omar Haddad", email: "omar.haddad@example.com", role: "user", status: "inactive", joined: 40 },
  { key: "chloe", full_name: "Chloe Dubois", email: "chloe.dubois@example.com", role: "user", joined: 33 },
  { key: "ryan", full_name: "Ryan O'Connor", email: "ryan.oconnor@example.com", role: "user", status: "inactive", joined: 21 },
  { key: "leila", full_name: "Leila Nasser", email: "leila.nasser@example.com", role: "user", joined: 12 },
];

const randomPassword = () => `Seed-${crypto.randomUUID()}`;

// 1. Auth users + profiles
const existing = (await api("/auth/v1/admin/users?per_page=1000")).users;
const ids = {};
for (const p of PEOPLE) {
  const found = existing.find((u) => u.email?.toLowerCase() === p.email.toLowerCase());
  const password = p.password ?? randomPassword();
  if (found) {
    await api(`/auth/v1/admin/users/${found.id}`, { method: "PUT", body: JSON.stringify({ password, email_confirm: true }) });
    ids[p.key] = found.id;
  } else {
    const created = await api("/auth/v1/admin/users", { method: "POST", body: JSON.stringify({ email: p.email, password, email_confirm: true }) });
    ids[p.key] = created.id;
  }
}

await api("/rest/v1/profiles?on_conflict=id", {
  method: "POST",
  headers: { ...headers, Prefer: "resolution=merge-duplicates" },
  body: JSON.stringify(
    PEOPLE.map((p) => ({
      id: ids[p.key],
      email: p.email,
      full_name: p.full_name,
      role: p.role,
      status: p.status ?? "active",
      created_at: at(p.joined, 9, 30),
    }))
  ),
});

// 2. Reset the sample accounts' meetings and notifications
const idList = `(${Object.values(ids).join(",")})`;
await api(`/rest/v1/notifications?user_id=in.${idList}`, { method: "DELETE" });
await api(`/rest/v1/meetings?host_user_id=in.${idList}`, { method: "DELETE" });

const name = (k) => PEOPLE.find((p) => p.key === k).full_name;
const room = () => `lum-${crypto.randomUUID().slice(0, 4)}-${crypto.randomUUID().slice(0, 3)}`;
const token = () => `${crypto.randomUUID().slice(0, 3)}-${crypto.randomUUID().slice(4, 7)}`;

// title, host, guest link?, days ago, hour (UTC)
const MEETINGS = [
  ["Weekly Product Sync", "maya", false, 0, 7, 30],
  ["Client Onboarding: Northwind", "priya", true, 0, 6, 0],
  ["Design Review: Mobile App", "sofia", false, 1, 11, 0],
  ["Sprint Planning", "daniel", false, 2, 8, 0],
  ["Candidate Interview: Frontend", "amara", true, 3, 10, 30],
  ["Marketing Standup", "lucas", false, 4, 5, 15],
  ["Customer Feedback Session", "jordan", true, 5, 12, 0],
  ["Q1 Roadmap Workshop", "maya", false, 7, 9, 0],
  ["Support Escalation Huddle", "ethan", false, 9, 13, 45],
  ["Partner Demo: Acme Corp", "priya", true, 12, 14, 0],
  ["Accessibility Audit Review", "sofia", false, 14, 10, 0],
  ["Backend Architecture Deep Dive", "daniel", false, 16, 9, 30],
  ["Vendor Call: Globex Cloud", "amara", true, 18, 13, 0],
  ["Monthly All-Hands", "maya", false, 21, 15, 0],
].map(([title, host, guest, daysAgo, h, m]) => {
  const hostKey = host === "jordan" ? "demo" : host;
  const created = at(daysAgo, h, m);
  return {
    room_id: room(),
    guest_token: token(),
    title,
    host_user_id: ids[hostKey],
    host_name: name(hostKey),
    guest_access_enabled: guest,
    status: "active",
    created_at: created,
    expires_at: guest ? new Date(new Date(created).getTime() + 6 * 60 * 60 * 1000).toISOString() : null,
  };
});

const meetings = await api("/rest/v1/meetings", {
  method: "POST",
  headers: { ...headers, Prefer: "return=representation" },
  body: JSON.stringify(MEETINGS),
});
const roomOf = (title) => meetings.find((m) => m.title === title).room_id;

// 3. Invitations for the three login accounts (and a few teammates)
const invite = (to, from, title, minutesAgo, read) => ({
  user_id: ids[to],
  title: "Meeting Invitation",
  message: `${name(from)} invited you to "${title}"`,
  type: "meeting_invite",
  meeting_id: roomOf(title),
  read,
  sender_id: ids[from],
  sender_name: name(from),
  created_at: new Date(now - minutesAgo * 60 * 1000).toISOString(),
});

const NOTIFICATIONS = [];
for (const to of ["maya", "daniel", "demo"]) {
  const from = (k) => (k === to ? "hannah" : k);
  NOTIFICATIONS.push(
    invite(to, from("maya"), "Weekly Product Sync", 25, false),
    invite(to, from("priya"), "Client Onboarding: Northwind", 70, false),
    invite(to, from("sofia"), "Design Review: Mobile App", 60 * 26, false),
    invite(to, from("daniel"), "Sprint Planning", 60 * 50, true),
    invite(to, from("amara"), "Candidate Interview: Frontend", 60 * 74, true),
    invite(to, from("lucas"), "Marketing Standup", 60 * 98, true)
  );
}
for (const to of ["priya", "sofia", "lucas", "ethan", "amara", "noah"]) {
  NOTIFICATIONS.push(invite(to, "maya", "Weekly Product Sync", 25, false));
}

await api("/rest/v1/notifications", { method: "POST", body: JSON.stringify(NOTIFICATIONS) });

console.log(`Seeded ${PEOPLE.length} users, ${meetings.length} meetings, ${NOTIFICATIONS.length} notifications.`);
