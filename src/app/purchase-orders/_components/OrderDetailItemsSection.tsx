"use client";

import React, { useCallback, useMemo } from "react";
import {
  Button,
  Progress,
  Table,
  Tooltip,
  Popconfirm,
  Space,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  IconScale,
  IconRefresh,
  IconListDetails,
} from "@tabler/icons-react";
import ActionIconButton from "@/components/common/ActionIconButton";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import { renderApprovalBadge } from "@/components/common/ApprovalBadge";
import { useTranslation } from "@/locales/LanguageContext";
import ErpDetailCard from "@/components/common/ErpDetailCard";

const { Text } = Typography;

function normalizeTaxRateDecimal(raw: any): number {
  const num = raw !== undefined && raw !== null && raw !== "" ? Number(raw) : 0.08;
  return num > 1 ? num / 100 : num;
}

interface OrderDetailItemsSectionProps {
  hasOrderHeader: boolean;
  items?: any[];
  setItems?: React.Dispatch<React.SetStateAction<any[]>>;
  loadingItems?: boolean;
  onDeleteItem?: (record: any) => void | Promise<void>;
  onEditItem?: (record: any) => void;
  onOpenPriceCompare?: () => void;
  onFetchWorkflow?: (submissionId: any, item?: any) => void;
  onRefreshItems?: () => void;
  onOpenTrackingDetail?: (itemCode?: string, detailType?: "ALL" | "RECEIPT" | "CANCEL") => void;
  isOrderApproved?: boolean;
  isStatusZero?: boolean;
}

const extractOrgInfo = (val: any, record: any) => {
  const raw = String(
    val || record?.Orgcode || record?.OrgCode || record?.WBS || record?.Wbs || ""
  ).trim();
  let orgName = String(record?.OrgName || record?.Orgname || record?.BudgetDescription || "").trim();
  let orgCode = "";

  if (raw.includes(" - ")) {
    const parts = raw.split(" - ");
    orgCode = parts[0].trim();
    if (!orgName) {
      orgName = parts.slice(1).join(" - ").trim();
    }
  } else {
    const matchParen = raw.match(/\(([^)]+)\)/);
    if (matchParen) {
      orgCode = matchParen[1].trim();
      if (!orgName) {
        orgName = raw.replace(/\([^)]+\)/, "").trim();
      }
    } else {
      orgCode = raw;
    }
  }

  if (orgName) {
    const matchParen = orgName.match(/\(([^)]+)\)/);
    if (matchParen) {
      if (!orgCode || orgCode === orgName) {
        orgCode = matchParen[1].trim();
      }
      orgName = orgName.replace(/\([^)]+\)/, "").trim();
    }
  }

  orgCode = orgCode.replace(/^\(|\)$/g, "").trim();
  orgName = orgName.replace(/^\(|\)$/g, "").trim();

  return { orgCode, orgName };
};

