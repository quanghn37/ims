"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import { Modal, Table, Select, Space, Button } from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  IconListDetails,
  IconPackageImport,
  IconBan,
  IconRefresh,
  IconX,
} from "@tabler/icons-react";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import { useTranslation } from "@/locales/LanguageContext";
import ApprovalBadge from "@/components/common/ApprovalBadge";
import { purchaseOrdersApi } from "../api";
import { parseDateSafe } from "./types";

export type TrackingDetailTypeFilter = "ALL" | "RECEIPT" | "CANCEL";

interface OrderExecutionTrackingModalProps {
  open: boolean;
  onClose: () => void;
  order: any | null;
  items?: any[];
  initialItemCode?: string;
  initialDetailType?: TrackingDetailTypeFilter;
}

interface ReceiptHistoryRow {
  key: string;
  TransactionId?: number;
  DocCode: string;
  DocDate: string;
  WarehouseName: string;
  SubmissionId?: number;
  SourceSubmissionId?: number;
  MaterialId?: number;
  ItemKey: string;
  ItemCode: string;
  ItemName: string;
  Unit: string;
  Qty: number;
  HeaderStatus?: number;
  ApprovalStatus?: number;
  StatusCode?: any;
  StatusName: string;
}

interface CancelHistoryRow {
  key: string;
  CancelDate: string;
  CancelledBy: string;
  CreatedBy?: string;
  SubmissionId?: number;
  SourceSubmissionId?: number;
  MaterialId?: number;
  ItemKey: string;
  ItemCode: string;
  ItemName: string;
  Unit: string;
  CancelQty: number;
  CancelReason: string;
}

