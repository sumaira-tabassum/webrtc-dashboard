<div align="center">

# WebRTC Dashboard — Video Conferencing Platform

A full-stack video meeting app with peer-to-peer calls, guest join links and an admin dashboard,<br/>
built with **Next.js**, **Supabase** and **WebRTC**.

[**Live Demo**](https://webrtc-dashboard-one.vercel.app/) · [Run Locally](#-getting-started)

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=flat&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?style=flat&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat&logo=supabase&logoColor=white)
![WebRTC](https://img.shields.io/badge/WebRTC-333333?style=flat&logo=webrtc&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat&logo=vercel&logoColor=white)

<img src="docs/screenshots/video-call.png" alt="Video call with three participants" width="100%" />

</div>

---

## 📖 About

**WebRTC Dashboard** lets a team create meetings, invite each other in real time and join video calls straight from the browser, with no install. People without an account can join through a shareable guest link.

Video and audio travel **peer-to-peer over WebRTC**. **Supabase Realtime** handles signaling (offers, answers and ICE candidates) and tracks who is in each room. **Supabase Auth** and Postgres cover sign-in, roles, meetings and notifications.

> **Try it without signing up:** click **Try demo** on the login page. To test a call, start an instant meeting and open the guest link in a second tab or a private window.

---

## ✨ Features

### 🎥 Meetings & Calls
- Peer-to-peer video and audio calls for up to 6 people
- **Instant meetings** with a shareable guest link, valid for 6 hours
- **Private meetings** for registered users, with invites to teammates
- Join any meeting by its ID, or straight from an invite
- Mute, camera on/off and leave controls, a meeting timer and copy-ID button

### 🔔 Real-Time Notifications
- Meeting invites appear instantly as a toast and in the notification panel
- Unread badge, *mark all as read* and one-click **Join Now**

### 🛠️ Admin Dashboard
- Overview of total and active users
- Create, edit and delete users, and set roles (**admin** / **user**) and status
- Filter users by role

### 🔐 Auth & Security
- Email and password sign-in with Supabase Auth
- Protected routes and role checks in the Next.js proxy (middleware)
- Admin-only user management, checked on the server as well as in the UI
- Row-level security in Supabase, so users can't change their own role
- **Try demo** guest mode with a shared demo account that can't manage users

### ⚙️ Under the Hood
- Signaling, presence and room limits built on Supabase Realtime channels
- Light and dark mode
- Seed script that fills the app with realistic sample users, meetings and invites
- Daily keep-alive cron on Vercel, so the free Supabase project doesn't pause

---

## 📸 Screenshots

| Meetings | Users (Admin) |
| :---: | :---: |
| <img src="docs/screenshots/meetings.png" alt="Meetings list with New Meeting menu" /> | <img src="docs/screenshots/users.png" alt="Admin user management" /> |
| **Dashboard & Invites** | **Login & Try Demo** |
| <img src="docs/screenshots/dashboard.png" alt="Dashboard with notification panel" /> | <img src="docs/screenshots/login.png" alt="Login page with Try demo button" /> |

---

## 🧑‍💻 Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui, Radix UI, Motion, Lucide, Sonner |
| **Backend** | Next.js Route Handlers, Supabase (Postgres, Auth, Realtime) |
| **Real-time** | WebRTC (`RTCPeerConnection`), Supabase Realtime broadcast + presence |
| **Hosting** | Vercel (with Vercel Cron) |

---

## 📁 Project Structure

```
webrtc-dashboard/
├── app/
│   ├── (auth)/login/          Login page with "Try demo"
│   ├── (dashboard)/           Dashboard, Meetings and Users pages
│   ├── join/[token]/          Public guest join page
│   └── api/                   Route handlers (users, meetings, demo login, keep-alive)
├── components/
│   ├── dashboard/             Meeting room, tables, modals, navbar, notifications
│   └── ui/                    Shared UI components
├── lib/
│   ├── signaling.ts           Supabase Realtime signaling and presence
│   ├── webrtc.ts              Peer connection setup
│   └── supabase/              Browser, server and proxy clients
├── scripts/                   Sample data seed script
├── docs/                      README screenshots
└── proxy.ts                   Route protection and role checks
```

---

## 🚀 Getting Started

### Prerequisites
- Node.js 20.9+
- A Supabase project with Auth and Realtime enabled, and the `profiles`, `meetings` and `notifications` tables

### 1. Clone and install
```bash
git clone https://github.com/sumaira-tabassum/webrtc-dashboard.git
cd webrtc-dashboard
npm install
```

### 2. Add environment variables
Create a `.env.local` file in the project root (see the table below).

### 3. Run the app
```bash
npm run dev             # http://localhost:3000
```

### 4. (Optional) Load the sample data
```bash
node scripts/seed-demo-data.mjs
```
This creates the demo account plus sample users, meetings and invitations, all with made-up names and `example.com` emails. It's safe to run again, and it only resets the sample accounts.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the local dev server |
| `npm run build` | Build for production |
| `npm run start` | Run the production build |
| `npm run lint` | Check code with ESLint |

---

## 🔑 Environment Variables

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon (public) key |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key, used only on the server for admin actions |
| `DEFAULT_USER_PASSWORD` | Starting password for users created by an admin |
| `DEMO_EMAIL`, `DEMO_PASSWORD` | Demo account used by the **Try demo** button |
| `SEED_ADMIN_PASSWORD`, `SEED_USER_PASSWORD` | Passwords for the sample admin and user (seed script only) |
| `CRON_SECRET` | Protects the daily keep-alive route (set in Vercel) |

> Never commit `.env.local` or expose the service role key in client code.

---

## ☁️ Deployment

The app is deployed on **Vercel**:

1. Import the repository in Vercel.
2. Add the environment variables above in **Settings → Environment Variables**.
3. Deploy. [`vercel.json`](vercel.json) adds a daily cron that calls `/api/keep-alive`, so the free Supabase project stays active.

Calls use Google's public STUN server. For users behind strict networks, add a TURN server in [`lib/webrtc.ts`](lib/webrtc.ts).

---

## 🗺️ Roadmap

- [ ] Screen sharing
- [ ] In-call chat
- [ ] Meeting scheduling
- [ ] Meeting recording
- [ ] Virtual backgrounds
- [ ] TURN server support

---

<div align="center">

Made with 💜 by [Sumaira Tabassum](https://github.com/sumaira-tabassum)

</div>
