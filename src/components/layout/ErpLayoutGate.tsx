"use client";

import React from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";

const ErpLayout = dynamic(
  () => import("@/components/layout/ErpLayout").then((mod) => mod.ErpLayout)
);

export const ErpLayoutGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const isPrintPage = pathname.includes("/print");

  if (pathname === "/login" || isPrintPage) {
    return <>{children}</>;
  }

  return <ErpLayout>{children}</ErpLayout>;
};
