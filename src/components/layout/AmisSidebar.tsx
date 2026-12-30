"use client";

import React, { useState, useRef, useEffect } from "react";
import { Tooltip, Typography } from "antd";
import {
  IconFileText,
  IconFileCheck,
  IconShoppingCart,
  IconClipboardCheck,
  IconBuildingWarehouse,
  IconReceipt2,
  IconBuildingCommunity,
  IconUserCheck,
  IconDatabase,
  IconChevronRight,
} from "@tabler/icons-react";
import { useTranslation } from "@/locales/LanguageContext";

const { Text } = Typography;

export interface FlyoutLink {
  key: string;
  label: string;
  path: string;
}

export interface FlyoutColumn {
  title: string;
  items: FlyoutLink[];
}

export interface SidebarNavItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  path?: string;
  matchPrefixes?: string[];
  columns?: FlyoutColumn[];
  dividerAfter?: boolean;
}

interface AmisSidebarProps {
  collapsed: boolean;
  activePath: string;
  onNavigate: (path: string) => void;
}

export const SIDEBAR_EXPANDED_WIDTH = 212;
export const SIDEBAR_COLLAPSED_WIDTH = 56;

export const AmisSidebar: React.FC<AmisSidebarProps> = ({
  collapsed,
  activePath,
  onNavigate,
}) => {
  const { t, language } = useTranslation();
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [flyoutTop, setFlyoutTop] = useState<number>(80);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sidebarWidth = collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH;

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  const navItems: SidebarNavItem[] = [
    {
      key: "/quotations",
      label: t("menu.quotations"),
      icon: <IconFileText size={18} strokeWidth={1.75} />,
      path: "/quotations",
      matchPrefixes: ["/quotations"],
    },
    {
      key: "/contracts",
      label: t("menu.contracts"),
      icon: <IconFileCheck size={18} strokeWidth={1.75} />,
      path: "/contracts",
      matchPrefixes: ["/contracts"],
    },
    {
      key: "purchase-orders-group",
      label: t("menu.purchaseOrders"),
      icon: <IconShoppingCart size={18} strokeWidth={1.75} />,
      path: "/purchase-orders",
      matchPrefixes: ["/purchase-orders"],
      columns: [
        {
          title: language === "en" ? "Operations" : "Nghiệp vụ",
          items: [
            { key: "/purchase-orders", label: t("menu.purchaseOrders"), path: "/purchase-orders" },
            { key: "/purchase-orders/processing", label: t("menu.orderProcessing"), path: "/purchase-orders/processing" },
          ],
        },
      ],
    },
    {
      key: "warehouse",
      label: t("menu.warehouse"),
      icon: <IconBuildingWarehouse size={18} strokeWidth={1.75} />,
      path: "/warehouse/receipt",
      matchPrefixes: ["/warehouse"],
      columns: [
        {
          title: language === "en" ? "Operations" : "Nghiệp vụ",
          items: [
            { key: "/warehouse/receipt", label: t("menu.receipt"), path: "/warehouse/receipt" },
            { key: "/warehouse/requisition", label: t("menu.requisition"), path: "/warehouse/requisition" },
            { key: "/warehouse/issue", label: t("menu.issue"), path: "/warehouse/issue" },
            { key: "/warehouse/stocktake", label: t("menu.stocktake"), path: "/warehouse/stocktake" },
          ],
        },
        {
          title: language === "en" ? "Utilities & Reports" : "Tiện ích & Báo cáo",
          items: [
            { key: "/warehouse/inventory", label: t("menu.inventory"), path: "/warehouse/inventory" },
            { key: "/warehouse/period-report", label: t("menu.periodReport"), path: "/warehouse/period-report" },
            { key: "/warehouse/period-control", label: t("menu.periodControl"), path: "/warehouse/period-control" },
          ],
        },
      ],
    },
    {
      key: "submissions-group",
      label: t("menu.submissions"),
      icon: <IconClipboardCheck size={18} strokeWidth={1.75} />,
      path: "/submissions",
      matchPrefixes: ["/submissions"],
      columns: [
        {
          title: language === "en" ? "Operations" : "Nghiệp vụ",
          items: [
            { key: "/submissions", label: t("menu.submissions"), path: "/submissions" },
            { key: "/submissions-v2", label: t("menu.submissionsV2"), path: "/submissions-v2" },
          ],
        },
      ],
    },
    {
      key: "/invoices",
      label: t("menu.invoices"),
      icon: <IconReceipt2 size={18} strokeWidth={1.75} />,
      path: "/invoices",
      matchPrefixes: ["/invoices"],
    },
    {
      key: "/project-contracts",
      label: t("menu.projectContracts"),
      icon: <IconBuildingCommunity size={18} strokeWidth={1.75} />,
      path: "/project-contracts",
      matchPrefixes: ["/project-contracts", "/main-contracts"],
      dividerAfter: true,
    },
    {
      key: "declarations",
      label: t("menu.declarations"),
      icon: <IconDatabase size={18} strokeWidth={1.75} />,
      path: "/declarations/clients",
      matchPrefixes: ["/declarations"],
      columns: [
        {
          title: language === "en" ? "Master Data" : "Danh mục",
          items: [
            { key: "/declarations/clients", label: t("menu.declareClients"), path: "/declarations/clients" },
            { key: "/declarations/payment-terms", label: t("menu.declarePaymentTerms"), path: "/declarations/payment-terms" },
          ],
        },
      ],
    },
    {
      key: "system-tools",
      label: language === "en" ? "Utilities" : "Tiện ích",
      icon: <IconUserCheck size={18} strokeWidth={1.75} />,
      path: "/replace-task-assignment",
      matchPrefixes: ["/replace-task-assignment", "/vcontract-history"],
      columns: [
        {
          title: language === "en" ? "System Utilities" : "Tiện ích hệ thống",
          items: [
            { key: "/replace-task-assignment", label: t("menu.replaceTaskAssignment"), path: "/replace-task-assignment" },
            { key: "/vcontract-history", label: t("menu.vcontractHistory"), path: "/vcontract-history" },
          ],
        },
      ],
    },
  ];

  const isItemActive = (item: SidebarNavItem) => {
    if (item.matchPrefixes?.some((prefix) => activePath === prefix || activePath.startsWith(prefix + "/"))) {
      return true;
    }
    return item.path === activePath;
  };

  const handleItemMouseEnter = (item: SidebarNavItem, e: React.MouseEvent<HTMLDivElement>) => {
    clearCloseTimer();
    if (!item.columns || item.columns.length === 0) {
      setHoveredKey(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const estimatedHeight = 280;
    const maxTop = typeof window !== "undefined" ? Math.max(48, window.innerHeight - estimatedHeight - 16) : 400;
    setFlyoutTop(Math.min(rect.top, maxTop));
    setHoveredKey(item.key);
  };

  const handleMouseLeaveArea = () => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setHoveredKey(null);
    }, 130);
  };

  const hoveredItem = navItems.find((item) => item.key === hoveredKey && item.columns?.length);

  return (
    <>
      <aside
        style={{
          width: sidebarWidth,
          minWidth: sidebarWidth,
          maxWidth: sidebarWidth,
          height: "100vh",
          position: "sticky",
          top: 0,
          zIndex: 102,
          background: "linear-gradient(180deg, #0b222c 0%, #091a22 70%, #07141a 100%)",
          boxShadow: "2px 0 8px rgba(18, 52, 67, 0.16)",
          display: "flex",
          flexDirection: "column",
          transition: "width 0.18s ease, min-width 0.18s ease, max-width 0.18s ease",
          userSelect: "none",
        }}
        onMouseLeave={handleMouseLeaveArea}
      >
        {/* Brand Header */}
        <div
          onClick={() => onNavigate("/quotations")}
          style={{
            height: 48,
            display: "flex",
            alignItems: "center",
            justifyContent: collapsed ? "center" : "flex-start",
            padding: collapsed ? "0" : "0 14px",
            background: "#081d26",
            gap: 10,
            borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          <IconBuildingCommunity size={21} strokeWidth={1.9} style={{ color: "#10B981", flexShrink: 0 }} />
          {!collapsed && (
            <Text
              strong
              style={{
                color: "#FFFFFF",
                fontSize: 15,
                lineHeight: 1.2,
                letterSpacing: "-0.2px",
                whiteSpace: "nowrap",
              }}
            >
              ConsIMS
            </Text>
          )}
        </div>

        {/* Primary Module List */}
        <nav
          style={{
            flex: 1,
            overflowY: "auto",
            overflowX: "hidden",
            padding: "8px 0 12px",
          }}
        >
          {navItems.map((item) => {
            const active = isItemActive(item);
            const isHovered = hoveredKey === item.key;

            const rowNode = (
              <div
                key={item.key}
                onMouseEnter={(e) => handleItemMouseEnter(item, e)}
                onClick={() => {
                  if (item.path) {
                    setHoveredKey(null);
                    onNavigate(item.path);
                  }
                }}
                style={{
                  position: "relative",
                  height: 38,
                  margin: "1px 6px",
                  padding: collapsed ? "0" : "0 10px",
                  borderRadius: 5,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: collapsed ? "center" : "space-between",
                  gap: 10,
                  cursor: "pointer",
                  color: active || isHovered ? "#FFFFFF" : "#cbd5e1",
                  background: active
                    ? "rgba(255, 255, 255, 0.13)"
                    : isHovered
                    ? "rgba(255, 255, 255, 0.08)"
                    : "transparent",
                  fontWeight: active ? 600 : 400,
                  fontSize: 13,
                  transition: "background 0.12s ease, color 0.12s ease",
                }}
              >
                {/* Left green indicator bar like AMIS */}
                {active && (
                  <span
                    style={{
                      position: "absolute",
                      left: -6,
                      top: 4,
                      bottom: 4,
                      width: 3.5,
                      borderRadius: "0 3px 3px 0",
                      background: "#10B981",
                    }}
                  />
                )}

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    minWidth: 0,
                    overflow: "hidden",
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      color: active ? "#10B981" : isHovered ? "#FFFFFF" : "#94a3b8",
                    }}
                  >
                    {item.icon}
                  </span>
                  {!collapsed && (
                    <span
                      style={{
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {item.label}
                    </span>
                  )}
                </div>

                {!collapsed && item.columns && item.columns.length > 0 && (
                  <IconChevronRight
                    size={14}
                    strokeWidth={1.8}
                    style={{
                      flexShrink: 0,
                      color: isHovered ? "#FFFFFF" : "rgba(148, 163, 184, 0.65)",
                    }}
                  />
                )}
              </div>
            );

            return (
              <React.Fragment key={item.key}>
                {collapsed && !item.columns ? (
                  <Tooltip title={item.label} placement="right">
                    {rowNode}
                  </Tooltip>
                ) : (
                  rowNode
                )}
                {item.dividerAfter && (
                  <div
                    style={{
                      height: 1,
                      background: "rgba(255, 255, 255, 0.1)",
                      margin: "8px 12px",
                    }}
                  />
                )}
              </React.Fragment>
            );
          })}
        </nav>
      </aside>

      {/* AMIS-style Mega Flyout Panel */}
      {hoveredItem && hoveredItem.columns && (
        <div
          onMouseEnter={clearCloseTimer}
          onMouseLeave={handleMouseLeaveArea}
          style={{
            position: "fixed",
            left: sidebarWidth,
            top: flyoutTop,
            zIndex: 1050,
            background: "#0a1e26",
            border: "1px solid rgba(255, 255, 255, 0.12)",
            borderLeft: "2px solid #10B981",
            borderRadius: "0 8px 8px 0",
            boxShadow: "8px 12px 32px rgba(0, 0, 0, 0.36)",
            padding: 12,
            display: "flex",
            gap: 14,
            minHeight: 160,
          }}
        >
          {hoveredItem.columns.map((col, idx) => (
            <div key={idx} style={{ minWidth: 196 }}>
              <div
                style={{
                  background: "rgba(255, 255, 255, 0.06)",
                  padding: "6px 12px",
                  borderRadius: 4,
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#94a3b8",
                  marginBottom: 6,
                }}
              >
                {col.title}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {col.items.map((link) => {
                  const linkActive = activePath === link.path || activePath.startsWith(link.path + "/");
                  return (
                    <div
                      key={link.key}
                      onClick={() => {
                        setHoveredKey(null);
                        onNavigate(link.path);
                      }}
                      style={{
                        padding: "7px 12px",
                        borderRadius: 4,
                        fontSize: 13,
                        cursor: "pointer",
                        color: linkActive ? "#34d399" : "#e2e8f0",
                        fontWeight: linkActive ? 600 : 400,
                        background: linkActive ? "rgba(16, 185, 129, 0.12)" : "transparent",
                        transition: "background 0.12s ease, color 0.12s ease",
                        whiteSpace: "nowrap",
                      }}
                      onMouseEnter={(e) => {
                        if (!linkActive) {
                          e.currentTarget.style.background = "rgba(255, 255, 255, 0.08)";
                          e.currentTarget.style.color = "#FFFFFF";
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!linkActive) {
                          e.currentTarget.style.background = "transparent";
                          e.currentTarget.style.color = "#e2e8f0";
                        }
                      }}
                    >
                      {link.label}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
};
