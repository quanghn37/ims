"use client";

import React, { useMemo, useState, useEffect, useCallback } from "react";
import {
  Tabs,
  Table,
  Progress,
  Select,
  Space,
  Button,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  IconChartBar,
  IconListDetails,
  IconPackageImport,
  IconBan,
  IconEye,
  IconRefresh,
} from "@tabler/icons-react";
import ErpDetailCard from "@/components/common/ErpDetailCard";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import { useTranslation } from "@/locales/LanguageContext";
import ApprovalBadge from "@/components/common/ApprovalBadge";
import { purchaseOrdersApi } from "../api";

interface OrderExecutionTrackingSectionProps {
  order: any | null;
  items?: any[];
  onRefresh?: () => void;
  loading?: boolean;
}

interface TrackingRow {
  key: string;
  SubmissionId?: number;
  SourceSubmissionId?: number;
  MaterialId?: number;
  OrgCode: string;
  OrgName: string;
  ItemCode: string;
  ItemName: string;
  Unit: string;
  OrderQty: number;
  ReceivedQty: number;
  CancelledQty: number;
  RemainingQty: number;
  ProgressPct: number;
  StatusKey: "COMPLETED" | "PARTIAL" | "CANCELLED_CLOSED" | "NOT_STARTED";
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
  StatusColor: string;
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

export default function OrderExecutionTrackingSection({
  order,
  items = [],
  onRefresh,
  loading: parentLoading = false,
}: OrderExecutionTrackingSectionProps) {
  const { language } = useTranslation();
  const isEn = language === "en";

  const [activeTab, setActiveTab] = useState<"overview" | "detail">("overview");
  const [selectedItemFilter, setSelectedItemFilter] = useState<string>("ALL");
  const [detailTypeFilter, setDetailTypeFilter] = useState<"ALL" | "RECEIPT" | "CANCEL">("ALL");

  const [fetching, setFetching] = useState(false);
  const [apiKpi, setApiKpi] = useState<any | null>(null);
  const [apiOverviewItems, setApiOverviewItems] = useState<any[] | null>(null);
  const [apiReceiptList, setApiReceiptList] = useState<any[] | null>(null);
  const [apiCancelList, setApiCancelList] = useState<any[] | null>(null);

  const contractId = order?.ContractId ?? order?.id;

  // Chỉ hiển thị và gọi API theo dõi đơn hàng khi StatusCode = 3 / StatusName = "Đã duyệt"
  const statusCode = Number(order?.StatusCode ?? order?.Status);
  const statusName = String(order?.StatusName ?? order?.Status ?? "").trim().toLowerCase();
  const isApproved =
    statusCode === 3 ||
    statusName === "đã duyệt" ||
    statusName === "da duyet" ||
    statusName === "approved";

  // Gọi API get-poexecution-tracking theo ContractId cho cả 2 chế độ overview & detail
  const fetchTrackingData = useCallback(async (cId: number | string) => {
    if (!cId || !isApproved) return;
    setFetching(true);
    try {
      const [overviewRes, detailRes]: [any, any] = await Promise.all([
        purchaseOrdersApi.getPoExecutionTracking({
          ContractId: cId,
          DisplayMode: "overview",
        }),
        purchaseOrdersApi.getPoExecutionTracking({
          ContractId: cId,
          DisplayMode: "detail",
        }),
      ]);

      const overviewData = overviewRes?.Data ?? overviewRes?.data ?? overviewRes;
      const detailData = detailRes?.Data ?? detailRes?.data ?? detailRes;

      if (overviewData?.KPI) {
        setApiKpi(overviewData.KPI);
      }
      if (Array.isArray(overviewData?.Items)) {
        setApiOverviewItems(overviewData.Items);
      }

      if (Array.isArray(detailData?.ReceiptList)) {
        setApiReceiptList(detailData.ReceiptList);
      }
      if (Array.isArray(detailData?.CancellationList)) {
        setApiCancelList(detailData.CancellationList);
      }
    } catch (err) {
      console.error("Lỗi gọi API theo dõi đơn hàng:", err);
    } finally {
      setFetching(false);
    }
  }, [isApproved]);

  useEffect(() => {
    if (contractId && isApproved) {
      fetchTrackingData(contractId);
    }
  }, [contractId, isApproved, fetchTrackingData]);

  const handleRefresh = async () => {
    if (contractId && isApproved) {
      await fetchTrackingData(contractId);
    }
    if (onRefresh) {
      onRefresh();
    }
  };

  // Dữ liệu bảng Tổng quan theo vật tư
  const trackingRows: TrackingRow[] = useMemo(() => {
    if (apiOverviewItems && apiOverviewItems.length > 0) {
      return apiOverviewItems.map((it: any, idx: number) => {
        const orderQty = Number(it.PO_Qnty ?? it.Qnty ?? 0);
        const receivedQty = Number(it.Received_Qnty ?? it.ReceivedQnty ?? it.Total_Received_Qnty ?? 0);
        const cancelledQty = Number(it.Cancelled_Qnty ?? it.CancelledQnty ?? 0);
        const remainingQty = Number(
          it.Remaining_Qnty ?? Math.max(0, orderQty - receivedQty - cancelledQty)
        );
        const progressPct =
          it.Progress !== undefined && it.Progress !== null
            ? Number(it.Progress)
            : orderQty > 0
            ? Math.min(100, Math.round(((receivedQty + cancelledQty) / orderQty) * 100))
            : 0;

        let statusKey: TrackingRow["StatusKey"] = "NOT_STARTED";
        if (remainingQty <= 0 && orderQty > 0) {
          statusKey = cancelledQty > 0 && receivedQty < orderQty ? "CANCELLED_CLOSED" : "COMPLETED";
        } else if (receivedQty > 0 || cancelledQty > 0) {
          statusKey = "PARTIAL";
        }

        const subId = it.SourceSubmissionId ?? it.SubmissionId ?? it.MaterialId ?? idx;
        const itemKey = String(subId);

        return {
          key: itemKey,
          SubmissionId: it.SubmissionId,
          SourceSubmissionId: it.SourceSubmissionId ?? it.SubmissionId,
          MaterialId: it.MaterialId,
          OrgCode: it.OrgCode || it.Orgcode || "---",
          OrgName: it.OrgName || it.Orgname || "",
          ItemCode: it.ItemCode || "---",
          ItemName: it.ItemName || it.Description || "---",
          Unit: it.UomCode || it.Unit || "---",
          OrderQty: orderQty,
          ReceivedQty: receivedQty,
          CancelledQty: cancelledQty,
          RemainingQty: remainingQty,
          ProgressPct: progressPct,
          StatusKey: statusKey,
        };
      });
    }

    // Dự phòng fallback từ items của props nếu API chưa trả danh sách
    return items.map((it: any, idx: number) => {
      const orderQty = Number(it.Qnty ?? it.PO_Qnty ?? 0);
      const receivedQty = Number(it.Total_Received_Qnty ?? it.ReceivedQnty ?? 0);
      const cancelledQty = Number(it.CancelledQnty ?? it.Cancelled_Qnty ?? 0);
      const remainingQty = Number(
        it.Remaining_Qnty ?? Math.max(0, orderQty - receivedQty - cancelledQty)
      );
      const progressPct =
        orderQty > 0 ? Math.min(100, Math.round(((receivedQty + cancelledQty) / orderQty) * 100)) : 0;

      let statusKey: TrackingRow["StatusKey"] = "NOT_STARTED";
      if (remainingQty <= 0 && orderQty > 0) {
        statusKey = cancelledQty > 0 && receivedQty < orderQty ? "CANCELLED_CLOSED" : "COMPLETED";
      } else if (receivedQty > 0 || cancelledQty > 0) {
        statusKey = "PARTIAL";
      }

      const itemKey = String(it.SubmissionId || it.LocalId || it.id || idx);
      return {
        key: itemKey,
        OrgCode: it.Orgcode || it.OrgCode || it.WBS || "---",
        OrgName: it.OrgName || it.Orgname || "",
        ItemCode: it.ItemCode || it.SystemCode || "---",
        ItemName: it.Description || it.ItemName || "---",
        Unit: it.Unit || it.UomCode || "---",
        OrderQty: orderQty,
        ReceivedQty: receivedQty,
        CancelledQty: cancelledQty,
        RemainingQty: remainingQty,
        ProgressPct: progressPct,
        StatusKey: statusKey,
      };
    });
  }, [apiOverviewItems, items]);

  // Tổng hợp chỉ số KPI
  const summaryStats = useMemo(() => {
    if (apiKpi) {
      const totalOrder = Number(apiKpi.Total_PO_Qnty ?? 0);
      const totalReceived = Number(apiKpi.Total_Received_Qnty ?? 0);
      const totalCancelled = Number(apiKpi.Total_Cancelled_Qnty ?? 0);
      const totalRemaining = Number(apiKpi.Total_Remaining_Qnty ?? 0);
      const receivedPct = Number(
        apiKpi.Received_Percent ??
          (totalOrder > 0 ? Math.round((totalReceived / totalOrder) * 100) : 0)
      );
      const cancelledPct = Number(
        apiKpi.Cancelled_Percent ??
          (totalOrder > 0 ? Math.round((totalCancelled / totalOrder) * 100) : 0)
      );
      return {
        totalOrder,
        totalReceived,
        totalCancelled,
        totalRemaining,
        receivedPct,
        cancelledPct,
      };
    }

    const totalOrder = trackingRows.reduce((s, r) => s + r.OrderQty, 0);
    const totalReceived = trackingRows.reduce((s, r) => s + r.ReceivedQty, 0);
    const totalCancelled = trackingRows.reduce((s, r) => s + r.CancelledQty, 0);
    const totalRemaining = trackingRows.reduce((s, r) => s + r.RemainingQty, 0);
    const receivedPct = totalOrder > 0 ? Math.round((totalReceived / totalOrder) * 100) : 0;
    const cancelledPct = totalOrder > 0 ? Math.round((totalCancelled / totalOrder) * 100) : 0;
    return {
      totalOrder,
      totalReceived,
      totalCancelled,
      totalRemaining,
      receivedPct,
      cancelledPct,
    };
  }, [apiKpi, trackingRows]);

  // Chi tiết Phiếu nhập kho & Lịch sử hủy
  const { receiptLogs, cancelLogs } = useMemo(() => {
    // 1. Khử trùng lặp bản ghi nhập kho (phòng trường hợp backend trả về duplicate join)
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
      StatusColor: r.HeaderStatus === 1 || r.ApprovalStatus === 1 ? "green" : "blue",
    }));

