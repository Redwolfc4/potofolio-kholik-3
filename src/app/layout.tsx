import "@/styles/globals.css";
import { Poppins } from "next/font/google";
import type { Metadata, Viewport } from "next";
import { defaultLocale } from "@/lib/i18n";
import PWARegister from "@/components/pwa-register";
import QueryProvider from "@/components/providers/query-provider";
import SmoothScrollProvider from "@/components/providers/smooth-scroll-provider";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5ede3" },
    { media: "(prefers-color-scheme: dark)", color: "#19110d" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL("https://salahudinkholikprasetyono.netlify.app"),
  applicationName: "SK Portofolio",
  title: "Salahudin Kholik — Frontend Developer",
  description: "Portofolio of Salahudin Kholik Prasetyono — A frontend developer focused on building modern, animated, and accessible web experiences using Next.js and Tailwind CSS.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: "/imgPortofolio/pwa-icon192.ico",
  },
  openGraph: {
    title: "Salahudin Kholik — Frontend Developer",
    description: "Portofolio of Salahudin Kholik Prasetyono — A frontend developer focused on building modern, animated, and accessible web experiences using Next.js and Tailwind CSS.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SK Portofolio",
  },
  manifest: "/manifest.json",
  formatDetection: {
    telephone: false,
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang={defaultLocale} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://media.licdn.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://media.licdn.com" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body className={`${poppins.variable} antialiased`} suppressHydrationWarning>
        <QueryProvider>
          <SmoothScrollProvider />
          <PWARegister />
          {children}
        </QueryProvider>
      </body>
    </html>
  );
}
