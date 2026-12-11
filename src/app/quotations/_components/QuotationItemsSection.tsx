"use client";

import { useMemo } from "react";
import {
  Button,
  Table,
  Popconfirm,
  Space,
  Typography,
  Empty,
} from "antd";
import {
  IconPlus,
  IconFileSpreadsheet,
  IconRefresh,
} from "@tabler/icons-react";
import ActionIconButton from "@/components/common/ActionIconButton";
import { parseDateSafe } from "./types";
import { SubmissionItem } from "@/types";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import { useTranslation } from "@/locales/LanguageContext";
import ErpDetailCard from "@/components/common/ErpDetailCard";

const { Text } = Typography;

function ExcelIcon() {
  return <IconFileSpreadsheet size={16} strokeWidth={1.8} style={{ color: "#16A34A" }} />;
}

function escapeRegExp(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeTaxRateDecimal(raw: any): number {
  const num = Number(raw) || 0;
  return num > 1 ? num / 100 : num;
}

interface QuotationItemsSectionProps {
  isEditing: boolean;
  isReadOnly: boolean;
  editingContract: any | null;
  submissions?: SubmissionItem[];
  loadingSubmissions?: boolean;
  onOpenAddItem?: () => void;
  onOpenEditItem?: (record: any) => void;
  onDeleteSubmission?: (submissionId: any) => void;
  onRefreshSubmissions?: () => void;
  onOpenImportExcel?: () => void;
}

export default function QuotationItemsSection({
  isEditing,
  isReadOnly,
  editingContract,
  submissions = [],
  loadingSubmissions = false,
  onOpenAddItem,
  onOpenEditItem,
  onDeleteSubmission,
  onRefreshSubmissions,
  onOpenImportExcel,
}: QuotationItemsSectionProps) {
  const { t, language } = useTranslation();
  const isEn = language === "en";
  const numLocale = isEn ? "en-US" : "vi-VN";

  const initialSubmissionColumns = useMemo(
    () => [
      {
        title: t.table.stt,
        key: "stt",
        width: 42,
        align: "center" as const,
        render: (_: any, __: any, idx: number) => (
          <span style={{ color: "#718894", fontSize: 12 }}>{idx + 1}</span>
        ),
      },
      {
        title: t.table.itemCode,
        dataIndex: "ItemCode",
        key: "ItemCode",
        width: 130,
        render: (_: any, r: any) => {
          const sCode =
            r.SystemCode || r.ItemCode || (r.MaterialId ? String(r.MaterialId) : "");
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
        title: t.table.itemName,
        dataIndex: "Description",
        key: "Description",
        width: 240,
        render: (val: string, r: any) => {
          const desc = String(val || r.Description || r.ItemName || "");
          const sCode = String(r.SystemCode || r.ItemCode || "")
            .replace(/^\(|\)$/g, "")
            .trim();
          const cleanDesc = sCode
            ? desc.replace(new RegExp(`\\s*\\(${escapeRegExp(sCode)}\\)`, "gi"), "").trim()
            : desc.trim();
          return (
            <div
              style={{
                color: "#123443",
                fontSize: 12.5,
                wordBreak: "break-word",
              }}
            >
              {cleanDesc || (isEn ? "Quotation Item" : "Vật tư trong bảng giá")}
            </div>
          );
        },
      },
      {
        title: t.table.unit,
        dataIndex: "Unit",
        key: "Unit",
        width: 60,
        align: "center" as const,
        render: (val: string) => (
          <span style={{ color: "#123443", fontSize: 12.5 }}>{val || "---"}</span>
        ),
      },
      {
        title: t.table.qty,
        dataIndex: "Qnty",
        key: "Qnty",
        align: "right" as const,
        width: 80,
        render: (val: number) => (
          <span style={{ color: "#123443", fontSize: 12.5 }}>
            {Number(val || 0).toLocaleString(numLocale)}
          </span>
        ),
      },
      {
        title: t.table.unitPrice,
        dataIndex: "UnitPrice",
        key: "UnitPrice",
        align: "right" as const,
        width: 105,
        render: (val: number) => (
          <span style={{ color: "#123443", fontSize: 12.5 }}>
            {Number(val || 0).toLocaleString(numLocale)}
          </span>
        ),
      },
      {
        title: t.table.amount,
        dataIndex: "Amount",
        key: "Amount",
        align: "right" as const,
        width: 115,
        render: (val: number, r: any) => {
          const rawAmount = Number(
            val ?? Number(r.UnitPrice || 0) * Number(r.Qnty || 0)
          );
          return (
            <span style={{ color: "#123443", fontSize: 12.5 }}>
              {rawAmount.toLocaleString(numLocale)}
            </span>
          );
        },
      },
      {
        title: t.table.tax,
        dataIndex: "TaxRate",
        key: "TaxRate",
        width: 65,
        align: "center" as const,
        render: (val: number) => {
          const rateDecimal = normalizeTaxRateDecimal(val);
          return (
            <span style={{ color: "#475569", fontSize: 12.5 }}>
              {`${(rateDecimal * 100).toFixed(0)}%`}
            </span>
          );
        },
      },
      {
        title: t.table.taxAmount,
        dataIndex: "TaxAmount",
        key: "TaxAmount",
        align: "right" as const,
        width: 95,
        render: (val: any, r: any) => {
          const rawAmount = Number(
            r.Amount ?? Number(r.UnitPrice || 0) * Number(r.Qnty || 0)
          );
          const taxVal =
            val !== undefined && val !== null && val !== ""
              ? Number(val)
              : rawAmount * normalizeTaxRateDecimal(r.TaxRate);
          return (
            <span style={{ color: "#123443", fontSize: 12.5 }}>
              {taxVal.toLocaleString(numLocale)}
            </span>
          );
        },
      },
      {
        title: t.table.totalVat,
        key: "TotalAmountWithVat",
        align: "right" as const,
        width: 120,
        render: (_: any, r: any) => {
          const rawAmount = Number(
            r.Amount ?? Number(r.UnitPrice || 0) * Number(r.Qnty || 0)
          );
          const taxVal =
            r.TaxAmount !== undefined && r.TaxAmount !== null && r.TaxAmount !== ""
              ? Number(r.TaxAmount)
              : rawAmount * normalizeTaxRateDecimal(r.TaxRate);
          const totalVat = rawAmount + taxVal;
          return (
            <span style={{ color: "#123443", fontSize: 12.5 }}>
              {totalVat.toLocaleString(numLocale)}
            </span>
          );
        },
      },
      {
        title: t.table.effectiveDate,
        key: "FromDate",
        align: "center" as const,
        width: 95,
        render: (_: any, r: any) => {
          const raw =
            r.FromDate ||
            r.StartDate ||
            r.EffectiveDate ||
            r.ItemDate ||
            editingContract?.StartDate ||
            editingContract?.FromDate;
          const d = parseDateSafe(raw);
          return (
            <span style={{ color: "#334155", fontSize: 12 }}>
              {d ? d.format("DD/MM/YYYY") : "---"}
            </span>
          );
        },
      },
      {
        title: t.table.expiryDate,
        key: "ToDate",
        align: "center" as const,
        width: 105,
        render: (_: any, r: any) => {
          const raw =
            r.Enddate || r.EndDate || r.ToDate || r.ExpiredDate || r.ExpireDate;
          const d = parseDateSafe(raw);
          return (
            <span style={{ color: "#334155", fontSize: 12 }}>
              {d ? d.format("DD/MM/YYYY") : "---"}
            </span>
          );
        },
      },
      {
        title: isEn ? "Remarks" : "Ghi chú",
        dataIndex: "Remarks",
        key: "Remarks",
        width: 180,
        align: "left" as const,
        ellipsis: true,
        render: (val: string, r: any) => {
          const remarks = String(val || r.Remarks || r.remarks || "").trim();
          return (
            <span
              title={remarks}
              style={{ color: remarks ? "#123443" : "#94A3B8", fontSize: 12.5 }}
            >
              {remarks || "---"}
            </span>
          );
        },
      },
      {
        title: "",
        key: "action",
        width: 80,
        align: "center" as const,
        fixed: "right" as const,
        cannotHide: true,
        render: (_: any, record: any) => {
          const rawEditable = record.EditAble ?? record.Editable;
          const isItemReadOnly =
            isReadOnly || rawEditable === 1 || rawEditable === "1";

          if (isItemReadOnly) {
            return (
              <ActionIconButton
                action="view"
                size="small"
                onClick={() => onOpenEditItem && onOpenEditItem(record)}
              />
            );
          }

          return (
            <Space size={6} wrap={false}>
              <ActionIconButton
                action="edit"
                size="small"
                onClick={() => onOpenEditItem && onOpenEditItem(record)}
              />
              <Popconfirm
                title={t.quotation.deleteItemConfirm}
                onConfirm={() =>
                  onDeleteSubmission &&
                  onDeleteSubmission(record.SubmissionId || record.LocalId)
                }
                okText={t.common.delete}
                cancelText={t.common.cancel}
                okButtonProps={{ danger: true }}
              >
                <ActionIconButton
                  action="delete"
                  size="small"
                />
              </Popconfirm>
            </Space>
          );
        },
      },
    ],
    [onOpenEditItem, onDeleteSubmission, isReadOnly, editingContract, t, isEn, numLocale]
  );

  const { tableColumns, scrollX: detailScrollX } = usePersistedTableColumns({
    tableKey: "QUOTATION_ITEM_COL_WIDTHS_v3",
    columns: initialSubmissionColumns as any,
    actionColumnKey: "action",
    defaultScrollX: 1200,
  });

  if (!isEditing) {
    return (
      <div
        style={{
          marginTop: 20,
          padding: "24px 16px",
          textAlign: "center",
          background: "#fafafa",
          borderRadius: 6,
          border: "1px dashed #dce5e6",
          color: "#8c8c8c",
          fontSize: 13,
        }}
      >
        {t.quotation.notCreatedYet}
      </div>
    );
  }

  return (
    <ErpDetailCard
      title={t.section.materialInfo}
      actions={
        <Space size={8}>
          {onRefreshSubmissions && (
            <Button
              icon={<IconRefresh size={15} strokeWidth={1.8} style={{ color: "#008f89" }} />}
              onClick={onRefreshSubmissions}
              loading={loadingSubmissions}
              style={{
                borderColor: "#dce5e6",
                background: "#FFFFFF",
                color: "#334155",
                fontSize: 13,
                fontWeight: 500,
                height: 32,
                borderRadius: 6,
              }}
            >
              {t.common.refresh}
            </Button>
          )}
          {!isReadOnly && onOpenImportExcel && (
            <Button
              icon={<ExcelIcon />}
              onClick={onOpenImportExcel}
              style={{
                borderColor: "#dce5e6",
                background: "#FFFFFF",
                color: "#334155",
                fontSize: 13,
                fontWeight: 500,
                height: 32,
                borderRadius: 6,
              }}
            >
              {t.common.importExcel}
            </Button>
          )}
          {!isReadOnly && onOpenAddItem && (
            <Button
              icon={<IconPlus size={16} strokeWidth={2} style={{ color: "#008f89" }} />}
              style={{
                borderColor: "#dce5e6",
                background: "#FFFFFF",
                color: "#334155",
                fontSize: 13,
                fontWeight: 500,
                height: 32,
                borderRadius: 6,
              }}
              onClick={onOpenAddItem}
            >
              {t.quotation.addMaterial}
            </Button>
          )}
        </Space>
      }
    >
      {submissions.length === 0 && !loadingSubmissions ? (
        <div style={{ padding: "28px 16px", textAlign: "center" }}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <span style={{ color: "#718894", fontSize: 13 }}>
                {isEn
                  ? "No items in this price list yet."
                  : "Chưa có vật tư nào trong bảng giá này."}
              </span>
            }
          />
        </div>
      ) : (
        <Table
          className="erp-detail-table"
          tableLayout="fixed"
          components={{
            header: {
              cell: ResizableTitle,
            },
          }}
          dataSource={submissions}
          columns={tableColumns as any}
          rowKey={(r) =>
            r.id ?? r.SubmissionId ?? r.LocalId ?? r.MaterialId ?? r.ItemId ?? JSON.stringify(r)
          }
          loading={loadingSubmissions}
          pagination={false}
          size="small"
          bordered
          scroll={{ x: detailScrollX, y: 450 }}
          summary={(pageData) => {
            if (!pageData || pageData.length === 0) return null;

            let totalQnty = 0;
            let totalAmount = 0;
            let totalTax = 0;

            pageData.forEach((item) => {
              totalQnty += Number(item.Qnty || 0);
              const raw = Number(
                item.Amount ?? Number(item.UnitPrice || 0) * Number(item.Qnty || 0)
              );
              const tax =
                item.TaxAmount !== undefined &&
                item.TaxAmount !== null &&
                item.TaxAmount !== ""
                  ? Number(item.TaxAmount)
                  : raw * normalizeTaxRateDecimal(item.TaxRate);
              totalAmount += raw;
              totalTax += tax;
            });

            const grandTotal = totalAmount + totalTax;

            const summaryValueKeys = new Set([
              "Qnty",
              "Amount",
              "TaxAmount",
              "TotalAmountWithVat",
            ]);
            const firstSummaryIdx = tableColumns.findIndex((col: any) =>
              summaryValueKeys.has(String(col.key ?? col.dataIndex ?? ""))
            );
            const leadingSpan = firstSummaryIdx > 0 ? firstSummaryIdx : 1;
            const remainingCols = tableColumns.slice(leadingSpan);

            return (
              <Table.Summary fixed>
                <Table.Summary.Row style={{ background: "#f7fbfa", fontWeight: 700 }}>
                  <Table.Summary.Cell index={0} colSpan={leadingSpan} align="left">
                    <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                      {isEn ? "Σ Total" : "Σ Tổng cộng"}
                    </Text>
                  </Table.Summary.Cell>

                  {remainingCols.map((col: any, idx: number) => {
                    const index = leadingSpan + idx;
                    const key = String(col.key ?? col.dataIndex ?? index);
                    const fixedProps = col.fixed ? { fixed: col.fixed } : {};

                    if (key === "Qnty") {
                      return (
                        <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                          <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                            {totalQnty.toLocaleString(numLocale)}
                          </Text>
                        </Table.Summary.Cell>
                      );
                    }
                    if (key === "Amount") {
                      return (
                        <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                          <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                            {totalAmount.toLocaleString(numLocale)}
                          </Text>
                        </Table.Summary.Cell>
                      );
                    }
                    if (key === "TaxAmount") {
                      return (
                        <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                          <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                            {totalTax.toLocaleString(numLocale)}
                          </Text>
                        </Table.Summary.Cell>
                      );
                    }
                    if (key === "TotalAmountWithVat") {
                      return (
                        <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                          <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                            {grandTotal.toLocaleString(numLocale)}
                          </Text>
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
      )}
    </ErpDetailCard>
  );
}
