"use client";

import React from "react";
import { Drawer } from "antd";
import { IconGitBranch } from "@tabler/icons-react";
import { useTranslation } from "@/locales/LanguageContext";
import WorkflowRaciTable from "@/components/common/WorkflowRaciTable";
import ApprovalBadge from "@/components/common/ApprovalBadge";
import type { ContractCostItem } from "./ContractCostFormModal";

export interface CostWorkflowMeta {
  SubmissionId?: number | string;
  SubmissionName?: string;
  Unit?: string;
  OverallApprovalStatus?: string;
}

interface ContractCostWorkflowDrawerProps {
  open: boolean;
  onClose: () => void;
  item: ContractCostItem | null;
  meta: CostWorkflowMeta | null;
  workflowData: any[];
  loading: boolean;
  onRefresh: () => void;
}

export default function ContractCostWorkflowDrawer({
  open,
  onClose,
  item,
  meta,
  workflowData,
  loading,
  onRefresh,
}: ContractCostWorkflowDrawerProps) {
  const { language } = useTranslation();
  const isEn = language === "en";

  const submissionId = meta?.SubmissionId ?? item?.submissionId ?? item?.deductionId ?? "---";
  const unitDisplay = meta?.Unit || item?.unit || "---";
  const descriptionDisplay = item?.description || meta?.SubmissionName || "---";
  const overallStatus = meta?.OverallApprovalStatus || item?.statusName || "";
  const amountVal = Number(workflowData?.[0]?.Amount ?? item?.amount ?? 0);
  const qtyVal = Number(workflowData?.[0]?.Qnty ?? item?.qty ?? 0);
  const unitPriceVal = Number(workflowData?.[0]?.UnitPrice ?? item?.unitPrice ?? 0);

  return (
    <Drawer
      zIndex={1100}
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
              {isEn ? "Cost Approval Workflow" : "Quy trình phê duyệt Chi phí"}
            </div>
            <div style={{ fontSize: 12, color: "#718894", marginTop: 2 }}>
              Submission <strong>#{submissionId}</strong>
              {item?.workTypeName ? ` · ${item.workTypeName}` : ""}
            </div>
          </div>
        </div>
      }
      placement="right"
      width="54vw"
      open={open}
      onClose={onClose}
      styles={{
        body: { padding: "20px 24px", background: "#fbfcfc" },
      }}
    >
      {/* THÔNG TIN KHOẢN CHI PHÍ */}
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
          {isEn ? "COST ADJUSTMENT SUMMARY" : "THÔNG TIN KHOẢN CHI PHÍ"}
        </div>

        <div className="erp-summary-card">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 12,
            }}
          >
            {/* Ô 1: OrgCode */}
            <div className="erp-summary-box">
              <span className="erp-summary-label">OrgCode</span>
              <div className="erp-summary-value mono">{item?.orgCode || "---"}</div>
            </div>

            {/* Ô 2: OrgName */}
            <div className="erp-summary-box">
              <span className="erp-summary-label">OrgName</span>
              <div className="erp-summary-value" title={item?.orgName}>
                {item?.orgName || "---"}
              </div>
            </div>

            {/* Ô 3: Trạng thái tổng thể */}
            <div className="erp-summary-box">
              <span className="erp-summary-label">
                {isEn ? "Overall Status" : "Trạng thái chung"}
              </span>
              <div style={{ marginTop: 2 }}>
                <ApprovalBadge
                  val={overallStatus || item?.statusCode}
                  customLabel={overallStatus || undefined}
                />
              </div>
            </div>

            {/* Ô 4: Khối lượng & ĐVT */}
            <div className="erp-summary-box">
              <span className="erp-summary-label">
                {isEn ? "Quantity / Unit" : "Khối lượng / ĐVT"}
              </span>
              <div className="erp-summary-value">
                {qtyVal.toLocaleString("vi-VN")} ({unitDisplay})
              </div>
            </div>

            {/* Ô 5: Đơn giá */}
            <div className="erp-summary-box">
              <span className="erp-summary-label">
                {isEn ? "Unit Price" : "Đơn giá"}
              </span>
              <div className="erp-summary-value">{unitPriceVal.toLocaleString("vi-VN")}</div>
            </div>

            {/* Ô 6: Thành tiền */}
            <div className="erp-summary-box">
              <span className="erp-summary-label">
                {isEn ? "Amount" : "Thành tiền"}
              </span>
              <div className="erp-summary-value amount">{amountVal.toLocaleString("vi-VN")}</div>
            </div>
          </div>

          {descriptionDisplay && descriptionDisplay !== "---" && (
            <div
              style={{
                marginTop: 10,
                paddingTop: 10,
                borderTop: "1px dashed #dce5e6",
                fontSize: 12.5,
                color: "#475569",
              }}
            >
              <strong style={{ color: "#334155" }}>
                {isEn ? "Description: " : "Mô tả: "}
              </strong>
              <span>{descriptionDisplay}</span>
            </div>
          )}
        </div>
      </div>

      {/* BẢNG QUY TRÌNH DUYỆT RACI (CHỈ XEM) */}
      <WorkflowRaciTable
        dataSource={workflowData}
        loading={loading}
        onRefresh={onRefresh}
        showHint={false}
      />
    </Drawer>
  );
}
