"use client";

import React from "react";
import { Drawer } from "antd";
import { IconGitBranch } from "@tabler/icons-react";
import { useTranslation } from "@/locales/LanguageContext";
import WorkflowRaciTable from "@/components/common/WorkflowRaciTable";
import { StocktakeItem, formatStocktakeDate } from "./types";

export interface StocktakeApprovalStep {
  SubmissionId?: number;
  StocktakeId?: number;
  AssignmentId?: number;
  TaskId?: number;
  UserId?: number;
  FullName?: string;
  Role?: string;
  RoleLevel?: number;
  WorkType?: string;
  ApprovalStatus?: number | null;
  ApprovalStatus3?: number | null;
  ApprovalStatusName?: string | null;
  ApprovalDecision?: string | null;
  ActualStart?: string | null;
  ActualFinish?: string | null;
  Remarks?: string | null;
  RowNum?: number;
}

interface StocktakeWorkflowDrawerProps {
  open: boolean;
  onClose: () => void;
  stocktake: StocktakeItem | null;
  countedValue?: number;
  workflowData: StocktakeApprovalStep[];
  loading: boolean;
  onRefresh: () => void;
}

export default function StocktakeWorkflowDrawer({
  open,
  onClose,
  stocktake,
  countedValue,
  workflowData,
  loading,
  onRefresh,
}: StocktakeWorkflowDrawerProps) {
  const { language } = useTranslation();
  const isEn = language === "en";
  const numLocale = isEn ? "en-US" : "vi-VN";

  const docCode = stocktake?.DocCode || (stocktake?.StocktakeId ? `#${stocktake.StocktakeId}` : "---");
  const stocktakeId = stocktake?.StocktakeId ?? "---";
  const warehouseDisplay = stocktake?.WarehouseCode
    ? `${stocktake.WarehouseCode} - ${stocktake.WarehouseName || ""}`.trim()
    : stocktake?.WarehouseName || "---";
  const stocktakeDate = formatStocktakeDate(stocktake?.StocktakeDate);
  const description = stocktake?.Description || "---";
  const totalValue = Number(countedValue ?? stocktake?.TotalCountedValue ?? 0);

  return (
    <Drawer
      title={
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: "50%",
              background: "#dce5e6",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <IconGitBranch size={20} strokeWidth={1.8} style={{ color: "#008f89" }} />
          </div>
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, color: "#008f89", lineHeight: "22px" }}>
              {isEn ? "Stocktake Approval Workflow" : "Quy trình phê duyệt Kiểm kê kho"}
            </div>
            <div style={{ fontSize: 12, color: "#718894", marginTop: 2 }}>
              {isEn ? "Stocktake No." : "Số biên bản"}: <strong>{docCode}</strong> · ID #{stocktakeId}
            </div>
          </div>
        </div>
      }
      placement="right"
      width="54vw"
      open={open}
      onClose={onClose}
      styles={{ body: { padding: "20px 24px", background: "#fbfcfc" } }}
    >
      {/* THÔNG TIN TỔNG QUAN BIÊN BẢN KIỂM KÊ */}
      <div style={{ marginBottom: 20 }}>
        <div
          style={{
            fontSize: 12,
            fontWeight: 700,
            color: "#718894",
            letterSpacing: 0.5,
            marginBottom: 8,
            textTransform: "uppercase",
          }}
        >
          {isEn ? "STOCKTAKE SUMMARY" : "THÔNG TIN BIÊN BẢN KIỂM KÊ"}
        </div>
        <div className="erp-summary-card">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 12,
            }}
          >
            {/* Ô 1: Số biên bản */}
            <div className="erp-summary-box">
              <span className="erp-summary-label">
                {isEn ? "Stocktake No." : "Số biên bản"}
              </span>
              <div className="erp-summary-value mono">{docCode}</div>
            </div>

            {/* Ô 2: Kho kiểm kê */}
            <div className="erp-summary-box">
              <span className="erp-summary-label">
                {isEn ? "Warehouse" : "Kho kiểm kê"}
              </span>
              <div className="erp-summary-value" title={warehouseDisplay}>
                {warehouseDisplay}
              </div>
            </div>

            {/* Ô 3: Giá trị kiểm kê & Ngày kiểm kê */}
            <div className="erp-summary-box">
              <span className="erp-summary-label">
                {isEn ? "Counted Value" : "Giá trị kiểm kê"} ({stocktakeDate})
              </span>
              <div className="erp-summary-value amount">
                {totalValue.toLocaleString(numLocale)}
              </div>
            </div>
          </div>

          {description && description !== "---" && (
            <div
              style={{
                marginTop: 10,
                paddingTop: 10,
                borderTop: "1px dashed #dce5e6",
                fontSize: 12,
                color: "#475569",
              }}
            >
              <strong style={{ color: "#334155" }}>
                {isEn ? "Description: " : "Diễn giải: "}
              </strong>
              <span>{description}</span>
            </div>
          )}
        </div>
      </div>

      {/* BẢNG CÁC BƯỚC PHÊ DUYỆT RACI DÙNG CHUNG */}
      <WorkflowRaciTable
        dataSource={workflowData}
        loading={loading}
        onRefresh={onRefresh}
        showHint={false}
        emptyText={
          <div style={{ padding: "30px 0", textAlign: "center", color: "#94A3B8" }}>
            <IconGitBranch size={36} strokeWidth={1.4} style={{ opacity: 0.4, marginBottom: 8 }} />
            <div>
              {isEn
                ? "No approval workflow steps found for this stocktake."
                : "Chưa có chu trình duyệt cho biên bản kiểm kê này."}
            </div>
          </div>
        }
      />
    </Drawer>
  );
}
