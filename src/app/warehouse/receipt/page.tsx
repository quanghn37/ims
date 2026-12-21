"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  App,
  Table,
  Button,
  Input,
  Select,
  Space,
  Tabs,
} from "antd";
import type { ColumnType } from "antd/es/table";
import {
  IconSearch,
  IconRefresh,
  IconList,
  IconScale,
} from "@tabler/icons-react";
import dayjs from "dayjs";
import { extractApiList, extractTotalRows } from "@/lib/api-client";
import { StockInReceipt, StockItemDetail } from "../types";
import { warehouseApi } from "../api";
import StockInEditTab from "./_components/StockInEditTab";
import PendingPoReconcileTab from "./_components/PendingPoReconcileTab";
import InventoryWorkflowDrawer from "./_components/InventoryWorkflowDrawer";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import ApprovalBadge from "@/components/common/ApprovalBadge";
import { useTranslation } from "@/locales/LanguageContext";
import { ErpPageContainer, ErpDetailContainer } from "@/components/layout/ErpPageContainer";

const getReceiptStatusLabel = (record: StockInReceipt) =>
  String(record.StatusName || record.ApprovalStatusName || "").trim();
const getReceiptCreatedByLabel = (record: StockInReceipt) =>
  String(record.CreatedBy ?? record.createdBy ?? "").trim();

