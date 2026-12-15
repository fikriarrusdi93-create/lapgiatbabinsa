import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SI-BABINSA — Koramil 2502/Cijulang | Kodim 0625/Pangandaran",
  description:
    "Aplikasi absensi terintegrasi, pencatatan kegiatan harian, monitoring Koramil, serta cetak Laporan & Pertelaan Kegiatan Babinsa.",
  manifest: "/manifest.json",
  icons: {
    icon: "/logo-tni.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#183326",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