const cleanText = (val: any) =>
  String(val || "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

const stripCode = (val: any) =>
  String(val || "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toLowerCase();

export default function OrderExecutionTrackingModal({
  open,
  onClose,
  order,
  items = [],
  initialItemCode = "ALL",
  initialDetailType = "ALL",
}: OrderExecutionTrackingModalProps) {
  const { language } = useTranslation();
  const isEn = language === "en";
  const numLocale = isEn ? "en-US" : "vi-VN";

  const [selectedItemFilter, setSelectedItemFilter] = useState<string>("ALL");
  const [detailTypeFilter, setDetailTypeFilter] = useState<TrackingDetailTypeFilter>("ALL");
  const [fetching, setFetching] = useState(false);
  const [apiReceiptList, setApiReceiptList] = useState<any[]>([]);
  const [apiCancelList, setApiCancelList] = useState<any[]>([]);

  const contractId = order?.ContractId ?? order?.ContractID ?? order?.id;
  const orderCode = order?.ContractCode || "";

  const statusCode = Number(order?.StatusCode ?? order?.Status);
  const statusName = String(order?.StatusName ?? order?.Status ?? "").trim().toLowerCase();
  const isOrderApproved =
    statusCode === 1 ||
    statusName === "đã duyệt" ||
    statusName === "da duyet" ||
    statusName === "approved";

  const fetchDetailTracking = useCallback(async (cId: number | string) => {
    if (!cId || !isOrderApproved) return;
    setFetching(true);
    try {
      const detailRes: any = await purchaseOrdersApi.getPoExecutionTracking({
        ContractId: cId,
        DisplayMode: "detail",
      });
      const detailData = detailRes?.Data ?? detailRes?.data ?? detailRes;
      setApiReceiptList(Array.isArray(detailData?.ReceiptList) ? detailData.ReceiptList : []);
      setApiCancelList(Array.isArray(detailData?.CancellationList) ? detailData.CancellationList : []);
    } catch (err) {
      console.warn("Lỗi gọi API get-poexecution-tracking (detail):", (err as { message?: unknown })?.message || err);
    } finally {
      setFetching(false);
    }
  }, [isOrderApproved]);

  useEffect(() => {
    if (!open || !isOrderApproved) return;
    setSelectedItemFilter(initialItemCode || "ALL");
    setDetailTypeFilter(initialDetailType || "ALL");
    if (contractId) {
      fetchDetailTracking(contractId);
    }
  }, [open, isOrderApproved, contractId, initialItemCode, initialDetailType, fetchDetailTracking]);

  // Chuẩn hóa và khử trùng lặp danh sách Phiếu nhập kho & Lịch sử hủy
  const { receiptLogs, cancelLogs } = useMemo(() => {
    const uniqueReceiptList: any[] = [];
    const seenReceiptSigs = new Set<string>();
    (apiReceiptList || []).forEach((r: any, idx: number) => {
      const code = String(r.ItemCode || r.MaterialCode || r.SystemCode || "").trim();
      const doc = String(r.DocCode || r.TransactionId || "").trim();
      const date = String(r.DocDate || "").trim();
      const qty = Number(r.ReceivedQnty ?? r.Qty ?? 0);
      const subId = String(r.SubmissionId || r.SourceSubmissionId || "");
      const sig = `${doc}_${code}_${date}_${qty}_${subId}`.trim() || String(idx);
      if (!seenReceiptSigs.has(sig)) {
        seenReceiptSigs.add(sig);
        uniqueReceiptList.push(r);
      }
    });

    const rLogs: ReceiptHistoryRow[] = uniqueReceiptList.map((r: any, idx: number) => ({
      key: `rec_${r.TransactionId || "t"}_${r.SubmissionId || ""}_${r.ItemCode || ""}_${idx}`,
      TransactionId: r.TransactionId,
      DocCode: r.DocCode || `RE-${r.TransactionId || idx}`,
      DocDate: r.DocDate || "---",
      WarehouseName: r.WarehouseName || order?.WarehouseName || "---",
      SubmissionId: r.SubmissionId,
      SourceSubmissionId: r.SourceSubmissionId,
      MaterialId: r.MaterialId,
      ItemKey: String(r.SourceSubmissionId ?? r.SubmissionId ?? r.MaterialId ?? idx),
      ItemCode: String(r.ItemCode || r.MaterialCode || r.SystemCode || "---").trim(),
      ItemName: String(r.ItemName || r.MaterialName || r.Description || "---").trim(),
      Unit: r.UomCode || r.Unit || "---",
      Qty: Number(r.ReceivedQnty ?? r.Qty ?? 0),
      HeaderStatus: r.HeaderStatus,
      ApprovalStatus: r.ApprovalStatus,
      StatusCode: r.ApprovalStatus ?? r.HeaderStatus ?? r.StatusCode,
      StatusName: r.StatusName || (isEn ? "Approved" : "Đã duyệt"),
    }));

    const uniqueCancelList: any[] = [];
    const seenCancelSigs = new Set<string>();
    (apiCancelList || []).forEach((c: any, idx: number) => {
      const code = String(c.ItemCode || c.MaterialCode || c.SystemCode || "").trim();
      const date = String(c.CancelDate || c.CancelledAt || c.CreatedDate || "").trim();
      const qty = Number(c.CancelQnty ?? c.CancelledQnty ?? c.CancelQty ?? 0);
      const reason = String(c.CancelReason || c.Reason || c.Note || "").trim();
      const user = String(c.CreatedBy || c.CancelledBy || c.LogIn || "").trim();
      const sig = `${code}_${date}_${qty}_${reason}_${user}`.trim() || String(idx);
      if (!seenCancelSigs.has(sig)) {
        seenCancelSigs.add(sig);
        uniqueCancelList.push(c);
      }
    });

    const cLogs: CancelHistoryRow[] = uniqueCancelList.map((c: any, idx: number) => ({
      key: `can_${c.ItemCode || ""}_${c.CancelDate || ""}_${idx}`,
      CancelDate: c.CancelDate || c.CancelledAt || c.CreatedDate || "---",
      CancelledBy: c.CreatedBy || c.CancelledBy || c.LogIn || "---",
      CreatedBy: c.CreatedBy || c.CancelledBy || c.LogIn || "---",
      SubmissionId: c.SubmissionId,
      SourceSubmissionId: c.SourceSubmissionId,
      MaterialId: c.MaterialId,
      ItemKey: String(c.SourceSubmissionId ?? c.SubmissionId ?? c.MaterialId ?? idx),
      ItemCode: String(c.ItemCode || c.MaterialCode || c.SystemCode || "---").trim(),
      ItemName: String(c.ItemName || c.MaterialName || c.Description || "---").trim(),
      Unit: c.UomCode || c.Unit || "---",
      CancelQty: Number(c.CancelQnty ?? c.CancelledQnty ?? c.CancelQty ?? 0),
      CancelReason: c.CancelReason || c.Reason || c.Note || "---",
    }));

    return { receiptLogs: rLogs, cancelLogs: cLogs };
  }, [apiReceiptList, apiCancelList, order, isEn]);

  // Danh sách vật tư duy nhất để lọc nhanh
  const itemFilterOptions = useMemo(() => {
    const opts: Array<{ value: string; label: string; itemCode: string; itemName: string }> = [
      {
        value: "ALL",
        label: isEn ? "All Items in PO" : "Tất cả vật tư trong đơn hàng",
        itemCode: "ALL",
        itemName: "",
      },
    ];

    const seenCodes = new Set<string>();
    const pushItem = (rawCode: any, rawName: any) => {
      const code = String(rawCode || "").trim();
      if (!code || code === "---") return;
      const norm = stripCode(code);
      if (!norm || seenCodes.has(norm)) return;
      seenCodes.add(norm);
      const name = String(rawName || "").replace(/\([^)]+\)/, "").trim();
      opts.push({
        value: code,
        label: name ? `${name} (${code})` : code,
        itemCode: code,
        itemName: name,
      });
    };

    (items || []).forEach((it: any) => {
      const name = it.Description || it.ItemName || "";
      const matchParen = String(name).match(/\(([^)]+)\)/);
      const code = it.ItemCode || it.SystemCode || (matchParen ? matchParen[1] : "");
      pushItem(code, name);
    });
    receiptLogs.forEach((r) => pushItem(r.ItemCode, r.ItemName));
    cancelLogs.forEach((c) => pushItem(c.ItemCode, c.ItemName));

    return opts;
  }, [items, receiptLogs, cancelLogs, isEn]);

  const matchItem = useCallback(
    (log: { ItemCode?: string; ItemName?: string }) => {
      if (selectedItemFilter === "ALL") return true;
      const filterCode = stripCode(selectedItemFilter);
      const logCode = stripCode(log.ItemCode);
      if (logCode && filterCode && logCode === filterCode) return true;

      const targetOption = itemFilterOptions.find((opt) => stripCode(opt.value) === filterCode);
      if (targetOption && targetOption.itemName && log.ItemName) {
        if (cleanText(log.ItemName) === cleanText(targetOption.itemName)) return true;
      }
      return false;
    },
    [selectedItemFilter, itemFilterOptions]
  );

  const filteredReceiptLogs = useMemo(() => {
    if (selectedItemFilter === "ALL") return receiptLogs;
    return receiptLogs.filter(matchItem);
  }, [receiptLogs, selectedItemFilter, matchItem]);

  const filteredCancelLogs = useMemo(() => {
    if (selectedItemFilter === "ALL") return cancelLogs;
    return cancelLogs.filter(matchItem);
  }, [cancelLogs, selectedItemFilter, matchItem]);

  // Bảng 1: Chi tiết Phiếu nhập kho
  const rawReceiptColumns: ColumnsType<ReceiptHistoryRow> = useMemo(
    () => [
      {
        title: isEn ? "Receipt No." : "Số phiếu nhập",
        dataIndex: "DocCode",
        key: "DocCode",
        width: 190,
        render: (v) => (
          <span style={{ fontFamily: "monospace", color: "#008f89", fontWeight: 500 }}>
            {v}
          </span>
        ),
      },
      {
        title: isEn ? "Date" : "Ngày nhập",
        dataIndex: "DocDate",
        key: "DocDate",
        width: 105,
        align: "center",
        render: (v: string) => {
          const d = parseDateSafe(v);
          return d ? d.format("DD/MM/YYYY") : v || "---";
        },
      },
      {
        title: isEn ? "Item Code" : "Mã VT",
        dataIndex: "ItemCode",
        key: "ItemCode",
        width: 155,
        render: (v) => <span style={{ fontFamily: "monospace", color: "#1e293b" }}>{v}</span>,
      },
      {
        title: isEn ? "Item Name" : "Tên vật tư",
        dataIndex: "ItemName",
        key: "ItemName",
        width: 240,
      },
      {
        title: isEn ? "Unit" : "ĐVT",
        dataIndex: "Unit",
        key: "Unit",
        width: 70,
        align: "center",
      },
      {
        title: isEn ? "Received Qty" : "SL nhập",
        dataIndex: "Qty",
        key: "Qty",
        width: 105,
        align: "right",
        render: (v: number) => (
          <span style={{ color: "#008f89", fontWeight: 600 }}>
            {Number(v || 0).toLocaleString(numLocale, { maximumFractionDigits: 2 })}
          </span>
        ),
      },
      {
        title: isEn ? "Status" : "Trạng thái",
        dataIndex: "StatusName",
        key: "StatusName",
        width: 130,
        align: "left",
        render: (v, r) => {
          const raw = r.ApprovalStatus ?? r.HeaderStatus ?? r.StatusCode ?? v;
          return (
            <ApprovalBadge
              val={raw}
              record={r}
              customLabel={v || r.StatusName}
            />
          );
        },
      },
    ],
    [isEn, numLocale]
  );

  const { tableColumns: receiptColumns, scrollX: receiptScrollX } =
    usePersistedTableColumns<ReceiptHistoryRow>({
      tableKey: "po_receipt_tracking_table_v2",
      columns: rawReceiptColumns,
      defaultScrollX: 1000,
    });

  // Bảng 2: Chi tiết Lịch sử hủy đơn hàng
  const rawCancelColumns: ColumnsType<CancelHistoryRow> = useMemo(
    () => [
      {
        title: isEn ? "Item Code" : "Mã VT",
        dataIndex: "ItemCode",
        key: "ItemCode",
        width: 160,
        render: (v) => <span style={{ fontFamily: "monospace", color: "#1e293b" }}>{v}</span>,
      },
      {
        title: isEn ? "Item Name" : "Tên vật tư",
        dataIndex: "ItemName",
        key: "ItemName",
        width: 240,
      },
      {
        title: isEn ? "Unit" : "ĐVT",
        dataIndex: "Unit",
        key: "Unit",
        width: 70,
        align: "center",
      },
      {
        title: isEn ? "Cancelled Qty" : "SL đã hủy",
        dataIndex: "CancelQty",
        key: "CancelQty",
        width: 110,
        align: "right",
        render: (v: number) => (
          <span style={{ color: "#dc2626", fontWeight: 600 }}>
            {Number(v || 0).toLocaleString(numLocale, { maximumFractionDigits: 2 })}
          </span>
        ),
      },
      {
        title: isEn ? "Cancel Reason" : "Lý do hủy",
        dataIndex: "CancelReason",
        key: "CancelReason",
        width: 260,
      },
      {
        title: isEn ? "Cancelled At" : "Thời gian hủy",
        dataIndex: "CancelDate",
        key: "CancelDate",
        width: 130,
        align: "center",
        render: (v: string) => {
          const d = parseDateSafe(v);
          return d ? d.format("DD/MM/YYYY") : v || "---";
        },
      },
      {
        title: isEn ? "Cancelled By" : "Người hủy",
        dataIndex: "CancelledBy",
        key: "CancelledBy",
        width: 140,
      },
    ],
    [isEn, numLocale]
  );

  const { tableColumns: cancelColumns, scrollX: cancelScrollX } =
    usePersistedTableColumns<CancelHistoryRow>({
      tableKey: "po_cancel_tracking_table_v1",
      columns: rawCancelColumns,
      defaultScrollX: 1120,
    });

  return (
    <Modal
      open={open}
      onCancel={onClose}
      centered
      width={1220}
      destroyOnHidden={false}
      style={{ maxWidth: "calc(100vw - 100px)" }}
      wrapClassName="erp-tracking-detail-modal"
      styles={{
        wrapper: { paddingLeft: 60 },
        header: {
          borderBottom: "1px solid #dce5e6",
          paddingBottom: 12,
          marginBottom: 14,
        },
        footer: {
          borderTop: "1px solid #dce5e6",
          paddingTop: 12,
          marginTop: 14,
        },
      }}
      title={
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <IconListDetails size={18} strokeWidth={2} style={{ color: "#008f89" }} />
          <span style={{ color: "#123443", fontWeight: 700, fontSize: 15 }}>
            {isEn ? "Receipt & Cancellation Details" : "Chi tiết Phiếu nhập & Lịch sử hủy"}
          </span>
          {orderCode && (
            <span
              style={{
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                fontSize: 12.5,
                fontWeight: 600,
                color: "#008f89",
                background: "#eef8f6",
                border: "1px solid #b2ded9",
                borderRadius: 4,
                padding: "1px 8px",
              }}
            >
              {orderCode}
            </span>
          )}
        </div>
      }
      footer={
        <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 8 }}>
          <Button
            icon={<IconX size={15} strokeWidth={1.8} style={{ color: "#718894" }} />}
            onClick={onClose}
            style={{
              height: 32,
              borderRadius: 6,
              borderColor: "#dce5e6",
              color: "#334155",
              fontWeight: 500,
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            {isEn ? "Close" : "Đóng"}
          </Button>
        </div>
      }
    >
      {/* Thanh bộ lọc nhanh trong Modal */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 14,
          flexWrap: "wrap",
        }}
      >
        <Space size={12} wrap align="center">
          <Select
            showSearch
            optionFilterProp="label"
            value={selectedItemFilter}
            onChange={setSelectedItemFilter}
            style={{ width: 360, height: 32 }}
            options={itemFilterOptions}
          />

          <Space size={8} wrap align="center">
            {[
              {
                key: "ALL" as const,
                label: isEn ? "All" : "Tất cả",
                count: filteredReceiptLogs.length + filteredCancelLogs.length,
              },
              {
                key: "RECEIPT" as const,
                label: isEn ? "Goods Receipt" : "Phiếu nhập kho",
                count: filteredReceiptLogs.length,
              },
              {
                key: "CANCEL" as const,
                label: isEn ? "Cancellations" : "Lịch sử hủy",
                count: filteredCancelLogs.length,
              },
            ].map((opt) => {
              const isActive = detailTypeFilter === opt.key;
              return (
                <div
                  key={opt.key}
                  onClick={() => setDetailTypeFilter(opt.key)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    height: 32,
                    padding: "0 14px",
                    borderRadius: 20,
                    cursor: "pointer",
                    userSelect: "none",
                    transition: "all 0.2s ease",
                    border: isActive ? "1.5px solid #008f89" : "1px solid #dce5e6",
                    background: isActive ? "#eef8f6" : "#ffffff",
                    color: isActive ? "#008f89" : "#334155",
                    fontWeight: isActive ? 600 : 400,
                    fontSize: 13,
                  }}
                >
                  <span>{opt.label}</span>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      minWidth: 20,
                      height: 20,
                      padding: "0 6px",
                      borderRadius: 10,
                      fontSize: 12,
                      fontWeight: 600,
                      lineHeight: "16px",
                      background: isActive ? "#cbf4eb" : "#f1f5f9",
                      color: isActive ? "#008f89" : "#64748b",
                    }}
                  >
                    {opt.count}
                  </span>
                </div>
              );
            })}
          </Space>
        </Space>

        <Button
          icon={<IconRefresh size={15} strokeWidth={1.8} style={{ color: "#008f89" }} />}
          loading={fetching}
          onClick={() => contractId && fetchDetailTracking(contractId)}
          style={{
            height: 32,
            borderRadius: 6,
            borderColor: "#dce5e6",
            color: "#334155",
            fontWeight: 500,
            display: "inline-flex",
            alignItems: "center",
          }}
        >
          {isEn ? "Refresh" : "Làm mới"}
        </Button>
      </div>

      <div style={{ maxHeight: "65vh", overflowY: "auto", paddingRight: 2 }}>
        {(detailTypeFilter === "ALL" || detailTypeFilter === "RECEIPT") && (
          <div style={{ marginBottom: detailTypeFilter === "ALL" ? 16 : 0 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontWeight: 700,
                fontSize: 13,
                color: "#008f89",
                marginBottom: 8,
              }}
            >
              <IconPackageImport size={16} />
              <span>
                {isEn ? "1. Goods Receipt History" : "1. Chi tiết các Phiếu nhập kho"} (
                {filteredReceiptLogs.length})
              </span>
            </div>
            <Table
              key={`receipt_table_${selectedItemFilter}_${detailTypeFilter}`}
              className="erp-detail-table"
              tableLayout="fixed"
              components={{ header: { cell: ResizableTitle } }}
              bordered
              size="small"
              rowKey="key"
              loading={fetching}
              pagination={false}
              scroll={{ x: receiptScrollX, y: 240 }}
              dataSource={filteredReceiptLogs}
              columns={receiptColumns}
              summary={() => {
                if (filteredReceiptLogs.length === 0) return null;
                const totalQty = filteredReceiptLogs.reduce((sum, r) => sum + r.Qty, 0);
                const qtyIdx = receiptColumns.findIndex(
                  (c: any) => String(c.key ?? c.dataIndex ?? "") === "Qty"
                );
                const leadingSpan = qtyIdx > 0 ? qtyIdx : 1;
                const remaining = receiptColumns.slice(leadingSpan);
                return (
                  <Table.Summary fixed>
                    <Table.Summary.Row style={{ background: "#f7fbfa", fontWeight: 700 }}>
                      <Table.Summary.Cell index={0} colSpan={leadingSpan} align="left">
                        {isEn ? "Σ Total" : "Σ Tổng cộng"}
                      </Table.Summary.Cell>
                      {remaining.map((col: any, idx: number) => {
                        const index = leadingSpan + idx;
                        const key = String(col.key ?? col.dataIndex ?? index);
                        if (key === "Qty") {
                          return (
                            <Table.Summary.Cell key={key} index={index} align="right">
                              <span style={{ color: "#008f89" }}>
                                {totalQty.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                              </span>
                            </Table.Summary.Cell>
                          );
                        }
                        return <Table.Summary.Cell key={key} index={index} />;
                      })}
                    </Table.Summary.Row>
                  </Table.Summary>
                );
              }}
            />
          </div>
        )}

        {(detailTypeFilter === "ALL" || detailTypeFilter === "CANCEL") && (
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontWeight: 700,
                fontSize: 13,
                color: "#dc2626",
                marginBottom: 8,
              }}
            >
              <IconBan size={16} />
              <span>
                {isEn ? "2. Order Cancellation History" : "2. Chi tiết Lịch sử hủy đơn hàng"} (
                {filteredCancelLogs.length})
              </span>
            </div>
            <Table
              key={`cancel_table_${selectedItemFilter}_${detailTypeFilter}`}
              className="erp-detail-table"
              tableLayout="fixed"
              components={{ header: { cell: ResizableTitle } }}
              bordered
              size="small"
              rowKey="key"
              loading={fetching}
              pagination={false}
              scroll={{ x: cancelScrollX, y: 240 }}
              dataSource={filteredCancelLogs}
              columns={cancelColumns}
              summary={() => {
                if (filteredCancelLogs.length === 0) return null;
                const totalCancel = filteredCancelLogs.reduce((sum, c) => sum + c.CancelQty, 0);
                const qtyIdx = cancelColumns.findIndex(
                  (c: any) => String(c.key ?? c.dataIndex ?? "") === "CancelQty"
                );
                const leadingSpan = qtyIdx > 0 ? qtyIdx : 1;
                const remaining = cancelColumns.slice(leadingSpan);
                return (
                  <Table.Summary fixed>
                    <Table.Summary.Row style={{ background: "#f7fbfa", fontWeight: 700 }}>
                      <Table.Summary.Cell index={0} colSpan={leadingSpan} align="left">
                        {isEn ? "Σ Total" : "Σ Tổng cộng"}
                      </Table.Summary.Cell>
                      {remaining.map((col: any, idx: number) => {
                        const index = leadingSpan + idx;
                        const key = String(col.key ?? col.dataIndex ?? index);
                        if (key === "CancelQty") {
                          return (
                            <Table.Summary.Cell key={key} index={index} align="right">
                              <span style={{ color: "#dc2626" }}>
                                {totalCancel.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                              </span>
                            </Table.Summary.Cell>
                          );
                        }
                        return <Table.Summary.Cell key={key} index={index} />;
                      })}
                    </Table.Summary.Row>
                  </Table.Summary>
                );
              }}
            />
          </div>
        )}
      </div>
    </Modal>
  );
}