export default function StockInPage() {
  const { t, language } = useTranslation();
  const { message, modal } = App.useApp();
  const [receipts, setReceipts] = useState<StockInReceipt[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [selectedWarehouseFilter, setSelectedWarehouseFilter] = useState<string | number>("ALL");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("ALL");
  const [selectedCreatedByFilter, setSelectedCreatedByFilter] = useState<string>("ALL");
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
    total: 0,
  });
  const currentPage = pagination.current;
  const currentPageSize = pagination.pageSize;

  // --- Tab quản lý: Danh sách (list) vs Chi tiết/Chỉnh sửa (edit) ---
  const [activeTabKey, setActiveTabKey] = useState<string>("list");
  const [hasLoadedReconcileTab, setHasLoadedReconcileTab] = useState(false);
  const [isEditTabOpen, setIsEditTabOpen] = useState(false);
  const [editingReceipt, setEditingReceipt] = useState<StockInReceipt | null>(null);
  const [deletingTransactionId, setDeletingTransactionId] = useState<string | number | null>(null);

  // --- Chi tiết vật tư cho Tab chi tiết ---
  const [items, setItems] = useState<StockItemDetail[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);

  // --- Workflow / Quy trình duyệt ---
  const [selectedWorkflowItem, setSelectedWorkflowItem] = useState<StockItemDetail | null>(null);

  // ---------------------------------------------------------------------------
  // Load data from API: api/get-inventory-transaction
  // ---------------------------------------------------------------------------
  const fetchReceipts = useCallback(
    async (page = 1, pageSize = 20, keyword = "") => {
      setLoading(true);
      try {
        const data = await warehouseApi.getInventoryTransactions({
          DisplayMode: "Receipt",
          WSId: "",
          Keyword: keyword,
          PageNum: page,
          PageSize: pageSize,
        });

        const list = extractApiList<any>(data);
        const mapped: StockInReceipt[] = list.map((r: any, index: number) => {
          const id = String(r.TransactionId ?? r.Id ?? r.DocCode ?? `rec_${page}_${index}`);
          const docCode = r.DocCode || r.receiptCode || "";
          const docDate = r.DocDate || r.receiptDate || "";
          const subType = r.SubType || r.receiptType || "Purchase";
          const poCode = r.ReferenceNo || r.poCode || "";
          const contractCode = r.ContractCode || r.Contractcode || "";
          const vendorName = r.VenName || r.venname || r.vendorName || r.ClientName || "";
          const warehouseId = r.WarehouseId ?? r.warehouseId ?? "";
          const warehouseName =
            r.WarehouseName || r.warehouseName || (warehouseId ? `Kho #${warehouseId}` : "");
          const description = r.Description || r.description || "";
          const totalQty = Number(r.TotalQty ?? r.totalQty ?? r.Qnty ?? 0);
          const totalAmount = Number(r.TotalAmount ?? r.totalAmount ?? r.Amount ?? 0);

          // Chuẩn hóa Status & StatusName theo API (Status = 0 là Đang lập)
          const rawStatus = r.Status !== undefined && r.Status !== null ? r.Status : r.StatusCode;
          const statusNum = rawStatus !== undefined && rawStatus !== null && !isNaN(Number(rawStatus)) ? Number(rawStatus) : 0;
          const statusName = r.StatusName || r.ApprovalStatusName || (statusNum === 0 ? "Đang lập" : String(rawStatus ?? ""));

          return {
            ...r,
            id,
            receiptCode: docCode,
            receiptDate: docDate,
            receiptType: subType === "Purchase" ? "PO" : subType,
            poCode,
            contractCode,
            vendorName,
            warehouseId,
            warehouseName,
            deliverer: r.deliverer || r.Deliverer || "",
            receiver: r.receiver || r.Receiver || "",
            description,
            totalQty,
            totalAmount,
            status: statusNum === 0 ? "DRAFT" : (statusNum === 1 ? "COMPLETED" : (statusNum === 2 ? "PENDING" : String(statusNum))),
            Status: statusNum,
            StatusCode: String(statusNum),
            StatusName: statusName,
            ApprovalStatus: r.ApprovalStatus !== undefined && r.ApprovalStatus !== null ? r.ApprovalStatus : statusNum,
            ApprovalStatusName: statusName,
            CreatedBy: r.CreatedBy ?? r.createdBy ?? "",
            CreatedDate: r.CreatedDate ?? r.createdDate ?? "",
            createdBy: r.CreatedBy || r.createdBy || "",
            createdDate: r.CreatedDate || r.createdDate || "",
            items: r.items || [],

            // Raw API fields
            TransactionId: r.TransactionId ?? r.Id,
            SubType: r.SubType,
            DocCode: docCode,
            DocDate: docDate,
            Description: description,
            WarehouseId: warehouseId,
            WarehouseName: warehouseName,
            VenName: vendorName,
            venname: vendorName,
            ReferenceNo: poCode,
            ReferenceId: r.ReferenceId ?? r.referenceId,
            ContractCode: contractCode,
            ContractId: r.ReferenceId ?? r.referenceId ?? r.ContractId ?? r.contractId,
            SubconOf: r.SubconOf ?? r.subconof ?? r.SubConOf,
            subconOf: r.SubconOf ?? r.subconof ?? r.SubConOf,
          };
        });

        setReceipts(mapped);
        const total = extractTotalRows(data, mapped.length);
        setPagination((prev) => ({
          ...prev,
          current: page,
          pageSize: pageSize,
          total: total || mapped.length,
        }));
        return mapped;
      } catch (err: any) {
        console.warn("Error loading inventory receipts:", err instanceof Error ? err.message : err);
        message.error(err?.message || "Không thể tải danh sách phiếu nhập kho từ máy chủ");
        return [];
      } finally {
        setLoading(false);
      }
    },
    [message]
  );

  const [warehouses, setWarehouses] = useState<any[]>([]);

  const fetchWarehouses = useCallback(async () => {
    try {
      const data = await warehouseApi.getWarehouseList({
        PageNum: 1,
        PageSize: 100,
      });
      const list = extractApiList(data);
      if (list && list.length > 0) {
        setWarehouses(list);
      }
    } catch (e) {
      console.warn("Lỗi khi tải danh sách kho:", e instanceof Error ? e.message : e);
    }
  }, []);

  useEffect(() => {
    fetchReceipts(1, pagination.pageSize, "");
    fetchWarehouses();
  }, [fetchReceipts, fetchWarehouses, pagination.pageSize]);

  // ---------------------------------------------------------------------------
  // Load Detail Items from API: api/get-inventory-submission
  // ---------------------------------------------------------------------------
  const fetchReceiptItems = useCallback(async (transactionId: any) => {
    if (!transactionId) return;
    setLoadingItems(true);
    try {
      const res = await warehouseApi.getInventorySubmissions({
        DisplayMode: "Receipt",
        TransactionId: Number(transactionId),
        WSId: "",
        PageNum: 1,
        PageSize: 500,
      });
      const list = extractApiList(res);
      const mapped: StockItemDetail[] = list.map((item: any, idx: number) => {
        const qnty = Number(item.Qnty ?? item.actualQty ?? 0);
        const unitPrice = Number(item.UnitPrice ?? item.unitPrice ?? 0);
        const amount = Number(
          item.Amount ?? item.totalPrice ?? qnty * unitPrice
        );
        const rawTaxRate = Number(item.TaxRate ?? 0);
        const normRate = rawTaxRate > 1 ? rawTaxRate / 100 : rawTaxRate;
        const taxAmount = Number(
          item.TaxAmount !== undefined && item.TaxAmount !== null
            ? item.TaxAmount
            : amount * normRate
        );

        return {
          ...item,
          id: String(item.LocalId || item.SubmissionId || `sub_${idx}`),
          itemCode: item.SystemCode || item.itemCode || "",
          itemName: item.Description || item.itemName || "",
          unit: item.Unit || item.unit || "",
          actualQty: qnty,
          unitPrice,
          totalPrice: amount,
          orderQty: qnty,
          Remarks: item.Remarks ?? item.remarks ?? item.note ?? "",
          note: item.Remarks ?? item.remarks ?? item.note ?? "",

          // Raw API fields from get-inventory-submission
          LocalId: item.LocalId,
          ContractId: item.ContractId,
          SystemCode: item.SystemCode || item.itemCode || "",
          Description: item.Description || item.itemName || "",
          Unit: item.Unit || item.unit || "",
          UnitPrice: unitPrice,
          Qnty: qnty,
          Amount: amount,
          TaxRate: rawTaxRate,
          TaxAmount: taxAmount,
          SubmissionId: item.SubmissionId,
          ItemDate: item.ItemDate,
          StageMode: item.StageMode,
          CreatedBy: item.CreatedBy,
          ApprovalStatus: item.ApprovalStatus,
          ApprovedOn: item.ApprovedOn,
          ApprovalStart: item.ApprovalStart,
          TaskId: item.TaskId,
          ApprovalUserId: item.ApprovalUserId,
          ApprovalAssignmentId: item.ApprovalAssignmentId,
          StatusCode: item.StatusCode || "Not-Started",
          Editable: item.Editable,
          Orgcode: item.Orgcode || item.OrgCode || item.WBS || item.Wbs || item.WbsCode || "",
          OrgName: item.OrgName || item.Orgname || item.BudgetDescription || "",
          Orgname: item.Orgname || item.OrgName || item.BudgetDescription || "",
          WBS: item.Orgcode || item.OrgCode || item.WBS || item.Wbs || item.WbsCode || "",
        };
      });
      setItems(mapped);
    } catch (err: any) {
      console.warn("Lỗi tải chi tiết vật tư phiếu nhập kho:", err instanceof Error ? err.message : err);
      message.error(err?.message || "Không thể tải chi tiết phiếu nhập kho");
      setItems([]);
    } finally {
      setLoadingItems(false);
    }
  }, [message]);

  // ---------------------------------------------------------------------------
  // Tab Navigation Actions
  // ---------------------------------------------------------------------------
  const handleReceiptCreated = async (transactionData: any, sourcePoItem?: any) => {
    const transId = transactionData?.TransactionId;
    const docCode = transactionData?.DocCode;

    // 1. Tải lại danh sách phiếu nhập kho và lấy danh sách mới nhất từ máy chủ
    const latestReceipts = await fetchReceipts(1, pagination.pageSize, "");

    // 2. Tìm phiếu nhập vừa tạo trong danh sách vừa lấy về
    const matchedReceipt = latestReceipts?.find(
      (r) =>
        (transId && (String(r.TransactionId) === String(transId) || String(r.id) === String(transId))) ||
        (docCode && r.DocCode === docCode)
    );

    if (matchedReceipt) {
      handleOpenEdit(matchedReceipt);
      return;
    }

    // 3. Dự phòng nếu chưa kịp xuất hiện trong trang 1, dựng thông tin đầy đủ từ sourcePoItem & transactionData
    if (transId || docCode) {
      const rawStatus = transactionData?.Status ?? transactionData?.StatusCode;
      const statusNum =
        rawStatus !== undefined && rawStatus !== null && rawStatus !== "" && !isNaN(Number(rawStatus))
          ? Number(rawStatus)
          : 0;
      const statusName =
        transactionData?.StatusName ||
        transactionData?.ApprovalStatusName ||
        (statusNum === 0 ? "Đang lập" : String(rawStatus ?? ""));

      const createdReceipt: StockInReceipt = {
        id: String(transId || docCode),
        TransactionId: transId,
        receiptCode: docCode || `PNK-${transId}`,
        DocCode: docCode,
        receiptDate: dayjs().format("YYYY-MM-DD"),
        DocDate: dayjs().format("YYYY-MM-DD"),
        receiptType: "PO",
        SubType: "Purchase",
        poCode: sourcePoItem?.ContractCode || "",
        ReferenceNo: sourcePoItem?.ContractCode || "",
        contractCode: sourcePoItem?.SubconCode || sourcePoItem?.ContractCode || "",
        ContractCode: sourcePoItem?.SubconCode || sourcePoItem?.ContractCode || "",
        ContractId: sourcePoItem?.ContractId,
        ReferenceId: sourcePoItem?.ContractId,
        SubconOf: sourcePoItem?.SubconOf ?? transactionData?.SubconOf,
        subconOf: sourcePoItem?.SubconOf ?? transactionData?.SubconOf,
        vendorName: sourcePoItem?.ClientName || "",
        VenName: sourcePoItem?.ClientName || "",
        warehouseId: sourcePoItem?.WarehouseId || "",
        WarehouseId: sourcePoItem?.WarehouseId || "",
        warehouseName: sourcePoItem?.WarehouseName || "",
        WarehouseName: sourcePoItem?.WarehouseName || "",
        description: sourcePoItem?.ContractCode
          ? `Phiếu nhập kho từ đơn hàng ${sourcePoItem.ContractCode}`
          : `Phiếu nhập ${docCode || ""}`,
        status: statusNum === 0 ? "DRAFT" : (statusNum === 1 ? "COMPLETED" : (statusNum === 2 ? "PENDING" : String(statusNum))),
        Status: statusNum,
        StatusCode: String(statusNum),
        StatusName: statusName,
        ApprovalStatus: transactionData?.ApprovalStatus ?? statusNum,
        ApprovalStatusName: statusName,
        items: [],
      };
      handleOpenEdit(createdReceipt);
    }
  };

  const handleOpenEdit = useCallback((record: StockInReceipt) => {
    setEditingReceipt(record);
    setIsEditTabOpen(true);

    const tId =
      record.TransactionId ??
      record.Id ??
      (!isNaN(Number(record.id)) ? Number(record.id) : undefined);
    if (tId) {
      fetchReceiptItems(tId);
    } else {
      setItems(record.items || []);
    }
  }, [fetchReceiptItems]);

  const handleCloseEditTab = () => {
    setIsEditTabOpen(false);
    setActiveTabKey("list");
    setEditingReceipt(null);
    setItems([]);
  };

  const handleUpdateEditingReceipt = async (updated: StockInReceipt) => {
    setEditingReceipt(updated);
    setReceipts((prev) =>
      prev.map((r) => {
        const rId = r.TransactionId ?? r.Id ?? (!isNaN(Number(r.id)) ? Number(r.id) : r.id);
        const uId = updated.TransactionId ?? updated.Id ?? (!isNaN(Number(updated.id)) ? Number(updated.id) : updated.id);
        if (String(rId) === String(uId)) {
          return { ...r, ...updated };
        }
        return r;
      })
    );
    const refreshedReceipts = await fetchReceipts(
      pagination.current,
      pagination.pageSize,
      searchKeyword.trim()
    );
    const updatedId =
      updated.TransactionId ??
      updated.Id ??
      (!isNaN(Number(updated.id)) ? Number(updated.id) : updated.id);
    const refreshedReceipt = refreshedReceipts.find((r) => {
      const receiptId =
        r.TransactionId ?? r.Id ?? (!isNaN(Number(r.id)) ? Number(r.id) : r.id);
      return String(receiptId) === String(updatedId);
    });
    if (refreshedReceipt) {
      setEditingReceipt((current) => {
        if (!current) return current;
        const currentId =
          current.TransactionId ??
          current.Id ??
          (!isNaN(Number(current.id)) ? Number(current.id) : current.id);
        if (String(currentId) !== String(updatedId)) return current;
        return { ...current, ...refreshedReceipt, items: current.items };
      });
    }

    const tId =
      updated.TransactionId ??
      updated.Id ??
      (!isNaN(Number(updated.id)) ? Number(updated.id) : undefined);
    if (tId) {
      fetchReceiptItems(tId);
    }
  };

  const handleDelete = async (record: StockInReceipt) => {
    const tId =
      record.TransactionId ??
      record.Id ??
      (!isNaN(Number(record.id)) ? Number(record.id) : undefined);

    if (!tId) {
      message.error("Không tìm thấy TransactionId của phiếu để xóa!");
      return;
    }

    setDeletingTransactionId(tId);
    try {
      const res = await warehouseApi.deleteInventoryTransaction(tId);
      message.success(res?.Message || "Đã xóa phiếu nhập kho thành công!");

      // Nếu đang mở tab edit của phiếu vừa xóa thì đóng tab
      if (
        editingReceipt &&
        (editingReceipt.TransactionId === tId || editingReceipt.id === record.id)
      ) {
        handleCloseEditTab();
      }

      // Tải lại danh sách phiếu nhập kho từ API
      fetchReceipts(pagination.current, pagination.pageSize, searchKeyword.trim());
    } catch (err: any) {
      console.warn("Không thể xóa phiếu nhập kho:", err);
      const isEn = language === "en";
      modal.error({
        title: isEn ? "Unable to delete receipt" : "Không thể xóa phiếu nhập kho",
        content: (
          <div
            style={{
              maxHeight: "45vh",
              overflowY: "auto",
              overflowWrap: "anywhere",
              whiteSpace: "pre-wrap",
            }}
          >
            {err?.message ||
              (isEn
                ? "Failed to delete stock-in receipt."
                : "Xóa phiếu nhập kho thất bại!")}
          </div>
        ),
        centered: true,
        width: 520,
        okText: isEn ? "Close" : "Đóng",
      });
    } finally {
      setDeletingTransactionId(null);
    }
  };

  const handleSaveReceipt = async (saved: StockInReceipt) => {
    if (editingReceipt) {
      const rawId =
        editingReceipt.TransactionId ??
        editingReceipt.Id ??
        (!isNaN(Number(editingReceipt.id)) ? Number(editingReceipt.id) : undefined);
      const transactionId = !isNaN(Number(rawId)) ? Number(rawId) : rawId;

      if (!transactionId) {
        message.error("Không tìm thấy mã TransactionId để cập nhật phiếu kho!");
        return;
      }

      try {
        const payload = {
          TransactionId: transactionId,
          DocDate: saved.receiptDate,
          Description: saved.description,
        };

        const res: any = await warehouseApi.updateInventoryTransactionInfo(payload);
        message.success(res?.Message || "Cập nhật thông tin phiếu kho thành công.");

        const updatedDocDate = saved.receiptDate;
        const updatedDesc = saved.description;

        setEditingReceipt((prev) =>
          prev
            ? {
                ...prev,
                receiptDate: updatedDocDate,
                DocDate: updatedDocDate,
                description: updatedDesc,
                Description: updatedDesc,
              }
            : null
        );

        setReceipts((prev) =>
          prev.map((r) => {
            const rId = r.TransactionId ?? r.Id ?? (!isNaN(Number(r.id)) ? Number(r.id) : r.id);
            if (String(rId) === String(transactionId)) {
              return {
                ...r,
                receiptDate: updatedDocDate,
                DocDate: updatedDocDate,
                description: updatedDesc,
                Description: updatedDesc,
              };
            }
            return r;
          })
        );

        fetchReceipts(pagination.current, pagination.pageSize, searchKeyword.trim());
      } catch (err: any) {
        console.warn("Lỗi cập nhật thông tin phiếu kho:", err instanceof Error ? err.message : err);
        message.error(err?.message || "Cập nhật phiếu nhập kho thất bại!");
        throw err;
      }
    } else {
      setReceipts((prev) => [saved, ...prev]);
      message.success("Tạo mới phiếu nhập kho thành công!");
      handleCloseEditTab();
    }
  };


  // ---------------------------------------------------------------------------
  // Warehouse & Status Filter options (Tải từ API get-warehouse-list)
  // ---------------------------------------------------------------------------
  const warehouseOptions = useMemo(() => {
    const map = new Map<string | number, string>();

    // 1. Nguồn chuẩn từ API get-warehouse-list
    warehouses.forEach((w) => {
      const id = w.WarehouseId ?? w.id ?? w.Id;
      const name = w.WarehouseName || w.Name || w.warehouseName;
      if (id && name) {
        map.set(id, name);
      }
    });

    // 2. Dự phòng gom thêm từ receipts nếu có kho nào phát sinh trước đó
    receipts.forEach((r) => {
      if (r.warehouseId && r.warehouseName && !map.has(r.warehouseId)) {
        map.set(r.warehouseId, r.warehouseName);
      }
    });

    return [
      { value: "ALL", label: "Tất cả kho nhập" },
      ...Array.from(map.entries()).map(([id, name]) => ({
        value: id,
        label: name,
      })),
    ];
  }, [warehouses, receipts]);

  const statusOptions = useMemo(() => {
    const labels = Array.from(
      new Set(receipts.map(getReceiptStatusLabel).filter((label) => label !== ""))
    );
    return [
      { value: "ALL", label: t("common.allStatus") },
      ...labels.map((label) => ({ value: label, label })),
    ];
  }, [receipts, t]);

  const createdByOptions = useMemo(() => {
    const creators = Array.from(
      new Set(receipts.map(getReceiptCreatedByLabel).filter((createdBy) => createdBy !== ""))
    );
    return [
      { value: "ALL", label: t("receipt.allCreatedBy") },
      ...creators.map((createdBy) => ({ value: createdBy, label: createdBy })),
    ];
  }, [receipts, t]);

  const filteredReceipts = useMemo(() => {
    return receipts.filter((r) => {
      const matchWarehouse =
        selectedWarehouseFilter === "ALL" ||
        String(r.warehouseId) === String(selectedWarehouseFilter);

      const statusLabel = getReceiptStatusLabel(r);
      const matchStatus =
        selectedStatusFilter === "ALL" ||
        statusLabel.toLocaleLowerCase() === selectedStatusFilter.toLocaleLowerCase();

      const createdBy = getReceiptCreatedByLabel(r);
      const matchCreatedBy =
        selectedCreatedByFilter === "ALL" ||
        createdBy.toLocaleLowerCase() === selectedCreatedByFilter.toLocaleLowerCase();

      return matchWarehouse && matchStatus && matchCreatedBy;
    });
  }, [receipts, selectedWarehouseFilter, selectedStatusFilter, selectedCreatedByFilter]);

  const renderType = (type: string) => {
    switch (type) {
      case "PO":
      case "Purchase":
        return "Mua hàng (PO)";
      case "TRANSFER":
      case "Transfer":
        return "Điều chuyển";
      case "RETURN":
      case "Return":
        return "Trả lại";
      default:
        return type || "Khác";
    }
  };

  const baseColumns: (ColumnType<StockInReceipt> & { cannotHide?: boolean })[] = useMemo(
    () => [
      {
        title: t("table.stt"),
        key: "stt",
        width: 55,
        align: "center",
        fixed: "left",
        cannotHide: false,
        render: (_, __, index) =>
          (currentPage - 1) * currentPageSize + index + 1,
      },
      {
        title: t("table.receiptCode"),
        dataIndex: "DocCode",
        key: "DocCode",
        width: 190,
        fixed: "left",
        render: (val, record) => (
          <a
            onClick={() => handleOpenEdit(record)}
            title={val || record.receiptCode || "---"}
            style={{
              color: "#008f89",
              fontWeight: 600,
              cursor: "pointer",
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
            }}
          >
            {val || record.receiptCode || "---"}
          </a>
        ),
      },
      {
        title: t("table.warehouse"),
        dataIndex: "WarehouseName",
        key: "WarehouseName",
        width: 250,
        fixed: "left",
        render: (val, r) =>
          val || r.warehouseName || (r.WarehouseId ? `Kho #${r.WarehouseId}` : "---"),
      },
      {
        title: t("table.poCode"),
        dataIndex: "ReferenceNo",
        key: "ReferenceNo",
        width: 190,
        render: (val, r) => {
          const code = val || r.poCode || "";
          return (
            <span
              style={{
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                color: code ? "#1e293b" : "#94A3B8",
              }}
            >
              {code || "---"}
            </span>
          );
        },
      },
      {
        title: t("table.contractCode"),
        dataIndex: "ContractCode",
        key: "ContractCode",
        width: 220,
        render: (val, r) => {
          const code = val || r.ContractCode || "";
          return (
            <span
              style={{
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                color: code ? "#1e293b" : "#94A3B8",
              }}
            >
              {code || "---"}
            </span>
          );
        },
      },
      {
        title: t("table.receiptType"),
        dataIndex: "SubType",
        key: "SubType",
        width: 140,
        render: (val, r) => {
          const typeStr = renderType(val || r.receiptType || "");
          return (
            <span style={{ color: "#334155", fontSize: 13 }}>
              {typeStr}
            </span>
          );
        },
      },
      {
        title: t("table.vendorName"),
        dataIndex: "VenName",
        key: "VenName",
        width: 260,
        render: (val, r) =>
          val || r.VenName || r.venname || r.vendorName || "---",
      },
      {
        title: t("table.receiptDate"),
        dataIndex: "DocDate",
        key: "DocDate",
        width: 110,
        align: "center",
        render: (val, record) => {
          const d = val || record.receiptDate;
          return d ? dayjs(d).format("DD/MM/YYYY") : "---";
        },
      },
      {
        title: t("table.description"),
        dataIndex: "Description",
        key: "Description",
        width: 280,
        ellipsis: true,
        render: (val, r) => val || r.description || "---",
      },
      {
        title: t("table.status") || (language === "en" ? "Status" : "Trạng thái"),
        dataIndex: "StatusName",
        key: "StatusName",
        width: 140,
        align: "left",
        render: (_val, record) => {
          const displayLabel = getReceiptStatusLabel(record);
          const statusVal = record?.Status ?? record?.StatusCode ?? 0;
          return (
            <ApprovalBadge
              val={statusVal}
              record={record}
              customLabel={displayLabel}
            />
          );
        },
      },
      {
        title: t("table.createdBy"),
        dataIndex: "CreatedBy",
        key: "CreatedBy",
        width: 140,
        render: (val, record) => val || record.createdBy || "---",
      },
      {
        title: t("table.createdDate"),
        dataIndex: "CreatedDate",
        key: "CreatedDate",
        width: 160,
        align: "center",
        render: (val, record) => {
          const createdDate = val || record.createdDate;
          if (!createdDate) return "---";
          const parsed = dayjs(createdDate);
          return parsed.isValid() ? parsed.format("DD/MM/YYYY HH:mm") : createdDate;
        },
      },
      {
        key: "_spacer",
        title: "",
        width: undefined,
        cannotHide: true,
        render: () => null,
      },
      {
        title: "",
        key: "action",
        width: 48,
        align: "center",
        fixed: "right",
        cannotHide: true,
        render: () => null,
      },
    ],
    [currentPage, currentPageSize, t, language, handleOpenEdit]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns({
    tableKey: "warehouse_import_receipts",
    columns: baseColumns,
    allowPinning: true,
    defaultScrollX: 1350,
  });

  if (isEditTabOpen) {
    return (
      <ErpDetailContainer>
        <StockInEditTab
          open={isEditTabOpen}
          onClose={handleCloseEditTab}
          editingReceipt={editingReceipt}
          onSave={handleSaveReceipt}
          onDeleteReceipt={handleDelete}
          deleting={deletingTransactionId !== null}
          onFetchWorkflow={(item) => setSelectedWorkflowItem(item)}
          items={items}
          setItems={setItems}
          loadingItems={loadingItems}
          onUpdateEditingReceipt={handleUpdateEditingReceipt}
          onRefreshItems={() => {
            const tId =
              editingReceipt?.TransactionId ??
              editingReceipt?.Id ??
              (!isNaN(Number(editingReceipt?.id)) ? Number(editingReceipt?.id) : undefined);
            if (tId) fetchReceiptItems(tId);
          }}
        />
        <InventoryWorkflowDrawer
          open={Boolean(selectedWorkflowItem)}
          onClose={() => setSelectedWorkflowItem(null)}
          itemDetail={selectedWorkflowItem}
          onWorkflowUpdated={() => {
            const tId =
              editingReceipt?.TransactionId ??
              editingReceipt?.Id ??
              (!isNaN(Number(editingReceipt?.id)) ? Number(editingReceipt?.id) : undefined);
            if (tId) {
              fetchReceiptItems(tId);
            }
          }}
        />
      </ErpDetailContainer>
    );
  }

  // ---------------------------------------------------------------------------
  // Tab configuration
  // ---------------------------------------------------------------------------
  const tabItems = [
    {
      key: "list",
      label: (
        <Space size={6}>
          <IconList size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />
          <span>{t("receipt.tabList")}</span>
        </Space>
      ),
      children: (
        <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
          {/* Header bar */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
              flexWrap: "wrap",
              gap: 12,
              flexShrink: 0,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", flex: 1 }}>
              <Select
                showSearch
                optionFilterProp="label"
                popupMatchSelectWidth={420}
                value={selectedWarehouseFilter}
                onChange={setSelectedWarehouseFilter}
                style={{ width: 360, height: 36 }}
                options={warehouseOptions}
              />

              <Select
                value={selectedStatusFilter}
                onChange={setSelectedStatusFilter}
                style={{ width: 150, height: 36 }}
                options={statusOptions}
              />

              <Select
                showSearch
                optionFilterProp="label"
                value={selectedCreatedByFilter}
                onChange={setSelectedCreatedByFilter}
                style={{ width: 170, height: 36 }}
                options={createdByOptions}
              />

              <Input
                placeholder={t("receipt.searchPlaceholder")}
                allowClear
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                onPressEnter={() => fetchReceipts(1, pagination.pageSize, searchKeyword.trim())}
                style={{ width: 230, height: 36, borderRadius: 8, fontSize: 13.5 }}
                prefix={<IconSearch size={16} strokeWidth={1.8} style={{ color: "#94A3B8" }} />}
              />

              <Button
                icon={<IconSearch size={16} strokeWidth={1.8} />}
                onClick={() => fetchReceipts(1, pagination.pageSize, searchKeyword.trim())}
                style={{ height: 36, borderRadius: 8, borderColor: "#dce5e6", fontSize: 13.5 }}
              >
                {t("common.search")}
              </Button>

              <Button
                icon={<IconRefresh size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />}
                loading={loading}
                onClick={() => {
                  setSearchKeyword("");
                  setSelectedWarehouseFilter("ALL");
                  setSelectedStatusFilter("ALL");
                  setSelectedCreatedByFilter("ALL");
                  fetchReceipts(1, pagination.pageSize, "");
                }}
                style={{ height: 36, borderRadius: 8, borderColor: "#dce5e6", fontSize: 13.5 }}
              >
                {t("receipt.resetFilters")}
              </Button>
            </div>
          </div>

          {/* Main Table */}
          <div
            style={{
              background: "#FFFFFF",
              border: "1px solid #dce5e6",
              borderRadius: 8,
              overflow: "hidden",
              flex: 1,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
            }}
          >
            <Table
              className="stockin-main-table erp-full-table"
              tableLayout="fixed"
              bordered
              components={{ header: { cell: ResizableTitle } }}
              rowKey="id"
              size="small"
              columns={tableColumns}
              dataSource={filteredReceipts}
              loading={loading}
              pagination={{
                current: pagination.current,
                pageSize: pagination.pageSize,
                total:
                  selectedWarehouseFilter !== "ALL" ||
                  selectedStatusFilter !== "ALL" ||
                  selectedCreatedByFilter !== "ALL"
                    ? filteredReceipts.length
                    : pagination.total,
                showSizeChanger: true,
                pageSizeOptions: ["10", "20", "50", "100"],
                onChange: (page, pageSize) => {
                  fetchReceipts(page, pageSize, searchKeyword.trim());
                },
                showTotal: (total, range) => `${range[0]}–${range[1]} / ${total} ${t("receipt.receiptCount") || "phiếu"}`,
              }}
              scroll={{ x: scrollX, y: "100%" }}
              onRow={(record) => ({
                onDoubleClick: () => handleOpenEdit(record),
                style: { cursor: "pointer" },
              })}
            />
          </div>
        </div>
      ),
    },
    {
      key: "reconcile",
      label: (
        <Space size={6}>
          <IconScale size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />
          <span>{t("receipt.reconcilePO")}</span>
        </Space>
      ),
      children:
        activeTabKey === "reconcile" || hasLoadedReconcileTab ? (
          <PendingPoReconcileTab
            warehouseOptions={warehouseOptions}
            onReceiptCreated={handleReceiptCreated}
          />
        ) : null,
    },
  ];

  return (
    <ErpPageContainer>
      {/* Scoped CSS for stockin main table and tabs */}
      <style jsx global>{`
        .stockin-flat-tabs {
          flex: 1 !important;
          min-height: 0 !important;
          display: flex !important;
          flex-direction: column !important;
        }
        .stockin-flat-tabs > .ant-tabs-nav {
          flex-shrink: 0 !important;
          margin-bottom: 12px !important;
        }
        .stockin-flat-tabs > .ant-tabs-nav::before {
          border-bottom: 1px solid #dce5e6 !important;
        }
        .stockin-flat-tabs > .ant-tabs-content-holder {
          flex: 1 !important;
          min-height: 0 !important;
          display: flex !important;
          flex-direction: column !important;
        }
        .stockin-flat-tabs > .ant-tabs-content-holder > .ant-tabs-content {
          flex: 1 !important;
          min-height: 0 !important;
          height: 100% !important;
          display: flex !important;
          flex-direction: column !important;
        }
        .stockin-flat-tabs > .ant-tabs-content-holder > .ant-tabs-content > .ant-tabs-tabpane-active {
          flex: 1 !important;
          min-height: 0 !important;
          display: flex !important;
          flex-direction: column !important;
        }
        .stockin-flat-tabs .ant-tabs-tab {
          padding: 6px 14px 10px 14px !important;
          font-size: 13.5px !important;
          font-weight: 500 !important;
          color: #64748b !important;
        }
        .stockin-flat-tabs .ant-tabs-tab-active .ant-tabs-tab-btn {
          color: #008f89 !important;
          font-weight: 600 !important;
        }
        .stockin-flat-tabs .ant-tabs-ink-bar {
          background-color: #008f89 !important;
          height: 2px !important;
        }
      `}</style>

      <Tabs
        className="stockin-flat-tabs"
        activeKey={activeTabKey}
        onChange={(key) => {
          setActiveTabKey(key);
          if (key === "reconcile") {
            setHasLoadedReconcileTab(true);
          }
        }}
        items={tabItems}
      />
    </ErpPageContainer>
  );
}