export default function OrderDetailItemsSection({
  hasOrderHeader,
  items = [],
  setItems,
  loadingItems,
  onDeleteItem,
  onEditItem,
  onOpenPriceCompare,
  onFetchWorkflow,
  onRefreshItems,
  onOpenTrackingDetail,
  isOrderApproved = false,
  isStatusZero = true,
}: OrderDetailItemsSectionProps) {
  const { t, language } = useTranslation();
  const isEn = language === "en";
  const numLocale = isEn ? "en-US" : "vi-VN";

  const handleDeleteItemRow = useCallback(
    async (record: any) => {
      if (onDeleteItem) {
        await onDeleteItem(record);
      } else {
        const targetId = record.id || record.SubmissionId || record.LocalId;
        setItems?.((prev) =>
          prev.filter((it) => (it.id || it.SubmissionId || it.LocalId) !== targetId)
        );
      }
    },
    [onDeleteItem, setItems]
  );

  const totalQty = useMemo(() => {
    return items.reduce((acc, it) => acc + (Number(it.Qnty ?? 0) || 0), 0);
  }, [items]);

  const totalReceivedQty = useMemo(() => {
    return items.reduce(
      (acc, it) => acc + (Number(it.Received_Qnty ?? it.ReceivedQnty ?? it.Total_Received_Qnty ?? 0) || 0),
      0
    );
  }, [items]);

  const totalCancelledQty = useMemo(() => {
    return items.reduce(
      (acc, it) => acc + (Number(it.Cancelled_Qnty ?? it.CancelledQnty ?? 0) || 0),
      0
    );
  }, [items]);

  const totalRemainingQty = useMemo(() => {
    return items.reduce((acc, it) => {
      const q = Number(it.Qnty ?? 0) || 0;
      const rec = Number(it.Received_Qnty ?? it.ReceivedQnty ?? it.Total_Received_Qnty ?? 0) || 0;
      const can = Number(it.Cancelled_Qnty ?? it.CancelledQnty ?? 0) || 0;
      const rem =
        it.Remaining_Qnty !== undefined && it.Remaining_Qnty !== null && it.Remaining_Qnty !== ""
          ? Number(it.Remaining_Qnty)
          : Math.max(0, q - rec - can);
      return acc + (isNaN(rem) ? 0 : rem);
    }, 0);
  }, [items]);

  const totalAmount = useMemo(() => {
    return items.reduce((acc, it) => {
      const q = Number(it.Qnty ?? 0);
      const p = Number(it.UnitPrice ?? 0);
      return (
        acc +
        (it.TotalPrice !== undefined
          ? Number(it.TotalPrice)
          : it.Amount !== undefined
          ? Number(it.Amount)
          : q * p)
      );
    }, 0);
  }, [items]);

  const totalTax = useMemo(() => {
    return items.reduce((acc, it) => {
      const q = Number(it.Qnty ?? 0);
      const p = Number(it.UnitPrice ?? 0);
      const raw =
        it.TotalPrice !== undefined
          ? Number(it.TotalPrice)
          : it.Amount !== undefined
          ? Number(it.Amount)
          : q * p;
      const rate = normalizeTaxRateDecimal(it.TaxRate);
      const tax =
        it.TaxAmount !== undefined && it.TaxAmount !== null && it.TaxAmount !== ""
          ? Number(it.TaxAmount)
          : raw * rate;
      return acc + tax;
    }, 0);
  }, [items]);

  const baseItemColumns: ColumnsType<any> = useMemo(
    () => [
      {
        title: t.table.stt,
        key: "stt",
        width: 50,
        align: "center",
        render: (_, __, idx) => (
          <span style={{ fontWeight: 500, color: "#718894", fontSize: 13 }}>{idx + 1}</span>
        ),
      },
      {
        title: t.table.orgCode || "OrgCode",
        dataIndex: "OrgCode",
        key: "OrgCode",
        width: 100,
        render: (val: any, record: any) => {
          const { orgCode } = extractOrgInfo(val, record);
          return (
            <span
              style={{
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                color: orgCode ? "#1e293b" : "#94A3B8",
                fontSize: 12.5,
              }}
            >
              {orgCode || "---"}
            </span>
          );
        },
      },
      {
        title: t.table.orgName || "OrgName",
        dataIndex: "OrgName",
        key: "OrgName",
        width: 150,
        render: (val: any, record: any) => {
          const { orgName } = extractOrgInfo(val, record);
          return (
            <div
              style={{
                color: orgName ? "#123443" : "#94A3B8",
                fontSize: 12.5,
                wordBreak: "break-word",
              }}
            >
              {orgName || "---"}
            </div>
          );
        },
      },
      {
        title: t.table.itemCode,
        dataIndex: "ItemCode",
        key: "ItemCode",
        width: 130,
        render: (_: any, record: any) => {
          const sCode = record.ItemCode || record.SystemCode || "";
          const name = record.Description || record.ItemName || "";
          const matchParen = name.match(/\(([^)]+)\)/);
          const extractedCode = sCode || (matchParen ? matchParen[1] : "");
          return (
            <span
              style={{
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                color: extractedCode ? "#1e293b" : "#94A3B8",
                fontSize: 12.5,
              }}
            >
              {extractedCode || "---"}
            </span>
          );
        },
      },
      {
        title: t.table.itemName,
        dataIndex: "Description",
        key: "Description",
        width: 240,
        render: (_, record) => {
          const name = record.Description || record.ItemName || "";
          const matchParen = name.match(/\(([^)]+)\)/);
          let mainTitle = name;
          let subTitle = record.Remarks || record.Spec || "";
          if (matchParen) {
            mainTitle = name.replace(/\([^)]+\)/, "").trim();
          }
          return (
            <div>
              <div style={{ color: "#123443", fontSize: 12.5, wordBreak: "break-word" }}>
                {mainTitle || "---"}
              </div>
              {subTitle && (
                <div style={{ fontSize: 11, color: "#718894", marginTop: 2, wordBreak: "break-word" }}>
                  {subTitle}
                </div>
              )}
            </div>
          );
        },
      },
      {
        title: t.table.unit,
        dataIndex: "Unit",
        key: "Unit",
        width: 70,
        align: "center",
        render: (val, record) => (
          <span style={{ color: "#123443", fontSize: 13 }}>
            {val || record.Unit || "---"}
          </span>
        ),
      },
      {
        title: t.table.qty,
        dataIndex: "Qnty",
        key: "Qnty",
        width: 95,
        align: "right",
        render: (val) => (
          <span style={{ color: "#123443", fontSize: 13 }}>
            {Number(val || 0).toLocaleString("vi-VN")}
          </span>
        ),
      },
      {
        title: t.table.unitPrice,
        dataIndex: "UnitPrice",
        key: "UnitPrice",
        width: 110,
        align: "right",
        render: (val) => (
          <span style={{ color: "#123443", fontSize: 13 }}>
            {Number(val || 0).toLocaleString("vi-VN")}
          </span>
        ),
      },
      {
        title: t.table.amount,
        dataIndex: "TotalPrice",
        key: "TotalPrice",
        width: 130,
        align: "right",
        render: (val, r) => {
          const total =
            val !== undefined
              ? val
              : r.TotalPrice !== undefined
              ? r.TotalPrice
              : Number(r.Qnty || 0) * Number(r.UnitPrice || 0);
          return (
            <span style={{ color: "#123443", fontSize: 12.5 }}>
              {Number(total || 0).toLocaleString(numLocale)}
            </span>
          );
        },
      },
      {
        title: t.table.vat,
        dataIndex: "TaxAmount",
        key: "TaxAmount",
        width: 70,
        align: "center",
        render: (_, r) => {
          const taxRate = normalizeTaxRateDecimal(r.TaxRate);
          const ratePercent = `${Math.round(taxRate * 100)}%`;
          return (
            <span style={{ color: "#475569", fontSize: 12.5 }}>
              {ratePercent}
            </span>
          );
        },
      },
      {
        title: t.table.totalVat,
        key: "TotalAmountWithVat",
        width: 140,
        align: "right",
        render: (_, r) => {
          const rawAmount = Number(
            r.TotalPrice ?? r.Amount ?? Number(r.UnitPrice || 0) * Number(r.Qnty || 0)
          );
          const taxRate = normalizeTaxRateDecimal(r.TaxRate);
          const taxVal =
            r.TaxAmount !== undefined && r.TaxAmount !== null && r.TaxAmount !== ""
              ? Number(r.TaxAmount)
              : rawAmount * taxRate;
          const totalWithVat = rawAmount + taxVal;
          return (
            <span style={{ color: "#123443", fontSize: 12.5 }}>
              {totalWithVat.toLocaleString(numLocale)}
            </span>
          );
        },
      },
      {
        title: t.table.status,
        dataIndex: "StatusCode",
        key: "StatusCode",
        width: 120,
        align: "left",
        render: (val, record) => {
          const subId = record.SubmissionId || record.LocalId;
          return (
            <Tooltip
              title={
                subId
                  ? `${t.purchaseOrder.workflowTooltip} (#${subId})`
                  : t.purchaseOrder.noWorkflow
              }
            >
              <span
                onClick={() => {
                  if (subId && onFetchWorkflow) {
                    onFetchWorkflow(subId, record);
                  }
                }}
                style={{
                  cursor: subId ? "pointer" : "default",
                  display: "inline-block",
                }}
              >
                {renderApprovalBadge(val, record, language)}
              </span>
            </Tooltip>
          );
        },
      },
      ...(isOrderApproved
        ? [
            {
              title: isEn ? "Received Qty" : "SL đã nhập kho",
              dataIndex: "Received_Qnty",
              key: "Received_Qnty",
              width: 115,
              align: "right" as const,
              render: (val: any, record: any) => {
                const v = Number(val ?? record?.ReceivedQnty ?? record?.Total_Received_Qnty ?? 0);
                const itemCode = record?.ItemCode || record?.SystemCode || "";
                const clickable = Boolean(onOpenTrackingDetail && v > 0 && itemCode);
                return (
                  <span
                    onClick={clickable ? () => onOpenTrackingDetail?.(itemCode, "RECEIPT") : undefined}
                    title={clickable ? (isEn ? "View goods receipt details" : "Xem chi tiết phiếu nhập kho") : undefined}
                    style={{
                      color: v > 0 ? "#008f89" : "#64748b",
                      fontWeight: v > 0 ? 500 : 400,
                      fontSize: 12.5,
                      cursor: clickable ? "pointer" : "default",
                      textDecoration: clickable ? "underline" : "none",
                      textUnderlineOffset: 2,
                    }}
                  >
                    {v.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                  </span>
                );
              },
            },
            {
              title: isEn ? "Cancelled Qty" : "SL đã hủy",
              dataIndex: "Cancelled_Qnty",
              key: "Cancelled_Qnty",
              width: 95,
              align: "right" as const,
              render: (val: any, record: any) => {
                const v = Number(val ?? record?.CancelledQnty ?? 0);
                const itemCode = record?.ItemCode || record?.SystemCode || "";
                const clickable = Boolean(onOpenTrackingDetail && v > 0 && itemCode);
                return (
                  <span
                    onClick={clickable ? () => onOpenTrackingDetail?.(itemCode, "CANCEL") : undefined}
                    title={clickable ? (isEn ? "View cancellation history" : "Xem lịch sử hủy đơn hàng") : undefined}
                    style={{
                      color: v > 0 ? "#dc2626" : "#64748b",
                      fontWeight: v > 0 ? 500 : 400,
                      fontSize: 12.5,
                      cursor: clickable ? "pointer" : "default",
                      textDecoration: clickable ? "underline" : "none",
                      textUnderlineOffset: 2,
                    }}
                  >
                    {v.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                  </span>
                );
              },
            },
            {
              title: isEn ? "Remaining Qty" : "SL còn lại",
              dataIndex: "Remaining_Qnty",
              key: "Remaining_Qnty",
              width: 105,
              align: "right" as const,
              render: (val: any, record: any) => {
                const q = Number(record?.Qnty ?? 0);
                const rec = Number(record?.Received_Qnty ?? record?.ReceivedQnty ?? record?.Total_Received_Qnty ?? 0);
                const can = Number(record?.Cancelled_Qnty ?? record?.CancelledQnty ?? 0);
                const v =
                  val !== undefined && val !== null && val !== ""
                    ? Number(val)
                    : Math.max(0, q - rec - can);
                return (
                  <span
                    style={{
                      color: v > 0 ? "#2563eb" : "#64748b",
                      fontWeight: v > 0 ? 500 : 400,
                      fontSize: 12.5,
                    }}
                  >
                    {v.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                  </span>
                );
              },
            },
            {
              title: isEn ? "Progress" : "Tiến độ",
              dataIndex: "Progress",
              key: "Progress",
              width: 120,
              align: "center" as const,
              render: (val: any, record: any) => {
                const q = Number(record?.Qnty ?? 0);
                const rec = Number(record?.Received_Qnty ?? record?.ReceivedQnty ?? record?.Total_Received_Qnty ?? 0);
                const can = Number(record?.Cancelled_Qnty ?? record?.CancelledQnty ?? 0);
                const pct =
                  val !== undefined && val !== null && val !== ""
                    ? Number(val)
                    : q > 0
                    ? Math.min(100, Number((((rec + can) / q) * 100).toFixed(2)))
                    : 0;
                return (
                  <Progress
                    percent={pct}
                    size="small"
                    strokeColor="#008f89"
                    style={{ margin: 0 }}
                  />
                );
              },
            },
          ]
        : []),
      {
        title: t.table.action,
        key: "action",
        width: 75,
        align: "center",
        fixed: "right" as const,
        render: (_, record) => {
          if (!isStatusZero) {
            return (
              <ActionIconButton
                action="view"
                size="small"
                onClick={() => onEditItem && onEditItem({ ...record, Editable: 0 })}
              />
            );
          }

          return (
            <Space size={6}>
              <ActionIconButton
                action="edit"
                size="small"
                onClick={() => onEditItem && onEditItem(record)}
              />
              <Popconfirm
                title={t.purchaseOrder.deleteItemConfirm}
                onConfirm={() => handleDeleteItemRow(record)}
                okText={t.common.delete}
                cancelText={t.common.cancel}
                okButtonProps={{ danger: true }}
              >
                <span>
                  <ActionIconButton
                    action="delete"
                    size="small"
                  />
                </span>
              </Popconfirm>
            </Space>
          );
        },
      },
    ],
    [
      onEditItem,
      onFetchWorkflow,
      onOpenTrackingDetail,
      isOrderApproved,
      t,
      isStatusZero,
      isEn,
      language,
      numLocale,
      handleDeleteItemRow,
    ]
  );

  const { tableColumns: mergedItemColumns, scrollX: detailScrollX } =
    usePersistedTableColumns({
      tableKey: isOrderApproved ? "PO_DETAIL_COL_WIDTHS_v3" : "PO_DETAIL_COL_WIDTHS_v2",
      columns: baseItemColumns as any,
      actionColumnKey: "action",
      defaultScrollX: isOrderApproved ? 1785 : 1350,
    });

  if (!hasOrderHeader) {
    return (
      <div
        style={{
          marginTop: 20,
          padding: "24px 16px",
          textAlign: "center",
          background: "#fafafa",
          borderRadius: 6,
          border: "1px dashed #d9d9d9",
          color: "#8c8c8c",
          fontSize: 13,
        }}
      >
        {t.purchaseOrder.notCreatedYet}
      </div>
    );
  }

  return (
    <ErpDetailCard
      title={t.section.materialInfo}
      actions={
        hasOrderHeader ? (
          <Space size={8}>
            {isOrderApproved && onOpenTrackingDetail && (
              <Button
                icon={<IconListDetails size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />}
                onClick={() => onOpenTrackingDetail("ALL", "ALL")}
                style={{
                  borderColor: "#dce5e6",
                  background: "#FFFFFF",
                  color: "#334155",
                  fontSize: 13,
                  fontWeight: 500,
                  height: 32,
                  borderRadius: 6,
                  display: "inline-flex",
                  alignItems: "center",
                }}
              >
                {isEn ? "Receipt & Cancel Details" : "Chi tiết Phiếu nhập & Lịch sử hủy"}
              </Button>
            )}
            {onRefreshItems && (
              <Button
                icon={<IconRefresh size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />}
                onClick={onRefreshItems}
                loading={loadingItems}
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
            {onOpenPriceCompare && isStatusZero && (
              <Button
                icon={<IconScale size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />}
                style={{
                  borderColor: "#dce5e6",
                  background: "#FFFFFF",
                  color: "#334155",
                  fontSize: 13,
                  fontWeight: 500,
                  height: 32,
                  borderRadius: 6,
                }}
                onClick={onOpenPriceCompare}
                disabled={!hasOrderHeader}
              >
                {t.purchaseOrder.priceCompare}
              </Button>
            )}
          </Space>
        ) : null
      }
    >

      <Table
        className="erp-detail-table"
        tableLayout="fixed"
        rowKey={(r) =>
          r.id ?? r.SubmissionId ?? r.LocalId ?? r.ItemId ?? r.MaterialId ?? r.ItemCode ?? JSON.stringify(r)
        }
        size="small"
        bordered
        components={{ header: { cell: ResizableTitle } }}
        columns={mergedItemColumns as any}
        dataSource={items}
        pagination={false}
        loading={loadingItems}
        scroll={{ x: detailScrollX, y: 450 }}
        summary={() => {
          if (!items || items.length === 0) return null;
          const summaryValueKeys = new Set([
            "Qnty",
            "TotalPrice",
            "Amount",
            "TotalAmountWithVat",
            "Received_Qnty",
            "Cancelled_Qnty",
            "Remaining_Qnty",
          ]);
          const firstSummaryIdx = mergedItemColumns.findIndex((col: any) =>
            summaryValueKeys.has(String(col.key ?? col.dataIndex ?? ""))
          );
          const leadingSpan = firstSummaryIdx > 0 ? firstSummaryIdx : 1;
          const remainingCols = mergedItemColumns.slice(leadingSpan);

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
                          {totalQty.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                        </Text>
                      </Table.Summary.Cell>
                    );
                  }
                  if (key === "TotalPrice" || key === "Amount") {
                    return (
                      <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                        <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                          {totalAmount.toLocaleString(numLocale)}
                        </Text>
                      </Table.Summary.Cell>
                    );
                  }
                  if (key === "TotalAmountWithVat") {
                    return (
                      <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                        <Text strong style={{ color: "#008f89", fontSize: 12.5 }}>
                          {(totalAmount + totalTax).toLocaleString(numLocale)}
                        </Text>
                      </Table.Summary.Cell>
                    );
                  }
                  if (key === "Received_Qnty") {
                    return (
                      <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                        <Text strong style={{ color: "#008f89", fontSize: 12.5 }}>
                          {totalReceivedQty.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                        </Text>
                      </Table.Summary.Cell>
                    );
                  }
                  if (key === "Cancelled_Qnty") {
                    return (
                      <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                        <Text
                          strong
                          style={{
                            color: totalCancelledQty > 0 ? "#dc2626" : "#64748b",
                            fontSize: 12.5,
                          }}
                        >
                          {totalCancelledQty.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                        </Text>
                      </Table.Summary.Cell>
                    );
                  }
                  if (key === "Remaining_Qnty") {
                    return (
                      <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                        <Text
                          strong
                          style={{
                            color: totalRemainingQty > 0 ? "#2563eb" : "#64748b",
                            fontSize: 12.5,
                          }}
                        >
                          {totalRemainingQty.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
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
    </ErpDetailCard>
  );
}
