"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Table,
  Button,
  Space,
  Tooltip,
  Popconfirm,
} from "antd";
import {
  IconScale,
  IconRefresh,
} from "@tabler/icons-react";
import ActionIconButton from "@/components/common/ActionIconButton";
import {
  ContractMaterialItem,
  PriceListItem,
  TreeRowItem,
  UpsertMatequipSubmissionParams,
  parseDateSafe,
} from "../types";
import ContractMaterialEditDrawer from "./ContractMaterialEditDrawer";
import ContractPriceListReconcileModal from "./ContractPriceListReconcileModal";
import PriceListDetailModal from "./PriceListDetailModal";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import { useTranslation } from "@/locales/LanguageContext";

function escapeRegExp(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeTaxRateDecimal(raw: any): number {
  const num = Number(raw) || 0;
  return num > 1 ? num / 100 : num;
}

interface ContractPriceListsSectionProps {
  isPriceListSectionExpanded: boolean;
  setIsPriceListSectionExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  searchAssigned?: string;
  setSearchAssigned?: (val: string) => void;
  filteredAssignedPriceLists?: PriceListItem[];
  availablePriceLists: PriceListItem[];
  loadingAvailable?: boolean;
  effectiveClientId: any;
  effectiveSubconOf: any;
  effectiveContractId?: any;
  contractDescription?: string;
  fetchAvailableQuotations?: (cId?: any, sOf?: any, contractId?: any) => Promise<any>;
  handleReconcileItems: (selectedItems: TreeRowItem[], selectedPriceLists: PriceListItem[]) => Promise<void>;
  handleRemoveSingle?: (item: PriceListItem) => void;
  viewingPriceList: PriceListItem | null;
  setViewingPriceList: (item: PriceListItem | null) => void;
  isEditing?: boolean;
  isTaskAssigned?: boolean;
  materialItems: ContractMaterialItem[];
  loadingMaterials: boolean;
  onDeleteMaterialItem?: (record: ContractMaterialItem) => void;
  onUpdateMaterialItem?: (payload: UpsertMatequipSubmissionParams) => Promise<boolean | void>;
  onRefreshMaterials?: () => void;
}

export default function ContractPriceListsSection({
  isPriceListSectionExpanded,
  setIsPriceListSectionExpanded,
  availablePriceLists,
  effectiveClientId,
  effectiveSubconOf,
  effectiveContractId,
  handleReconcileItems,
  viewingPriceList,
  setViewingPriceList,
  isEditing = false,
  isTaskAssigned = false,
  materialItems = [],
  loadingMaterials = false,
  onDeleteMaterialItem,
  onUpdateMaterialItem,
  onRefreshMaterials,
}: ContractPriceListsSectionProps) {
  const { t, language } = useTranslation();
  const isEn = language === "en";
  const hasContractId = Boolean(effectiveContractId || isEditing);
  // States cho Drawer chỉnh sửa chi tiết vật tư
  const [editingMaterial, setEditingMaterial] = useState<ContractMaterialItem | null>(null);
  const [submittingEdit, setSubmittingEdit] = useState(false);

  // State cho Modal Đối chiếu Bảng giá
  const [isReconcileModalOpen, setIsReconcileModalOpen] = useState(false);
  const [submittingReconcile, setSubmittingReconcile] = useState(false);
  const [expandedRowKeys, setExpandedRowKeys] = useState<React.Key[]>([]);

  // Gom nhóm danh sách vật tư theo Hợp đồng (Tree structure - phong cách Đối chiếu Bảng giá)
  const treeMaterialData = useMemo(() => {
    if (!materialItems || materialItems.length === 0) return [];

    const groupMap = new Map<string, { code: string; items: ContractMaterialItem[] }>();

    materialItems.forEach((it) => {
      const code = String(it.ContractCode || "CONTRACT").trim();
      if (!groupMap.has(code)) {
        groupMap.set(code, { code, items: [] });
      }
      groupMap.get(code)!.items.push(it);
    });

    return Array.from(groupMap.values()).map((group) => {
      const parentKey = `contract_group_${group.code}`;
      const children = group.items.map((it, idx) => ({
        ...it,
        key: it.uniqueKey || `item_${group.code}_${it.SubmissionId || it.LocalId || idx}`,
        isParent: false,
      }));

      const signDate =
        group.items[0]?.FromDate ||
        group.items[0]?.StartDate ||
        group.items[0]?.signDate ||
        group.items[0]?.ItemDate ||
        "";

      return {
        key: parentKey,
        isParent: true,
        ContractCode: group.code,
        signDate,
        children,
      };
    });
  }, [materialItems]);

  // Mặc định mở rộng tất cả các nhóm hợp đồng
  useEffect(() => {
    if (treeMaterialData.length > 0) {
      setExpandedRowKeys(treeMaterialData.map((p) => p.key));
    }
  }, [treeMaterialData]);

  const handleOpenEditDrawer = (record: ContractMaterialItem) => {
    setEditingMaterial(record);
  };

  const handleSaveEditDrawer = async (payload: UpsertMatequipSubmissionParams) => {
    if (!onUpdateMaterialItem) return;
    setSubmittingEdit(true);
    try {
      const ok = await onUpdateMaterialItem(payload);
      if (ok !== false) {
        setEditingMaterial(null);
      }
    } finally {
      setSubmittingEdit(false);
    }
  };

  const handleConfirmReconcile = async (
    selectedItems: TreeRowItem[],
    selectedPriceLists: PriceListItem[]
  ) => {
    setSubmittingReconcile(true);
    try {
      await handleReconcileItems(selectedItems, selectedPriceLists);
      setIsReconcileModalOpen(false);
    } finally {
      setSubmittingReconcile(false);
    }
  };

  const assignedSourceIds = useMemo(
    () => new Set(materialItems.map((m) => m.SourceId).filter(Boolean)),
    [materialItems]
  );

  // Cột cơ sở bảng Section II (Chi tiết vật tư của Hợp đồng theo Cây Hợp đồng)
  const baseMaterialColumns = useMemo(
    () => {
      const cols: any[] = [
        {
          title: t.table.priceList || (isEn ? "Price List" : "Bảng giá"),
          key: "QuotationCode",
          width: 220,
          cannotHide: true,
          render: (_: any, r: any) => {
            if (r.isParent) {
              return (
                <span
                  style={{
                    position: "sticky",
                    left: 38,
                    display: "inline-flex",
                    alignItems: "center",
                  }}
                >
                  <strong
                    style={{
                      color: "#008f89",
                      fontSize: 13,
                      fontFamily: "monospace",
                      letterSpacing: "0.2px",
                      verticalAlign: "middle",
                    }}
                  >
                    {r.ContractCode}
                  </strong>
                </span>
              );
            }
            return (
              <span style={{ color: "#123443", fontSize: 12.5, fontFamily: "monospace" }}>
                {r.QuotationCode || r.PriceListCode || "---"}
              </span>
            );
          },
        },
        {
          title: t.table.itemCode || (isEn ? "Item Code" : "Mã VT"),
          key: "ItemCode",
          width: 130,
          render: (_: any, r: any) => {
            if (r.isParent) return null;
            const sCode = r.SystemCode || r.ItemCode || (r.MaterialId ? String(r.MaterialId) : "");
            return (
              <span
                style={{
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                  color: sCode ? "#1e293b" : "#94A3B8",
                  fontSize: 12.5,
                }}
              >
                {sCode ? sCode.replace(/^\(|\)$/g, "") : "---"}
              </span>
            );
          },
        },
        {
          title: t.table.itemName || (isEn ? "Material Name" : "Tên vật tư"),
          key: "ItemName",
          width: 240,
          render: (_: any, r: any) => {
            if (r.isParent) return null;
            const name = String(r.Description || r.ItemName || (isEn ? "Material" : "Vật tư"));
            const sCode = String(r.SystemCode || r.ItemCode || "")
              .replace(/^\(|\)$/g, "")
              .trim();
            const cleanName = sCode
              ? name.replace(new RegExp(`\\s*\\(${escapeRegExp(sCode)}\\)`, "gi"), "").trim()
              : name.trim();
            return (
              <div style={{ lineHeight: "16px", margin: 0, padding: 0 }}>
                <div style={{ fontWeight: 400, color: "#123443", fontSize: 12.5, wordBreak: "break-word" }}>
                  {cleanName}
                </div>
              </div>
            );
          },
        },
        {
          title: t.table.unit || (isEn ? "Unit" : "ĐVT"),
          dataIndex: "Unit",
          key: "Unit",
          width: 65,
          align: "center" as const,
          render: (val: string, r: any) => (r.isParent ? null : val || (isEn ? "Pcs" : "Cái")),
        },
        {
          title: t.table.qty || (isEn ? "Quantity" : "Số lượng"),
          dataIndex: "Qnty",
          key: "Qnty",
          width: 85,
          align: "right" as const,
          render: (val: number, r: any) =>
            r.isParent ? null : (
              <span style={{ color: "#123443", fontSize: 12.5 }}>
                {Number(val ?? r.Qnty ?? 0).toLocaleString(isEn ? "en-US" : "vi-VN")}
              </span>
            ),
        },
        {
          title: t.table.unitPrice || (isEn ? "Unit Price" : "Đơn giá"),
          dataIndex: "UnitPrice",
          key: "UnitPrice",
          width: 105,
          align: "right" as const,
          render: (val: number, r: any) =>
            r.isParent ? null : (
              <span style={{ color: "#123443", fontSize: 12.5 }}>
                {Number(val ?? r.UnitPrice ?? 0).toLocaleString(isEn ? "en-US" : "vi-VN")}
              </span>
            ),
        },
        {
          title: t.table.amount || (isEn ? "Amount" : "Thành tiền"),
          dataIndex: "Amount",
          key: "Amount",
          width: 115,
          align: "right" as const,
          render: (val: any, r: any) => {
            if (r.isParent) return null;
            const raw = Number(val ?? r.Amount ?? (Number(r.UnitPrice || 0) * Number(r.Qnty || 0)));
            return <span style={{ color: "#123443", fontSize: 12.5 }}>{raw.toLocaleString(isEn ? "en-US" : "vi-VN")}</span>;
          },
        },
        {
          title: t.table.tax || (isEn ? "VAT Rate" : "Thuế VAT"),
          dataIndex: "TaxRate",
          key: "TaxRate",
          width: 65,
          align: "center" as const,
          render: (val: any, r: any) =>
            r.isParent ? null : `${(normalizeTaxRateDecimal(val) * 100).toFixed(0)}%`,
        },
        {
          title: t.table.taxAmount || (isEn ? "VAT Amount" : "Tiền thuế"),
          dataIndex: "TaxAmount",
          key: "TaxAmount",
          width: 95,
          align: "right" as const,
          render: (val: any, r: any) => {
            if (r.isParent) return null;
            const rawAmount = Number(r.Amount ?? (Number(r.UnitPrice || 0) * Number(r.Qnty || 0)));
            const taxRate = normalizeTaxRateDecimal(r.TaxRate);
            const taxVal =
              val !== undefined && val !== null
                ? Number(val)
                : rawAmount * taxRate;
            return (
              <span style={{ color: "#123443", fontSize: 12.5 }}>
                {taxVal.toLocaleString(isEn ? "en-US" : "vi-VN")}
              </span>
            );
          },
        },
        {
          title: t.table.totalVat || (isEn ? "Total Amount" : "Tổng tiền"),
          key: "TotalAmountWithVat",
          width: 125,
          align: "right" as const,
          render: (_: any, r: any) => {
            if (r.isParent) return null;
            const rawAmount = Number(r.Amount ?? (Number(r.UnitPrice || 0) * Number(r.Qnty || 0)));
            const taxRate = normalizeTaxRateDecimal(r.TaxRate);
            const taxVal =
              r.TaxAmount !== undefined && r.TaxAmount !== null
                ? Number(r.TaxAmount)
                : rawAmount * taxRate;
            const totalVat = rawAmount + taxVal;
            return (
              <span style={{ color: "#123443", fontSize: 12.5 }}>
                {totalVat.toLocaleString(isEn ? "en-US" : "vi-VN")}
              </span>
            );
          },
        },
        {
          title: t.table.effectiveDate || (isEn ? "Effective Date" : "Ngày hiệu lực"),
          key: "FromDate",
          width: 105,
          align: "center" as const,
          render: (_: any, r: any) => {
            if (r.isParent) return null;
            const raw = r.FromDate || r.StartDate || r.signDate || r.ItemDate;
            const d = parseDateSafe(raw);
            return (
              <span style={{ color: "#334155", fontSize: 12.5 }}>
                {d ? d.format("DD/MM/YYYY") : "---"}
              </span>
            );
          },
        },
        {
          title: t.table.expiryDate || (isEn ? "Expiry Date" : "Ngày hết hạn"),
          key: "ToDate",
          width: 105,
          align: "center" as const,
          render: (_: any, r: any) => {
            if (r.isParent) return null;
            const raw = r.Enddate || r.EndDate;
            const d = parseDateSafe(raw);
            return (
              <span style={{ color: "#334155", fontSize: 12.5 }}>
                {d ? d.format("DD/MM/YYYY") : "---"}
              </span>
            );
          },
        },
        ...(onDeleteMaterialItem || onUpdateMaterialItem
          ? [
              {
                title: "",
                key: "action",
                width: 80,
                fixed: "right" as const,
                align: "center" as const,
                cannotHide: true,
                render: (_: any, r: any) => {
                  if (r.isParent) return null;
                  return (
                    <Space size={6}>
                      {onUpdateMaterialItem && (
                        <ActionIconButton
                          action={isTaskAssigned ? "view" : "edit"}
                          size="small"
                          tooltip={
                            isTaskAssigned
                              ? isEn
                                ? "View details"
                                : "Xem chi tiết"
                              : t.common.edit || (isEn ? "Edit item details" : "Chỉnh sửa chi tiết")
                          }
                          onClick={() => handleOpenEditDrawer(r)}
                        />
                      )}
                      {onDeleteMaterialItem && !isTaskAssigned && (
                        <Popconfirm
                          title={
                            isEn
                              ? `Delete item "${r.ItemName || r.Description}" from contract?`
                              : `Xóa mặt hàng "${r.ItemName || r.Description}" khỏi hợp đồng?`
                          }
                          onConfirm={() => onDeleteMaterialItem(r)}
                          okText={t.common.delete || (isEn ? "Delete" : "Xóa")}
                          cancelText={t.common.cancel || (isEn ? "Cancel" : "Hủy")}
                          okButtonProps={{ danger: true }}
                        >
                          <ActionIconButton
                            action="delete"
                            size="small"
                            tooltip={t.common.delete || (isEn ? "Delete item" : "Xóa mặt hàng")}
                          />
                        </Popconfirm>
                      )}
                    </Space>
                  );
                },
              },
            ]
          : []),
      ];

      return cols;
    },
    [onDeleteMaterialItem, onUpdateMaterialItem, isTaskAssigned, t, isEn]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns({
    tableKey: "CONTRACT_DETAIL_COL_WIDTHS_v2",
    columns: baseMaterialColumns,
    actionColumnKey: "action",
    defaultScrollX: 1400,
  });

  // Gộp dynamic colSpan cho dòng nhóm cha
  const mergedMaterialColumns = useMemo(() => {
    const totalCols = tableColumns.length;
    return tableColumns.map((col: any, index: number) => ({
      ...col,
      onCell: (r: any) => ({
        colSpan: r.isParent ? (index === 0 ? totalCols : 0) : 1,
      }),
    }));
  }, [tableColumns]);

  return (
    <>
      <style>{`
        .contract-detail-table .ant-table-row-level-0 td {
          background: #eef8f6 !important;
          font-weight: 600 !important;
          padding: 6px 12px !important;
          white-space: nowrap !important;
          vertical-align: middle !important;
        }
        .contract-detail-table .ant-table-row-level-0:hover td {
          background: #e0f2ef !important;
        }
        .contract-detail-table .ant-table-row-indent,
        .contract-detail-table .ant-table-row-expand-icon-spaced {
          display: none !important;
          width: 0 !important;
          min-width: 0 !important;
          max-width: 0 !important;
          margin: 0 !important;
          padding: 0 !important;
        }
        .contract-detail-table .ant-table-row-expand-icon {
          margin-right: 8px !important;
          width: 18px !important;
          height: 18px !important;
          line-height: 16px !important;
        }
      `}</style>

      <div
        style={{
          marginTop: 10,
          border: "1px solid #dce5e6",
          borderRadius: 8,
          background: "#ffffff",
          padding: "10px 12px",
        }}
      >
        {/* TIÊU ĐỀ & NÚT THAO TÁC: [-] II. CHI TIẾT VẬT TƯ | [Làm mới] [Đối chiếu bảng giá] */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: isPriceListSectionExpanded ? 10 : 0,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              cursor: "pointer",
              userSelect: "none",
            }}
            onClick={() => setIsPriceListSectionExpanded((prev) => !prev)}
          >
            <div
              style={{
                width: 20,
                height: 20,
                borderRadius: "50%",
                backgroundColor: "#dce5e6",
                color: "#008f89",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 14,
                fontWeight: 700,
                lineHeight: 1,
              }}
            >
              {isPriceListSectionExpanded ? "−" : "+"}
            </div>
            <span style={{ fontWeight: 700, fontSize: 13, color: "#008f89", textTransform: "uppercase" }}>
              {t.contract.materialDetails}
            </span>
          </div>

          {/* CỤM BUTTON NGANG HÀNG VỚI TIÊU ĐỀ: LÀM MỚI & ĐỐI CHIẾU BẢNG GIÁ */}
          {hasContractId && (
            <Space size={8}>
              <Button
                icon={<IconRefresh size={15} strokeWidth={1.8} style={{ color: "#008f89" }} />}
                onClick={onRefreshMaterials}
                loading={loadingMaterials}
                style={{
                  height: 32,
                  borderRadius: 6,
                  fontSize: 13,
                  fontWeight: 500,
                  color: "#334155",
                  borderColor: "#dce5e6",
                  background: "#FFFFFF",
                }}
              >
                {t.common.refresh}
              </Button>

              {!isTaskAssigned && (
                <Tooltip
                  title={
                    !isEditing
                      ? (isEn ? "Please click 'Save' before reconciling price lists" : "Vui lòng bấm 'Lưu' trước khi đối chiếu bảng giá")
                      : !effectiveClientId || !effectiveSubconOf
                      ? (isEn ? "Please select Client Contract and Vendor" : "Vui lòng chọn HĐ chủ đầu tư và Đối tượng (NCC)")
                      : ""
                  }
                >
                  <span>
                    <Button
                      type="primary"
                      icon={<IconScale size={16} strokeWidth={1.8} />}
                      onClick={() => setIsReconcileModalOpen(true)}
                      disabled={!isEditing || !effectiveClientId || !effectiveSubconOf}
                      style={{
                        ...(isEditing && effectiveClientId && effectiveSubconOf
                          ? {
                              background: "#008f89",
                              borderColor: "#008f89",
                              boxShadow: "0 2px 4px rgba(0, 143, 137, 0.2)",
                            }
                          : {}),
                        height: 32,
                        borderRadius: 6,
                        fontSize: 13,
                        fontWeight: 500,
                      }}
                    >
                      {t.contract.reconcilePriceList}
                    </Button>
                  </span>
                </Tooltip>
              )}
            </Space>
          )}
        </div>

        {/* NỘI DUNG EXPANDED */}
        {isPriceListSectionExpanded && (
          <div>
            {/* BẢNG CHI TIẾT VẬT TƯ CỦA HỢP ĐỒNG (GOM NHÓM THEO HỢP ĐỒNG) */}
            {treeMaterialData.length > 0 ? (
              <Table
                className="contract-detail-table erp-detail-table"
                tableLayout="fixed"
                size="small"
                bordered
                components={{ header: { cell: ResizableTitle } }}
                dataSource={treeMaterialData}
                rowKey="key"
                loading={loadingMaterials}
                pagination={false}
                scroll={{ x: scrollX, y: 380 }}
                columns={mergedMaterialColumns}
                expandable={{
                  indentSize: 0,
                  expandedRowKeys,
                  onExpandedRowsChange: (keys) => setExpandedRowKeys(keys as React.Key[]),
                  expandIconColumnIndex: 0,
                  expandRowByClick: false,
                  expandIcon: ({ expanded, onExpand, record }) => {
                    if (!record.isParent) return null;
                    return (
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => onExpand(record, e)}
                        style={{
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: 18,
                          height: 18,
                          minWidth: 18,
                          borderRadius: 4,
                          backgroundColor: expanded ? "#dce5e6" : "#f7fbfa",
                          border: `1px solid ${expanded ? "#008f89" : "#CBD5E1"}`,
                          color: expanded ? "#008f89" : "#718894",
                          fontSize: 13,
                          fontWeight: 700,
                          lineHeight: 1,
                          marginRight: 8,
                          userSelect: "none",
                          flexShrink: 0,
                          verticalAlign: "middle",
                        }}
                      >
                        {expanded ? "−" : "+"}
                      </span>
                    );
                  },
                }}
                summary={() => {
                  let totalQnty = 0;
                  let totalAmount = 0;
                  let totalTax = 0;
                  let totalVat = 0;

                  materialItems.forEach((r) => {
                    const q = Number(r.Qnty || 0);
                    const p = Number(r.UnitPrice || 0);
                    const amt = Number(r.Amount ?? q * p);
                    const taxRate = normalizeTaxRateDecimal(r.TaxRate);
                    const taxVal =
                      r.TaxAmount !== undefined && r.TaxAmount !== null
                        ? Number(r.TaxAmount)
                        : amt * taxRate;
                    totalQnty += q;
                    totalAmount += amt;
                    totalTax += taxVal;
                    totalVat += amt + taxVal;
                  });

                  const numLocale = isEn ? "en-US" : "vi-VN";
                  const summaryValueKeys = new Set([
                    "Qnty",
                    "Amount",
                    "TaxAmount",
                    "TotalAmountWithVat",
                  ]);
                  const firstSummaryIdx = mergedMaterialColumns.findIndex((col: any) =>
                    summaryValueKeys.has(String(col.key || col.dataIndex || ""))
                  );
                  const leadingSpan = firstSummaryIdx > 0 ? firstSummaryIdx : 1;
                  const remainingCols = mergedMaterialColumns.slice(leadingSpan);

                  return (
                    <Table.Summary fixed>
                      <Table.Summary.Row style={{ background: "#f7fbfa", fontWeight: 700 }}>
                        <Table.Summary.Cell index={0} colSpan={leadingSpan} align="left">
                          <span style={{ color: "#123443", fontWeight: 700, fontSize: 12.5 }}>
                            {isEn ? "Σ Total" : "Σ Tổng cộng"}
                          </span>
                        </Table.Summary.Cell>
                        {remainingCols.map((col: any, idx: number) => {
                          const index = leadingSpan + idx;
                          const key = String(col.key || col.dataIndex || index);
                          const fixedProps = col.fixed ? { fixed: col.fixed } : {};
                          if (key === "Qnty") {
                            return (
                              <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                                <span style={{ color: "#123443", fontWeight: 700, fontSize: 12.5 }}>
                                  {totalQnty.toLocaleString(numLocale)}
                                </span>
                              </Table.Summary.Cell>
                            );
                          }
                          if (key === "Amount") {
                            return (
                              <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                                <span style={{ color: "#123443", fontWeight: 700, fontSize: 12.5 }}>
                                  {totalAmount.toLocaleString(numLocale)}
                                </span>
                              </Table.Summary.Cell>
                            );
                          }
                          if (key === "TaxAmount") {
                            return (
                              <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                                <span style={{ color: "#123443", fontWeight: 700, fontSize: 12.5 }}>
                                  {totalTax.toLocaleString(numLocale)}
                                </span>
                              </Table.Summary.Cell>
                            );
                          }
                          if (key === "TotalAmountWithVat") {
                            return (
                              <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                                <span style={{ color: "#008f89", fontWeight: 700, fontSize: 12.5 }}>
                                  {totalVat.toLocaleString(numLocale)}
                                </span>
                              </Table.Summary.Cell>
                            );
                          }
                          return (
                            <Table.Summary.Cell key={key} index={index} {...fixedProps} />
                          );
                        })}
                      </Table.Summary.Row>
                    </Table.Summary>
                  );
                }}
              />
            ) : (
              <div
                style={{
                  padding: "24px 0",
                  textAlign: "center",
                  color: "#94a3b8",
                  fontSize: 13,
                  background: "#f7fbfa",
                  borderRadius: 6,
                  border: "1px dashed #CBD5E1",
                }}
              >
                {!hasContractId
                  ? (isEn
                      ? 'Please click "Save" above before adding materials and price lists.'
                      : 'Vui lòng bấm "Lưu" ở trên trước khi chọn và đối chiếu chi tiết vật tư.')
                  : (t.contract.emptyMaterialNotice ||
                      (isEn
                        ? 'No material items for this contract yet. Click "Reconcile Price List" above to add materials.'
                        : 'Chưa có chi tiết vật tư nào cho hợp đồng. Bấm "Đối chiếu bảng giá" ở trên để chọn vật tư đưa vào hợp đồng.'))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* MODAL 1: ĐỐI CHIẾU BẢNG GIÁ (TREE TABLE TÁCH RIÊNG) */}
      <ContractPriceListReconcileModal
        open={isReconcileModalOpen}
        onClose={() => setIsReconcileModalOpen(false)}
        effectiveClientId={effectiveClientId}
        effectiveSubconOf={effectiveSubconOf}
        effectiveContractId={effectiveContractId}
        assignedSourceIds={assignedSourceIds}
        availablePriceLists={availablePriceLists}
        onConfirmReconcile={handleConfirmReconcile}
        submitting={submittingReconcile}
      />

      {/* MODAL 2: XEM CHI TIẾT BẢNG GIÁ (TÁCH RIÊNG) */}
      <PriceListDetailModal
        priceList={viewingPriceList}
        onClose={() => setViewingPriceList(null)}
      />

      {/* DRAWER 3: CHỈNH SỬA CHI TIẾT VẬT TƯ (TÁCH RIÊNG) */}
      <ContractMaterialEditDrawer
        open={Boolean(editingMaterial)}
        onClose={() => setEditingMaterial(null)}
        material={editingMaterial}
        onSave={handleSaveEditDrawer}
        onDelete={onDeleteMaterialItem}
        submitting={submittingEdit}
        isTaskAssigned={isTaskAssigned}
      />
    </>
  );
}
