import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import PwaInstaller from "@/components/pwa-installer";
import "./globals.css";

export const metadata: Metadata = {
  title: "EdgeFX — Trading Analysis App",
  description: "আপনার চার্ট, আপনার স্ট্র্যাটেজি। লাইভ ক্রিপ্টো চার্ট, ফরেক্স, স্টক ও কমোডিটি বিশ্লেষণ করুন এবং পেপার ট্রেডিং অনুশীলন করুন।",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "EdgeFX",
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#101316",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
      </head>
      <body>
        {children}
        <PwaInstaller />
      </body>
    </html>
  );
}
