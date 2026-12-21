"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Table,
  Button,
  Input,
  InputNumber,
  Select,
  Checkbox,
  Tooltip,
  Space,
  Typography,
  App,
} from "antd";
import type { ColumnType } from "antd/es/table";
import {
  SearchOutlined,
  ReloadOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { extractApiList, extractTotalRows } from "@/lib/api-client";
import { warehouseApi } from "../../api";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import { useTranslation } from "@/locales/LanguageContext";

export interface PendingPoItem {
  RowNum?: number;
  WarehouseId?: number;
  WarehouseCode?: string;
  WarehouseName?: string;
  ContractId?: number;
  ContractCode?: string;
  ContractDate?: string;
  SubconOf?: number;
  SubconCode?: string;
  ClientID?: number;
  ClientName?: string;
  VenCode?: string;
  SourceSubmissionId?: number;
  MaterialId?: number;
  ItemCode?: string;
  ItemName?: string;
  UomCode?: string;
  UnitPrice?: number;
  TaxRate?: number;
  PO_Qnty?: number;
  Total_Received_Qnty?: number;
  Remaining_Qnty?: number;
  Suggested_Qnty?: number;
  Remarks?: string;
  Orgcode?: string;
  OrgCode?: string;
  OrgName?: string;
  Orgname?: string;
  WBS?: string;
  [key: string]: any;
}

interface PendingPoReconcileTabProps {
  warehouseOptions?: Array<{ value: string | number; label: string }>;
  onReceiptCreated?: (transaction: any, sourceItem?: PendingPoItem) => void;
}

export const getPendingPoRowKey = (record: PendingPoItem): string => {
  return String(
    record.SourceSubmissionId ??
      `${record.ContractId}_${record.MaterialId}_${record.RowNum}`
  );
};

export default function PendingPoReconcileTab({
  warehouseOptions = [],
  onReceiptCreated,
}: PendingPoReconcileTabProps) {
  const { t, language } = useTranslation();
  const { message } = App.useApp();
  const isEn = language === "en";

  const [items, setItems] = useState<PendingPoItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [creatingReceipt, setCreatingReceipt] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [selectedWarehouseFilter, setSelectedWarehouseFilter] = useState<string | number>("ALL");
  const [selectedPoFilter, setSelectedPoFilter] = useState<string>("ALL");
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
    total: 0,
  });
  const currentPage = pagination.current;
  const currentPageSize = pagination.pageSize;

  // Checkbox lựa chọn 1 hoặc nhiều dòng
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const pendingRequestIdRef = useRef(0);

  // Tự động tải danh mục kho từ API nếu parent chưa truyền danh sách
  const [internalWarehouses, setInternalWarehouses] = useState<Array<{ value: string | number; label: string }>>([]);

  useEffect(() => {
    if (warehouseOptions.filter((w) => w.value !== "ALL").length === 0) {
      warehouseApi
        .getWarehouseList({ PageNum: 1, PageSize: 100 })
        .then((data) => {
          const list = extractApiList<any>(data);
          if (list && list.length > 0) {
            setInternalWarehouses(
              list.map((w: any) => ({
                value: w.WarehouseId ?? w.id ?? w.Id,
                label: w.WarehouseName || w.Name || w.warehouseName || (isEn ? `Warehouse #${w.WarehouseId}` : `Kho #${w.WarehouseId}`),
              }))
            );
          }
        })
        .catch((err) => console.warn("Lỗi tải danh mục kho:", err instanceof Error ? err.message : err));
    }
  }, [warehouseOptions, isEn]);

  const effectiveWarehouseOptions = useMemo(() => {
    const allLabel = t.receipt?.allWarehouses || (isEn ? "All Warehouses" : "Tất cả kho nhập");
    const fromProps = warehouseOptions.filter((w) => w.value !== "ALL");
    if (fromProps.length > 0) {
      return [
        { value: "ALL", label: allLabel },
        ...fromProps,
      ];
    }
    return [
      { value: "ALL", label: allLabel },
      ...internalWarehouses,
    ];
  }, [warehouseOptions, internalWarehouses, t.receipt, isEn]);

  // ---------------------------------------------------------------------------
  // Load data from API: api/get-pendinginventory-po
  // ---------------------------------------------------------------------------
  const fetchPendingItems = useCallback(
    async (
      page: number,
      pageSize: number,
      whFilter: string | number,
      search: string
    ) => {
      const requestId = ++pendingRequestIdRef.current;
      setLoading(true);
      try {
        const whId =
          whFilter && whFilter !== "ALL"
            ? !isNaN(Number(whFilter))
              ? Number(whFilter)
              : whFilter
            : null;

        const data = await warehouseApi.getPendingInventoryPo({
          WSId: "",
          WarehouseId: whId,
          ContractId: null,
          SearchKey: search ? search.trim() : "",
          PageNum: page,
          PageSize: pageSize,
        });

        if (requestId !== pendingRequestIdRef.current) return;

        const rawList = extractApiList<PendingPoItem>(data);
        const list = rawList.map((item) => ({
          ...item,
          Suggested_Qnty:
            item.Suggested_Qnty !== undefined && item.Suggested_Qnty !== null
              ? Number(item.Suggested_Qnty)
              : Number(item.Remaining_Qnty ?? 0),
          Remarks: item.Remarks || "",
        }));

        setItems(list);
        const total = extractTotalRows(data, list.length);
        setPagination({
          current: Number(data?.PageNum || page),
          pageSize: Number(data?.PageSize || pageSize),
          total,
        });
      } catch (err: any) {
        if (requestId !== pendingRequestIdRef.current) return;
        console.warn("Lỗi tải danh sách đối chiếu đơn hàng:", err instanceof Error ? err.message : err);
        message.error(err?.message || (isEn ? "Failed to load reconcile PO items" : "Không thể tải danh sách đối chiếu đơn hàng"));
        setItems([]);
      } finally {
        if (requestId === pendingRequestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [isEn, message]
  );

  useEffect(() => {
    fetchPendingItems(1, 20, "ALL", "");
    return () => {
      pendingRequestIdRef.current += 1;
    };
  }, [fetchPendingItems]);

  const handleSearch = () => {
    setSelectedRowKeys([]);
    setSelectedPoFilter("ALL");
    fetchPendingItems(1, pagination.pageSize, selectedWarehouseFilter, searchKeyword);
  };

  const handleWarehouseChange = (val: string | number) => {
    setSelectedRowKeys([]);
    setSelectedPoFilter("ALL");
    setSelectedWarehouseFilter(val);
    fetchPendingItems(1, pagination.pageSize, val, searchKeyword);
  };

  const handleRefresh = () => {
    setSearchKeyword("");
    setSelectedWarehouseFilter("ALL");
    setSelectedPoFilter("ALL");
    setSelectedRowKeys([]);
    fetchPendingItems(1, pagination.pageSize, "ALL", "");
  };

  // Cập nhật giá trị số lượng gợi ý nhập (ràng buộc <= SL còn lại)
  const handleSuggestedQntyChange = useCallback((key: string, val: number | null) => {
    const targetItem = items.find((item) => getPendingPoRowKey(item) === key);
    const remaining = Math.max(0, Number(targetItem?.Remaining_Qnty ?? 0));
    let nextVal = val !== null && val !== undefined ? Number(val) : 0;
    if (nextVal < 0) nextVal = 0;
    if (targetItem && nextVal > remaining) {
      message.warning(
        isEn
          ? `Receipt quantity (${nextVal}) cannot exceed remaining quantity (${remaining})!`
          : `Số lượng nhập (${nextVal}) không được vượt quá số lượng còn lại (${remaining})!`
      );
      nextVal = remaining;
    }

    setItems((prev) =>
      prev.map((item) => {
        if (getPendingPoRowKey(item) === key) {
          return {
            ...item,
            Suggested_Qnty: nextVal,
          };
        }
        return item;
      })
    );
  }, [items, isEn, message]);

  // Cập nhật giá trị ghi chú
  const handleRemarksChange = useCallback((key: string, val: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (getPendingPoRowKey(item) === key) {
          return {
            ...item,
            Remarks: val,
          };
        }
        return item;
      })
    );
  }, []);

  // ---------------------------------------------------------------------------
  // Bấm nút "Tạo Phiếu Nhập" gọi POST api/create-inventory-receipt
  // ---------------------------------------------------------------------------
  const handleBatchCreateReceipt = async () => {
    if (selectedRowKeys.length === 0) {
      message.warning(t.receipt?.selectAtLeastOneItem || (isEn ? "Please select at least 1 item to create a receipt!" : "Vui lòng chọn ít nhất 1 dòng vật tư để tạo phiếu nhập!"));
      return;
    }

    const selectedItems = items.filter((item) =>
      selectedRowKeys.includes(getPendingPoRowKey(item))
    );

    if (selectedItems.length === 0) {
      message.warning(isEn ? "No selected items found!" : "Không tìm thấy dữ liệu dòng vật tư được chọn!");
      return;
    }

    // 1. Kiểm tra nếu chọn các dòng thuộc các PO khác nhau
    const uniquePos = Array.from(
      new Set(selectedItems.map((i) => i.ContractCode || i.ContractId).filter(Boolean))
    );
    if (uniquePos.length > 1) {
      message.warning(
        isEn
          ? `You are selecting items from ${uniquePos.length} different purchase orders (${uniquePos.join(", ")}). Please select items from the same PO to create a receipt.`
          : `Bạn đang chọn vật tư từ ${uniquePos.length} đơn hàng khác nhau (${uniquePos.join(
              ", "
            )}). Vui lòng chỉ chọn các dòng trong cùng 1 đơn hàng PO để tạo phiếu nhập.`
      );
      return;
    }

    // 2. Kiểm tra số lượng nhập > 0 và <= SL còn lại
    const invalidQtyItem = selectedItems.find(
      (i) => i.Suggested_Qnty === undefined || i.Suggested_Qnty === null || Number(i.Suggested_Qnty) <= 0
    );
    if (invalidQtyItem) {
      message.warning(
        isEn
          ? `Receipt quantity of item "${invalidQtyItem.ItemName || invalidQtyItem.ItemCode}" must be greater than 0!`
          : `Số lượng nhập của vật tư "${invalidQtyItem.ItemName || invalidQtyItem.ItemCode}" phải lớn hơn 0!`
      );
      return;
    }

    const exceededQtyItem = selectedItems.find(
      (i) => Number(i.Suggested_Qnty || 0) > Math.max(0, Number(i.Remaining_Qnty ?? 0))
    );
    if (exceededQtyItem) {
      const remaining = Math.max(0, Number(exceededQtyItem.Remaining_Qnty ?? 0));
      message.warning(
        isEn
          ? `Receipt quantity of item "${exceededQtyItem.ItemName || exceededQtyItem.ItemCode}" cannot exceed remaining quantity (${remaining})!`
          : `Số lượng nhập của vật tư "${exceededQtyItem.ItemName || exceededQtyItem.ItemCode}" không được vượt quá số lượng còn lại (${remaining})!`
      );
      return;
    }

    // 2.1 Kiểm tra Orgcode bắt buộc nhập, không được để trống / null
    const missingOrgItem = selectedItems.find(
      (i) => !(i.Orgcode || i.OrgCode || i.WBS || i.Wbs || "").trim()
    );
    if (missingOrgItem) {
      message.warning(
        isEn
          ? `Item "${missingOrgItem.ItemName || missingOrgItem.ItemCode}" is missing Orgcode. Orgcode is required, cannot be empty!`
          : `Vật tư "${missingOrgItem.ItemName || missingOrgItem.ItemCode}" chưa có Orgcode. Orgcode là bắt buộc, không được để trống!`
      );
      return;
    }

    const first = selectedItems[0];
    const contractId = first.ContractId;
    if (!contractId) {
      message.error(isEn ? "ContractId not found for selected purchase order!" : "Không tìm thấy ContractId của đơn hàng đã chọn!");
      return;
    }

    // 3. Chuẩn bị payload Items theo đúng định dạng API yêu cầu
    const payloadItems = selectedItems.map((item) => ({
      MaterialId: item.MaterialId ?? 0,
      SourceSubmissionId: item.SourceSubmissionId ?? 0,
      SubmissionName: item.ItemName || item.SubmissionName || "",
      Qnty: Number(item.Suggested_Qnty),
      Orgcode: item.Orgcode || item.OrgCode || item.WBS || item.Wbs || "",
      Orgname: item.Orgname || item.OrgName || item.BudgetDescription || "",
      OrgName: item.Orgname || item.OrgName || item.BudgetDescription || "",
      Remarks: (item.Remarks || "").trim() || (isEn ? "Receipt from PO" : "Nhập kho theo PO"),
    }));

    setCreatingReceipt(true);
    try {
      const res = await warehouseApi.createInventoryReceiptFromPoItems({
        ContractId: contractId,
        WSId: "",
        Items: payloadItems,
      });

      message.success(
        res?.Message ||
          (isEn
            ? `Successfully created goods receipt from selected items of PO ${first.ContractCode || contractId}!`
            : `Đã tạo thành công phiếu nhập kho từ các vật tư được chọn của đơn hàng ${first.ContractCode || contractId}!`)
      );

      // Xóa các dòng đã chọn
      setSelectedRowKeys([]);

      // Tải lại danh sách đối chiếu để cập nhật số lượng còn lại
      fetchPendingItems(pagination.current, pagination.pageSize, selectedWarehouseFilter, searchKeyword);

      // Thông báo cho component cha cập nhật danh sách phiếu nhập
      const newTransaction = res?.Data?.Transactions?.[0] || res?.Data;
      onReceiptCreated?.(newTransaction, first);
    } catch (err: any) {
      console.warn("Lỗi tạo phiếu nhập kho từ đơn hàng PO:", err instanceof Error ? err.message : err);
      message.error(err?.message || (isEn ? "Failed to create goods receipt!" : "Tạo phiếu nhập kho thất bại!"));
    } finally {
      setCreatingReceipt(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Lọc nhanh theo PO & khóa chọn theo cùng 1 PO
  // ---------------------------------------------------------------------------
  const poOptions = useMemo(() => {
    const map = new Map<string, string>();
    items.forEach((it) => {
      const poKey = String(it.ContractId ?? it.ContractCode ?? "");
      if (poKey && !map.has(poKey)) {
        map.set(poKey, it.ContractCode || `PO #${poKey}`);
      }
    });
    return [
      { value: "ALL", label: isEn ? "All Purchase Orders" : "Tất cả đơn hàng PO" },
      ...Array.from(map.entries()).map(([val, label]) => ({ value: val, label })),
    ];
  }, [items, isEn]);

  const displayedItems = useMemo(() => {
    if (selectedPoFilter === "ALL") return items;
    return items.filter((it) => String(it.ContractId ?? it.ContractCode ?? "") === selectedPoFilter);
  }, [items, selectedPoFilter]);

  const lockedPoKey = useMemo(() => {
    if (selectedRowKeys.length === 0) return null;
    const firstSelected = items.find((it) => selectedRowKeys.includes(getPendingPoRowKey(it)));
    if (!firstSelected) return null;
    return String(firstSelected.ContractId ?? firstSelected.ContractCode ?? "");
  }, [items, selectedRowKeys]);

  const displayedUniquePoCount = useMemo(() => {
    return new Set(
      displayedItems.map((it) => String(it.ContractId ?? it.ContractCode ?? "")).filter(Boolean)
    ).size;
  }, [displayedItems]);

  const eligibleForSelectAll = useMemo(() => {
    if (lockedPoKey) {
      return displayedItems.filter(
        (it) => String(it.ContractId ?? it.ContractCode ?? "") === lockedPoKey
      );
    }
    if (displayedUniquePoCount <= 1) return displayedItems;
    return [];
  }, [displayedItems, lockedPoKey, displayedUniquePoCount]);

  const isAllCurrentPageSelected = useMemo(() => {
    if (eligibleForSelectAll.length === 0) return false;
    return eligibleForSelectAll.every((item) => selectedRowKeys.includes(getPendingPoRowKey(item)));
  }, [eligibleForSelectAll, selectedRowKeys]);

  const isSomeCurrentPageSelected = useMemo(() => {
    return (
      eligibleForSelectAll.some((item) => selectedRowKeys.includes(getPendingPoRowKey(item))) &&
      !isAllCurrentPageSelected
    );
  }, [eligibleForSelectAll, selectedRowKeys, isAllCurrentPageSelected]);

  const handleToggleSelectAll = useCallback((checked: boolean) => {
    const targetKeys = eligibleForSelectAll.map(getPendingPoRowKey);
    if (checked) {
      setSelectedRowKeys((prev) => Array.from(new Set([...prev, ...targetKeys])));
    } else {
      setSelectedRowKeys((prev) => prev.filter((k) => !targetKeys.includes(String(k))));
    }
  }, [eligibleForSelectAll]);

  // ---------------------------------------------------------------------------
  // Table Columns Definition
  // ---------------------------------------------------------------------------
  const rawColumns: (ColumnType<PendingPoItem> & { cannotHide?: boolean })[] = useMemo(
    () => [
      {
        title: (
          <Tooltip
            title={
              !lockedPoKey && displayedUniquePoCount > 1
                ? isEn
                  ? "Filter by 1 PO or select 1 row first to select all rows of that PO"
                  : "Lọc theo 1 đơn hàng PO hoặc chọn 1 dòng trước để chọn tất cả dòng của PO đó"
                : ""
            }
          >
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center" }}>
              <Checkbox
                disabled={!lockedPoKey && displayedUniquePoCount > 1}
                checked={isAllCurrentPageSelected}
                indeterminate={isSomeCurrentPageSelected}
                onChange={(e) => handleToggleSelectAll(e.target.checked)}
              />
            </div>
          </Tooltip>
        ),
        key: "selection",
        width: 44,
        align: "center" as const,
        fixed: "left" as const,
        cannotHide: true,
        render: (_val: any, record: PendingPoItem) => {
          const key = getPendingPoRowKey(record);
          const isSelected = selectedRowKeys.includes(key);
          const rowPoKey = String(record.ContractId ?? record.ContractCode ?? "");
          const isOtherPo = Boolean(lockedPoKey && rowPoKey !== lockedPoKey);
          const checkbox = (
            <Checkbox
              checked={isSelected}
              disabled={isOtherPo}
              onChange={(e) => {
                const checked = e.target.checked;
                setSelectedRowKeys((prev) =>
                  checked ? [...prev, key] : prev.filter((k) => k !== key)
                );
              }}
            />
          );
          if (isOtherPo) {
            return (
              <Tooltip
                title={
                  isEn
                    ? "Only items from the same PO can be selected together"
                    : "Chỉ được chọn các dòng thuộc cùng 1 đơn hàng PO"
                }
              >
                <span>{checkbox}</span>
              </Tooltip>
            );
          }
          return checkbox;
        },
      },
      {
        title: t.table?.stt || (isEn ? "No." : "STT"),
        key: "stt",
        width: 50,
        align: "center",
        cannotHide: true,
        render: (_val, record, index) =>
          record.RowNum ?? (currentPage - 1) * currentPageSize + index + 1,
      },
      {
        title: t.table?.warehouse || (isEn ? "Warehouse" : "Kho nhập"),
        dataIndex: "WarehouseName",
        key: "WarehouseName",
        width: 190,
        render: (text: string, record) => (
          <div>
            <div style={{ color: "#123443" }}>{text || "---"}</div>
            {record.WarehouseCode && (
              <div style={{ fontSize: 11, color: "#718894", fontFamily: "monospace" }}>
                {record.WarehouseCode}
              </div>
            )}
          </div>
        ),
      },
      {
        title: t.receipt?.colPoNo || (isEn ? "PO No." : "Số đơn hàng PO"),
        dataIndex: "ContractCode",
        key: "ContractCode",
        width: 170,
        render: (text: string, record) => (
          <div>
            <div style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace", color: "#1e293b" }}>
              {text || "---"}
            </div>
            {record.ContractDate && (
              <div style={{ fontSize: 11, color: "#718894" }}>
                {dayjs(record.ContractDate).format("DD/MM/YYYY")}
              </div>
            )}
          </div>
        ),
      },
      {
        title: t.receipt?.colVendorContract || (isEn ? "Vendor Contract" : "HĐ NCC"),
        dataIndex: "SubconCode",
        key: "SubconCode",
        width: 200,
        render: (text: string, record) => (
          <div>
            <div style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace", color: "#1e293b" }}>
              {text || "---"}
            </div>
            {record.ClientName && (
              <div style={{ fontSize: 11, color: "#718894" }}>
                {record.ClientName}
              </div>
            )}
          </div>
        ),
      },
      {
        title: "OrgName",
        dataIndex: "OrgName",
        key: "OrgName",
        width: 280,
        render: (val: any, record: PendingPoItem) => {
          const raw = String(
            record.Orgcode || record.OrgCode || record.WBS || record.Wbs || ""
          ).trim();
          const orgCode = raw.includes(" - ") ? raw.split(" - ")[0].trim() : raw;
          let orgName = val || record.OrgName || record.Orgname || record.BudgetDescription || "";
          if (!orgName && raw.includes(" - ")) {
            orgName = raw.split(" - ").slice(1).join(" - ").trim();
          }
          return (
            <div title={orgName || undefined}>
              <div style={{ color: orgName ? "#123443" : "#94A3B8", fontSize: 12.5 }}>
                {orgName || "---"}
              </div>
              <div
                style={{
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                  color: orgCode ? "#1e293b" : "#94A3B8",
                  fontSize: 11,
                  marginTop: 2,
                }}
              >
                {orgCode || "---"}
              </div>
            </div>
          );
        },
      },
      {
        title: t.table?.itemName || (isEn ? "Item Name" : "Tên vật tư"),
        dataIndex: "ItemName",
        key: "ItemName",
        width: 375,
        render: (text: string, record: PendingPoItem) => {
          const itemName = text || record.Description || "";
          const itemCode = record.ItemCode || record.SystemCode || record.MaterialId || "";
          return (
            <div title={itemName || undefined}>
              <div style={{ color: itemName ? "#123443" : "#94A3B8", fontSize: 12.5 }}>
                {itemName || "---"}
              </div>
              <div
                style={{
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                  color: itemCode ? "#1e293b" : "#94A3B8",
                  fontSize: 11,
                  marginTop: 2,
                }}
              >
                {itemCode || "---"}
              </div>
            </div>
          );
        },
      },
      {
        title: t.table?.unit || (isEn ? "Unit" : "ĐVT"),
        dataIndex: "UomCode",
        key: "UomCode",
        width: 65,
        align: "center",
        render: (text: string) => text || "---",
      },
      {
        title: t.receipt?.colOrderQty || (isEn ? "Order Qty" : "SL đơn hàng"),
        dataIndex: "PO_Qnty",
        key: "PO_Qnty",
        width: 105,
        align: "right",
        render: (val: any) =>
          Number(val || 0).toLocaleString(isEn ? "en-US" : "vi-VN", { maximumFractionDigits: 2 }),
      },
      {
        title: t.receipt?.colReceivedQty || (isEn ? "Received Qty" : "SL Nhập kho"),
        dataIndex: "Total_Received_Qnty",
        key: "Total_Received_Qnty",
        width: 105,
        align: "right",
        render: (val: any) =>
          Number(val || 0).toLocaleString(isEn ? "en-US" : "vi-VN", { maximumFractionDigits: 2 }),
      },
      {
        title: t.receipt?.colRemainingQty || (isEn ? "Remaining Qty" : "SL còn lại"),
        dataIndex: "Remaining_Qnty",
        key: "Remaining_Qnty",
        width: 105,
        align: "right",
        render: (val: any) =>
          Number(val || 0).toLocaleString(isEn ? "en-US" : "vi-VN", { maximumFractionDigits: 2 }),
      },
      {
        title: t.receipt?.colReceiptQty || (isEn ? "Receipt Qty" : "SL Nhập"),
        dataIndex: "Suggested_Qnty",
        key: "Suggested_Qnty",
        width: 120,
        align: "right",
        render: (val: any, record: PendingPoItem) => {
          const key = getPendingPoRowKey(record);
          return (
            <InputNumber
              size="small"
              min={0}
              max={Math.max(0, Number(record.Remaining_Qnty ?? 0))}
              value={val}
              onChange={(newVal) => handleSuggestedQntyChange(key, newVal)}
              style={{ width: "100%" }}
              precision={2}
              step={1}
              formatter={(value) => {
                if (value === undefined || value === null || value === "") return "";
                const parts = `${value}`.split(".");
                parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
                return parts.join(".");
              }}
              parser={(value) => (value ? value.replace(/,/g, "") : "")}
            />
          );
        },
      },
      {
        title: t.table?.remarks || (isEn ? "Remarks" : "Ghi chú"),
        dataIndex: "Remarks",
        key: "Remarks",
        width: 180,
        render: (val: string, record: PendingPoItem) => {
          const key = getPendingPoRowKey(record);
          return (
            <Input
              placeholder={t.receipt?.receiptNotePlaceholder || (isEn ? "Receipt note..." : "Ghi chú nhập...")}
              value={val || ""}
              onChange={(e) => handleRemarksChange(key, e.target.value)}
              size="small"
              style={{ borderRadius: 4 }}
            />
          );
        },
      },
    ],
    [
      selectedRowKeys,
      lockedPoKey,
      displayedUniquePoCount,
      isAllCurrentPageSelected,
      isSomeCurrentPageSelected,
      t,
      isEn,
      currentPage,
      currentPageSize,
      handleSuggestedQntyChange,
      handleRemarksChange,
      handleToggleSelectAll,
    ]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns<PendingPoItem>({
    tableKey: "warehouse_pending_po_table_v10",
    columns: rawColumns,
    defaultScrollX: 1950,
  });

  const summaryTotals = useMemo(() => {
    return displayedItems.reduce(
      (acc, it) => ({
        po: acc.po + Number(it.PO_Qnty || 0),
        received: acc.received + Number(it.Total_Received_Qnty || 0),
        remaining: acc.remaining + Number(it.Remaining_Qnty || 0),
        suggested: acc.suggested + Number(it.Suggested_Qnty || 0),
      }),
      { po: 0, received: 0, remaining: 0, suggested: 0 }
    );
  }, [displayedItems]);

  return (
    <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <style>{`
        .pending-po-table .ant-input-number-input {
          text-align: right !important;
        }
      `}</style>
      {/* Toolbar: Bộ lọc bên trái, Thao tác tạo phiếu bên phải */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
          gap: 12,
          flexShrink: 0,
        }}
      >
        {/* Cụm bộ lọc bên trái */}
        <Space size={10} wrap align="center" style={{ flex: 1 }}>
          <Select
            showSearch
            optionFilterProp="label"
            popupMatchSelectWidth={420}
            value={selectedWarehouseFilter}
            onChange={handleWarehouseChange}
            style={{ width: 340, height: 36 }}
            options={effectiveWarehouseOptions}
          />

          <Select
            showSearch
            optionFilterProp="label"
            value={selectedPoFilter}
            onChange={(val) => {
              setSelectedPoFilter(val);
              setSelectedRowKeys([]);
            }}
            style={{ width: 200, height: 36 }}
            options={poOptions}
          />

          <Input
            placeholder={t.receipt?.searchReconcilePlaceholder || (isEn ? "Search PO, item code, item name, vendor..." : "Tìm mã PO, mã VT, tên VT, nhà cung cấp...")}
            allowClear
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            onPressEnter={handleSearch}
            style={{ width: 240, height: 36, borderRadius: 8, fontSize: 13.5 }}
            prefix={<SearchOutlined style={{ color: "#bfbfbf" }} />}
          />

          <Button
            icon={<SearchOutlined />}
            onClick={handleSearch}
            style={{ height: 36, borderRadius: 8, borderColor: "#dce5e6", fontSize: 13.5 }}
          >
            {t.common?.search || (isEn ? "Search" : "Tìm kiếm")}
          </Button>

          <Button
            icon={<ReloadOutlined style={{ color: "#008f89" }} />}
            onClick={handleRefresh}
            loading={loading}
            style={{ height: 36, borderRadius: 8, borderColor: "#dce5e6", fontSize: 13.5, color: "#334155" }}
          >
            {t.common?.refresh || (isEn ? "Refresh" : "Làm mới")}
          </Button>
        </Space>

        {/* Cụm thao tác đưa sang sát mép bên phải */}
        <Space size={10} align="center">
          {/* Nút Tạo Phiếu Nhập gọi POST api/create-inventory-receipt */}
          <Button
            type="primary"
            icon={<PlusOutlined />}
            style={{
              ...(selectedRowKeys.length > 0
                ? {
                    background: "#008f89",
                    borderColor: "#008f89",
                    color: "#FFFFFF",
                    boxShadow: "0 2px 4px rgba(0, 143, 137, 0.2)",
                  }
                : {}),
              height: 36,
              borderRadius: 8,
              fontSize: 13.5,
              fontWeight: 500,
            }}
            disabled={selectedRowKeys.length === 0}
            loading={creatingReceipt}
            onClick={handleBatchCreateReceipt}
          >
            {t.receipt?.createReceiptFromPo || (isEn ? "Create Goods Receipt" : "Tạo Phiếu Nhập")}{" "}
            {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ""}
          </Button>
        </Space>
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
          className="pending-po-table stockin-main-table erp-full-table"
          tableLayout="fixed"
          bordered
          components={{ header: { cell: ResizableTitle } }}
          rowKey={getPendingPoRowKey}
          size="small"
          columns={tableColumns}
          dataSource={displayedItems}
          loading={loading}
          summary={() => {
            if (displayedItems.length === 0) return null;
            const summaryKeys = new Set([
              "PO_Qnty",
              "Total_Received_Qnty",
              "Remaining_Qnty",
              "Suggested_Qnty",
            ]);
            const firstIdx = tableColumns.findIndex((c: any) =>
              summaryKeys.has(String(c.key ?? c.dataIndex ?? ""))
            );
            const leadingSpan = firstIdx > 0 ? firstIdx : 1;
            const remaining = tableColumns.slice(leadingSpan);
            const numLocale = isEn ? "en-US" : "vi-VN";
            return (
              <Table.Summary fixed>
                <Table.Summary.Row style={{ background: "#f7fbfa", fontWeight: 700 }}>
                  <Table.Summary.Cell index={0} colSpan={leadingSpan} align="left">
                    <Typography.Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                      {isEn ? "Σ Total" : "Σ Tổng cộng"}
                    </Typography.Text>
                  </Table.Summary.Cell>
                  {remaining.map((col: any, idx: number) => {
                    const index = leadingSpan + idx;
                    const key = String(col.key ?? col.dataIndex ?? index);
                    const fixedProps = col.fixed ? { fixed: col.fixed } : {};
                    if (key === "PO_Qnty") {
                      return (
                        <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                          <Typography.Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                            {summaryTotals.po.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                          </Typography.Text>
                        </Table.Summary.Cell>
                      );
                    }
                    if (key === "Total_Received_Qnty") {
                      return (
                        <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                          <Typography.Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                            {summaryTotals.received.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                          </Typography.Text>
                        </Table.Summary.Cell>
                      );
                    }
                    if (key === "Remaining_Qnty") {
                      return (
                        <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                          <Typography.Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                            {summaryTotals.remaining.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                          </Typography.Text>
                        </Table.Summary.Cell>
                      );
                    }
                    if (key === "Suggested_Qnty") {
                      return (
                        <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                          <Typography.Text strong style={{ color: "#008f89", fontSize: 12.5 }}>
                            {summaryTotals.suggested.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                          </Typography.Text>
                        </Table.Summary.Cell>
                      );
                    }
                    return <Table.Summary.Cell key={key} index={index} {...fixedProps} />;
                  })}
                </Table.Summary.Row>
              </Table.Summary>
            );
          }}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: selectedPoFilter !== "ALL" ? displayedItems.length : pagination.total,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50", "100"],
            onChange: (page, pageSize) => {
              setSelectedRowKeys([]);
              fetchPendingItems(page, pageSize, selectedWarehouseFilter, searchKeyword);
            },
            showTotal: (total, range) => `${range[0]}–${range[1]} / ${total} ${isEn ? "items" : "dòng vật tư"}`,
          }}
          scroll={{ x: scrollX, y: "100%" }}
        />
      </div>
    </div>
  );
}
