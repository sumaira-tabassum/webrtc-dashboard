import "./globals.css";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import type { Metadata } from "next";

const title = "WebRTC Video Dashboard";
const description =
  "Video calling platform for up to 6 people with guest links, roles and real-time notifications. Next.js, TypeScript, Supabase, WebRTC.";

export const metadata: Metadata = {
  metadataBase: new URL("https://webrtc-dashboard-one.vercel.app"),
  title,
  description,
  openGraph: { title, description, url: "/", siteName: "WebRTC", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

const satoshi = localFont({
  src: [
    {
      path: "../fonts/Satoshi-Regular.otf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../fonts/Satoshi-Medium.otf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../fonts/Satoshi-Bold.otf",
      weight: "700",
      style: "normal",
    },
  ],
});

const themeScript = `
  try {
    const storedTheme = localStorage.getItem("theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const shouldUseDark = storedTheme ? storedTheme === "dark" : prefersDark;
    document.documentElement.classList.toggle("dark", shouldUseDark);
  } catch (_) {}
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={satoshi.className}>
        {children}
        <Toaster richColors />
      </body>
    </html>
  );
}
