import React from "react";
import "./erp-table.css";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import { AuthProvider } from "@/lib/auth-context";
import { LanguageProvider } from "@/locales/LanguageContext";
import { AntdLocaleProvider } from "@/locales/AntdLocaleProvider";
import { ErpLayoutGate } from "@/components/layout/ErpLayoutGate";
import { ErpAiCopilot } from "@/components/common/ErpAiCopilot";

export const metadata = {
  title: "ConsIMS System",
  description: "ConsIMS",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body style={{ margin: 0, padding: 0, background: "#f2f6f5", color: "#123443", fontFamily: "Segoe UI, -apple-system, Roboto, sans-serif" }}>
        <AntdRegistry>
          <LanguageProvider>
            <AntdLocaleProvider>
              <AuthProvider>
                <ErpLayoutGate>{children}</ErpLayoutGate>
                <ErpAiCopilot />
              </AuthProvider>
            </AntdLocaleProvider>
          </LanguageProvider>
        </AntdRegistry>
      </body>
    </html>
  );
}
