import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import type { ReactNode } from "react";
import "@/app/globals.css";
import { RegisterServiceWorker } from "@/components/shared/install-app";

export const metadata: Metadata = {
  title: {
    default: "Horizon",
    template: "%s | Horizon",
  },
  description:
    "AI-powered financial intelligence and business lending workspace.",
  appleWebApp: { capable: true, title: "Horizon", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#0c1a2d" };

type RootLayoutProps = Readonly<{
  children: ReactNode;
}>;

export default async function RootLayout({ children }: RootLayoutProps) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale}>
      <body className="min-h-screen font-sans">
        <NextIntlClientProvider
          locale={locale}
          messages={messages}
          timeZone="Asia/Kolkata"
        >
          {children}
          <RegisterServiceWorker />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