    // 2. Khử trùng lặp bản ghi lịch sử hủy (backend SQL JOIN trả duplicate rows lặp lại nhiều lần)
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

  const cleanCode = (val: any) =>
    String(val || "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();

  const stripCode = (val: any) =>
    String(val || "")
      .replace(/[^a-zA-Z0-9]/g, "")
      .toLowerCase();

  // Danh sách các vật tư duy nhất trong đơn hàng để đưa vào Dropdown lọc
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
    trackingRows.forEach((r) => {
      const code = String(r.ItemCode || "").trim();
      if (!code || code === "---") return;
      const normalizedCode = stripCode(code);
      if (!seenCodes.has(normalizedCode)) {
        seenCodes.add(normalizedCode);
        opts.push({
          value: code,
          label: `${r.ItemName} (${code})`,
          itemCode: code,
          itemName: r.ItemName,
        });
      }
    });

    return opts;
  }, [trackingRows, isEn]);

  const matchItem = useCallback(
    (log: { ItemCode?: string; ItemName?: string }) => {
      // 1. Nếu chọn "Tất cả vật tư trong đơn hàng" -> Hiện hết tất cả
      if (selectedItemFilter === "ALL") return true;

      const filterCode = stripCode(selectedItemFilter);
      const logCode = stripCode(log.ItemCode);

      // 2. So khớp trực tiếp theo Mã VT chuẩn hóa (bỏ qua mọi khoảng trắng, dấu gạch nối)
      if (logCode && filterCode && logCode === filterCode) {
        return true;
      }

      // 3. Fallback: Nếu log không có ItemCode nhưng có ItemName, so khớp theo Tên VT
      const targetOption = itemFilterOptions.find((opt) => stripCode(opt.value) === filterCode);
      if (targetOption && targetOption.itemName && log.ItemName) {
        if (cleanCode(log.ItemName) === cleanCode(targetOption.itemName)) {
          return true;
        }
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

  const handleDrillDownItem = (itemCode: string) => {
    setSelectedItemFilter(itemCode);
    setDetailTypeFilter("ALL");
    setActiveTab("detail");
  };

  const rawOverviewColumns: ColumnsType<TrackingRow> = useMemo(
    () => [
      {
        title: "STT",
        key: "stt",
        width: 50,
        align: "center",
        render: (_v, _r, idx) => idx + 1,
      },
      {
        title: "OrgCode",
        dataIndex: "OrgCode",
        key: "OrgCode",
        width: 100,
        render: (val) => <span style={{ fontFamily: "monospace" }}>{val}</span>,
      },
      {
        title: "OrgName",
        dataIndex: "OrgName",
        key: "OrgName",
        width: 140,
        render: (val) => <span>{val || "---"}</span>,
      },
      {
        title: isEn ? "Item Code" : "Mã VT",
        dataIndex: "ItemCode",
        key: "ItemCode",
        width: 150,
        render: (val) => <span style={{ fontFamily: "monospace" }}>{val}</span>,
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
        width: 65,
        align: "center",
      },
      {
        title: isEn ? "Order Qty" : "SL đơn hàng",
        dataIndex: "OrderQty",
        key: "OrderQty",
        width: 110,
        align: "right",
        render: (v: number) =>
          v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      },
      {
        title: isEn ? "Received Qty" : "SL đã nhập kho",
        dataIndex: "ReceivedQty",
        key: "ReceivedQty",
        width: 125,
        align: "right",
        render: (v: number) => (
          <span style={{ color: "#008f89", fontWeight: 500 }}>
            {v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        ),
      },
      {
        title: isEn ? "Cancelled Qty" : "SL đã hủy",
        dataIndex: "CancelledQty",
        key: "CancelledQty",
        width: 110,
        align: "right",
        render: (v: number) => (
          <span style={{ color: v > 0 ? "#dc2626" : "#64748b", fontWeight: v > 0 ? 500 : 400 }}>
            {v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        ),
      },
      {
        title: isEn ? "Remaining Qty" : "SL còn lại",
        dataIndex: "RemainingQty",
        key: "RemainingQty",
        width: 110,
        align: "right",
        render: (v: number) => (
          <span style={{ color: v > 0 ? "#2563eb" : "#64748b", fontWeight: v > 0 ? 500 : 400 }}>
            {v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        ),
      },
      {
        title: isEn ? "Progress" : "Tiến độ",
        dataIndex: "ProgressPct",
        key: "ProgressPct",
        width: 120,
        align: "center",
        render: (pct: number) => (
          <Progress
            percent={pct}
            size="small"
            strokeColor="#008f89"
            style={{ margin: 0 }}
          />
        ),
      },
      {
        title: isEn ? "Detail" : "Chi tiết",
        key: "action",
        width: 80,
        align: "center",
        fixed: "right",
        cannotHide: true,
        render: (_v, record) => (
          <Button
            type="link"
            size="small"
            icon={<IconEye size={14} />}
            onClick={() => handleDrillDownItem(record.ItemCode || record.key)}
            style={{ color: "#008f89", padding: 0, display: "inline-flex", alignItems: "center", gap: 4 }}
          >
            {isEn ? "View" : "Xem"}
          </Button>
        ),
      },
    ],
    [isEn]
  );

  const { tableColumns: overviewColumns, scrollX } = usePersistedTableColumns<TrackingRow>({
    tableKey: "po_execution_tracking_table_v4",
    columns: rawOverviewColumns,
    defaultScrollX: 1250,
  });

  // Cấu hình cột kéo resize cho Bảng 1: Chi tiết Phiếu nhập kho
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
      },
      {
        title: isEn ? "Item Code" : "Mã VT",
        dataIndex: "ItemCode",
        key: "ItemCode",
        width: 150,
        render: (v) => <span style={{ fontFamily: "monospace" }}>{v}</span>,
      },
      {
        title: isEn ? "Item Name" : "Tên vật tư",
        dataIndex: "ItemName",
        key: "ItemName",
        width: 220,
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
        width: 100,
        align: "right",
        render: (v: number) => (
          <span style={{ color: "#008f89", fontWeight: 600 }}>
            {v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        ),
      },
      {
        title: isEn ? "Status" : "Trạng thái",
        dataIndex: "StatusName",
        key: "StatusName",
        width: 130,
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
    [isEn]
  );

  const { tableColumns: receiptColumns, scrollX: receiptScrollX } = usePersistedTableColumns<ReceiptHistoryRow>({
    tableKey: "po_receipt_tracking_table_v2",
    columns: rawReceiptColumns,
    defaultScrollX: 1000,
  });

  // Cấu hình cột kéo resize cho Bảng 2: Chi tiết Lịch sử hủy đơn hàng
  const rawCancelColumns: ColumnsType<CancelHistoryRow> = useMemo(
    () => [
      {
        title: isEn ? "Item Code" : "Mã VT",
        dataIndex: "ItemCode",
        key: "ItemCode",
        width: 160,
        render: (v) => <span style={{ fontFamily: "monospace" }}>{v}</span>,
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
            {v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
        width: 145,
        align: "center",
      },
      {
        title: isEn ? "Cancelled By" : "Người hủy",
        dataIndex: "CancelledBy",
        key: "CancelledBy",
        width: 130,
      },
    ],
    [isEn]
  );

  const { tableColumns: cancelColumns, scrollX: cancelScrollX } = usePersistedTableColumns<CancelHistoryRow>({
    tableKey: "po_cancel_tracking_table_v1",
    columns: rawCancelColumns,
    defaultScrollX: 1120,
  });

  const isLoading = fetching || parentLoading;

  if (!isApproved) {
    return null;
  }

  return (
    <ErpDetailCard
      title={isEn ? "III. ORDER EXECUTION TRACKING" : "III. THEO DÕI THỰC HIỆN ĐƠN HÀNG"}
      defaultExpanded={true}
      actions={
        <Space size={8}>
          <Button
            icon={<IconRefresh size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />}
            onClick={handleRefresh}
            loading={isLoading}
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
            {isEn ? "Refresh" : "Làm mới"}
          </Button>
        </Space>
      }
    >
      {/* 2 Sub-Tabs: Tổng hợp & Chi tiết phát sinh */}
      <Tabs
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k as "overview" | "detail")}
        style={{ marginTop: -4 }}
        items={[
          {
            key: "overview",
            label: (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <IconChartBar size={15} />
                {isEn ? "Summary" : "Tổng hợp"}
              </span>
            ),
            children: (
              <Table
                className="erp-detail-table"
                components={{ header: { cell: ResizableTitle } }}
                bordered
                size="small"
                rowKey="key"
                columns={overviewColumns}
                dataSource={trackingRows}
                loading={isLoading}
                pagination={false}
                scroll={{ x: scrollX, y: 320 }}
                summary={() => (
                  <Table.Summary fixed>
                    <Table.Summary.Row style={{ background: "#f7fbfa", fontWeight: 700 }}>
                      <Table.Summary.Cell index={0} colSpan={6} align="right">
                        {isEn ? "Σ Total" : "Σ Tổng cộng"}
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={1} align="right">
                        {summaryStats.totalOrder.toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={2} align="right">
                        <span style={{ color: "#008f89" }}>
                          {summaryStats.totalReceived.toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={3} align="right">
                        <span style={{ color: "#dc2626" }}>
                          {summaryStats.totalCancelled.toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={4} align="right">
                        <span style={{ color: "#2563eb" }}>
                          {summaryStats.totalRemaining.toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={5} colSpan={2} />
                    </Table.Summary.Row>
                  </Table.Summary>
                )}
              />
            ),
          },
          {
            key: "detail",
            label: (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <IconListDetails size={15} />
                {isEn ? "Receipt & Cancel Details" : "Chi tiết Phiếu nhập & Lịch sử hủy"}
              </span>
            ),
            children: (
              <div>
                <Space size={14} style={{ marginBottom: 14 }} wrap align="center">
                  <Select
                    value={selectedItemFilter}
                    onChange={setSelectedItemFilter}
                    style={{ width: 360, height: 32 }}
                    options={itemFilterOptions}
                  />

                  {/* Bộ lọc dạng Pills liệt kê kèm số lượng (thay thế Dropdown) */}
                  <Space size={8} wrap align="center">
                    {[
                      {
                        key: "ALL",
                        label: isEn ? "All" : "Tất cả",
                        count: filteredReceiptLogs.length + filteredCancelLogs.length,
                      },
                      {
                        key: "RECEIPT",
                        label: isEn ? "Goods Receipt" : "Phiếu nhập kho",
                        count: filteredReceiptLogs.length,
                      },
                      {
                        key: "CANCEL",
                        label: isEn ? "Cancellations" : "Lịch sử hủy",
                        count: filteredCancelLogs.length,
                      },
                    ].map((opt) => {
                      const isActive = detailTypeFilter === opt.key;
                      return (
                        <div
                          key={opt.key}
                          onClick={() => setDetailTypeFilter(opt.key as any)}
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

                {(detailTypeFilter === "ALL" || detailTypeFilter === "RECEIPT") && (
                  <div style={{ marginBottom: 16 }}>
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
                        {isEn ? "1. Goods Receipt History" : "1. Chi tiết các Phiếu nhập kho"} ({filteredReceiptLogs.length})
                      </span>
                    </div>
                    <Table
                      key={`receipt_table_${selectedItemFilter}_${detailTypeFilter}`}
                      className="erp-detail-table"
                      components={{ header: { cell: ResizableTitle } }}
                      bordered
                      size="small"
                      rowKey="key"
                      loading={isLoading}
                      pagination={false}
                      scroll={{ x: receiptScrollX, y: 260 }}
                      dataSource={filteredReceiptLogs}
                      columns={receiptColumns}
                      summary={() => {
                        if (filteredReceiptLogs.length === 0) return null;
                        const totalQty = filteredReceiptLogs.reduce((sum, r) => sum + r.Qty, 0);
                        return (
                          <Table.Summary fixed>
                            <Table.Summary.Row style={{ background: "#f7fbfa", fontWeight: 700 }}>
                              <Table.Summary.Cell index={0} colSpan={5} align="right">
                                {isEn ? "Σ Total" : "Σ Tổng cộng"}
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={1} align="right">
                                <span style={{ color: "#008f89" }}>
                                  {totalQty.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={2} />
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
                        {isEn ? "2. Order Cancellation History" : "2. Chi tiết Lịch sử hủy đơn hàng"} ({filteredCancelLogs.length})
                      </span>
                    </div>
                    <Table
                      key={`cancel_table_${selectedItemFilter}_${detailTypeFilter}`}
                      className="erp-detail-table"
                      components={{ header: { cell: ResizableTitle } }}
                      bordered
                      size="small"
                      rowKey="key"
                      loading={isLoading}
                      pagination={false}
                      scroll={{ x: cancelScrollX, y: 260 }}
                      dataSource={filteredCancelLogs}
                      columns={cancelColumns}
                      summary={() => {
                        if (filteredCancelLogs.length === 0) return null;
                        const totalCancel = filteredCancelLogs.reduce((sum, c) => sum + c.CancelQty, 0);
                        return (
                          <Table.Summary fixed>
                            <Table.Summary.Row style={{ background: "#f7fbfa", fontWeight: 700 }}>
                              <Table.Summary.Cell index={0} colSpan={3} align="right">
                                {isEn ? "Σ Total" : "Σ Tổng cộng"}
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={1} align="right">
                                <span style={{ color: "#dc2626" }}>
                                  {totalCancel.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={2} colSpan={3} />
                            </Table.Summary.Row>
                          </Table.Summary>
                        );
                      }}
                    />
                  </div>
                )}
              </div>
            ),
          },
        ]}
      />
    </ErpDetailCard>
  );
}
