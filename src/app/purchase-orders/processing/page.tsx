"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Table,
  Input,
  InputNumber,
  Button,
  Space,
  Select,
  Checkbox,
  Tooltip,
  Modal,
  App,
} from "antd";
import type { ColumnType } from "antd/es/table";
import { IconBan, IconSearch, IconRefresh, IconCircleX } from "@tabler/icons-react";
import dayjs from "dayjs";
import { ErpPageContainer } from "@/components/layout/ErpPageContainer";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import { extractApiList, extractTotalRows } from "@/lib/api-client";
import { warehouseApi } from "@/app/warehouse/api";
import { purchaseOrdersApi } from "@/app/purchase-orders/api";
import { useTranslation } from "@/locales/LanguageContext";

interface PendingPoCancelItem {
  RowNum?: number;
  ContractId?: number;
  ContractCode?: string;
  ContractDate?: string;
  SubconOf?: number;
  SubconCode?: string;
  ClientId?: number;
  ClientName?: string;
  WarehouseId?: number;
  WarehouseCode?: string;
  WarehouseName?: string;
  SubmissionId?: number;
  SourceSubmissionId?: number;
  MaterialId?: number;
  ItemCode?: string;
  ItemName?: string;
  UomCode?: string;
  UnitPrice?: number;
  TaxRate?: number;
  PO_Qnty?: number;
  Total_Received_Qnty?: number;
  CancelledQnty?: number;
  Remaining_Qnty?: number;
  Orgcode?: string;
  OrgCode?: string;
  OrgName?: string;
  Orgname?: string;
  BudgetDescription?: string;
  WBS?: string;
  Wbs?: string;
  Cancel_Qnty?: number;
  CancelReason?: string;
}

const getPoRowKey = (record: PendingPoCancelItem): string => {
  return `${record.ContractId || "po"}_${record.SourceSubmissionId || record.SubmissionId || "sub"}_${record.MaterialId || record.ItemCode || record.RowNum || ""}`;
};

export default function OrderProcessingPage() {
  const { message } = App.useApp();
  const { t, language } = useTranslation();
  const isEn = language === "en";

  const [items, setItems] = useState<PendingPoCancelItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [selectedWarehouseFilter, setSelectedWarehouseFilter] = useState<string | number>("ALL");
  const [warehouseOptions, setWarehouseOptions] = useState<{ value: string | number; label: string }[]>([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
    total: 0,
  });
  const currentPage = pagination.current;
  const pageSize = pagination.pageSize;

  // Modal xác nhận hủy gọi API POST api/cancel-purchaserorder-item
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [commonCancelReason, setCommonCancelReason] = useState("");
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  const pendingRequestIdRef = useRef(0);

  // Tải danh mục kho từ API
  useEffect(() => {
    let mounted = true;
    warehouseApi
      .getWarehouseList({ PageSize: 200 })
      .then((data) => {
        if (!mounted) return;
        const list = extractApiList<any>(data);
        const mapped = list
          .map((w: any) => ({
            value: w.WarehouseId ?? w.Id ?? w.id,
            label: w.WarehouseName || w.Name || w.name || "",
          }))
          .filter((o: any) => o.value !== undefined && o.value !== null && o.label);
        setWarehouseOptions(mapped);
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  const effectiveWarehouseOptions = useMemo(() => {
    const allLabel = t.receipt?.allWarehouses || (isEn ? "All Warehouses" : "Tất cả kho nhập");
    return [{ value: "ALL", label: allLabel }, ...warehouseOptions];
  }, [warehouseOptions, t.receipt, isEn]);

  // Lấy dữ liệu từ API Đối chiếu đơn hàng: api/get-pendinginventory-po
  const fetchPendingItems = useCallback(
    async (
      page = 1,
      pageSize = 20,
      whFilter: string | number = selectedWarehouseFilter,
      search: string = searchKeyword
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

        const rawList = extractApiList<PendingPoCancelItem>(data);
        const list = rawList.map((item) => ({
          ...item,
          Cancel_Qnty: Number(item.Remaining_Qnty ?? 0),
          CancelReason: "",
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
        console.warn("Lỗi tải danh sách xử lý đơn hàng:", err?.message || err);
        message.error(
          err?.message ||
            (isEn ? "Failed to load pending purchase order items" : "Không thể tải danh sách đơn hàng chờ xử lý")
        );
        setItems([]);
      } finally {
        if (requestId === pendingRequestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [selectedWarehouseFilter, searchKeyword, isEn, message]
  );

  useEffect(() => {
    fetchPendingItems(1, 20, "ALL", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = () => {
    setSelectedRowKeys([]);
    fetchPendingItems(1, pagination.pageSize, selectedWarehouseFilter, searchKeyword);
  };

  const handleRefresh = () => {
    setSelectedRowKeys([]);
    fetchPendingItems(pagination.current, pagination.pageSize, selectedWarehouseFilter, searchKeyword);
  };

  const handleWarehouseChange = (val: string | number) => {
    setSelectedWarehouseFilter(val);
    setSelectedRowKeys([]);
    fetchPendingItems(1, pagination.pageSize, val, searchKeyword);
  };

  const getPoGroupId = (record: PendingPoCancelItem): string => {
    return String(record.ContractId ?? record.ContractCode ?? "");
  };

  const handleAutoSelectCancelItem = useCallback(
    (record: PendingPoCancelItem) => {
      const key = getPoRowKey(record);
      const targetPoId = getPoGroupId(record);

      setSelectedRowKeys((prev) => {
        const selectedItem = items.find((item) => prev.includes(getPoRowKey(item)));
        const selectedPoId = selectedItem ? getPoGroupId(selectedItem) : "";

        if (selectedPoId && targetPoId && selectedPoId !== targetPoId) {
          return [key];
        }

        return prev.includes(key) ? prev : [...prev, key];
      });
    },
    [items]
  );

  // Cập nhật SL Hủy (ràng buộc <= SL còn lại)
  const handleCancelQntyChange = useCallback(
    (record: PendingPoCancelItem, val: number | null) => {
      const key = getPoRowKey(record);
      const targetItem = items.find((item) => getPoRowKey(item) === key);
      const remaining = Math.max(0, Number(targetItem?.Remaining_Qnty ?? 0));
      let nextVal = val !== null && val !== undefined ? Number(val) : 0;
      if (nextVal < 0) nextVal = 0;
      if (targetItem && nextVal > remaining) {
        message.warning(
          isEn
            ? `Cancel quantity (${nextVal}) cannot exceed remaining quantity (${remaining})!`
            : `Số lượng hủy (${nextVal}) không được vượt quá số lượng còn lại (${remaining})!`
        );
        nextVal = remaining;
      }

      setItems((prev) =>
        prev.map((item) =>
          getPoRowKey(item) === key ? { ...item, Cancel_Qnty: nextVal } : item
        )
      );
      handleAutoSelectCancelItem(targetItem || record);
    },
    [items, isEn, handleAutoSelectCancelItem, message]
  );

  // Cập nhật Lý do Hủy
  const handleCancelReasonChange = useCallback(
    (record: PendingPoCancelItem, val: string) => {
      const key = getPoRowKey(record);
      setItems((prev) =>
        prev.map((item) =>
          getPoRowKey(item) === key ? { ...item, CancelReason: val } : item
        )
      );
      handleAutoSelectCancelItem(record);
    },
    [handleAutoSelectCancelItem]
  );

  const selectedItems = useMemo(
    () => items.filter((item) => selectedRowKeys.includes(getPoRowKey(item))),
    [items, selectedRowKeys]
  );

  // Mở popup Xác nhận Hủy
  const handleOpenConfirmCancel = () => {
    if (selectedItems.length === 0) {
      message.warning(
        isEn
          ? "Please select at least 1 item to cancel!"
          : "Vui lòng chọn ít nhất 1 dòng vật tư để hủy!"
      );
      return;
    }

    const uniquePos = Array.from(
      new Set(selectedItems.map((i) => getPoGroupId(i)).filter(Boolean))
    );
    if (uniquePos.length > 1) {
      message.warning(
        isEn
          ? "You can only cancel items from the same purchase order!"
          : "Chỉ được chọn hủy các dòng vật tư trong cùng 1 đơn hàng PO!"
      );
      return;
    }

    const invalidQtyItem = selectedItems.find(
      (i) => i.Cancel_Qnty === undefined || i.Cancel_Qnty === null || Number(i.Cancel_Qnty) <= 0
    );
    if (invalidQtyItem) {
      message.warning(
        isEn
          ? `Cancel quantity of item "${invalidQtyItem.ItemName || invalidQtyItem.ItemCode}" must be greater than 0!`
          : `Số lượng hủy của vật tư "${invalidQtyItem.ItemName || invalidQtyItem.ItemCode}" phải lớn hơn 0!`
      );
      return;
    }

    const exceededItem = selectedItems.find(
      (i) => Number(i.Cancel_Qnty || 0) > Math.max(0, Number(i.Remaining_Qnty ?? 0))
    );
    if (exceededItem) {
      const remaining = Math.max(0, Number(exceededItem.Remaining_Qnty ?? 0));
      message.warning(
        isEn
          ? `Cancel quantity of item "${exceededItem.ItemName || exceededItem.ItemCode}" cannot exceed remaining quantity (${remaining})!`
          : `Số lượng hủy của vật tư "${exceededItem.ItemName || exceededItem.ItemCode}" không được vượt quá số lượng còn lại (${remaining})!`
      );
      return;
    }

    setCommonCancelReason("");
    setConfirmModalOpen(true);
  };

  // Thực thi Xác nhận Hủy gọi POST api/cancel-purchaserorder-item
  const handleConfirmCancel = async () => {
    const missingReason = selectedItems.some(
      (it) => !(it.CancelReason || "").trim() && !commonCancelReason.trim()
    );
    if (missingReason) {
      message.warning(
        isEn
          ? "Please enter a cancel reason for the selected items!"
          : "Vui lòng nhập Lý do hủy cho các dòng đã chọn!"
      );
      return;
    }

    const missingContractOrSub = selectedItems.find(
      (it) => !it.ContractId || !(it.SourceSubmissionId ?? it.SubmissionId)
    );
    if (missingContractOrSub) {
      message.error(
        isEn
          ? `Missing ContractId or SourceSubmissionId for item "${missingContractOrSub.ItemName || missingContractOrSub.ItemCode}".`
          : `Thiếu ContractId hoặc SourceSubmissionId cho vật tư "${missingContractOrSub.ItemName || missingContractOrSub.ItemCode}".`
      );
      return;
    }

    setConfirmingCancel(true);
    try {
      // Nhóm các dòng được chọn theo ContractId để gọi API cancel-purchaserorder-item
      const groupedByContract = new Map<number, PendingPoCancelItem[]>();
      selectedItems.forEach((it) => {
        const cId = Number(it.ContractId);
        const arr = groupedByContract.get(cId) || [];
        arr.push(it);
        groupedByContract.set(cId, arr);
      });

      const messages: string[] = [];
      const succeededItems: PendingPoCancelItem[] = [];

      for (const [contractId, groupItems] of Array.from(groupedByContract.entries())) {
        const res: any = await purchaseOrdersApi.cancelPurchaseOrderItems({
          ContractId: contractId,
          Items: groupItems.map((it) => ({
            SubmissionId: Number(it.SourceSubmissionId ?? it.SubmissionId),
            CancelQnty: Number(it.Cancel_Qnty || 0),
            CancelReason: (it.CancelReason || "").trim() || commonCancelReason.trim(),
          })),
        });

        if (res?.Success === false || String(res?.Success).toLowerCase() === "false") {
          message.error(
            res?.Message ||
              (isEn ? "Failed to cancel purchase order items!" : "Hủy số lượng đơn hàng thất bại!")
          );
          return;
        }

        if (res?.Message) {
          messages.push(res.Message);
        }
        succeededItems.push(...groupItems);
      }

      setSelectedRowKeys([]);
      setConfirmModalOpen(false);

      message.success(
        messages.join(" ") ||
          (isEn
            ? `Successfully cancelled ${succeededItems.length} item(s).`
            : `Đã hủy thành công ${succeededItems.length} dòng vật tư.`)
      );

      // Tải lại danh sách từ API get-pendinginventory-po để cập nhật SL còn lại / SL đã hủy
      await fetchPendingItems(
        pagination.current,
        pagination.pageSize,
        selectedWarehouseFilter,
        searchKeyword
      );
    } catch (err: any) {
      console.warn("Lỗi hủy số lượng đơn hàng:", err?.message || err);
      message.error(
        err?.message ||
          (isEn ? "Failed to cancel purchase order items!" : "Hủy số lượng đơn hàng thất bại!")
      );
    } finally {
      setConfirmingCancel(false);
    }
  };

  const [selectedPoFilter, setSelectedPoFilter] = useState<string | undefined>(undefined);

  const poFilterOptions = useMemo(() => {
    const map = new Map<string, string>();
    items.forEach((it) => {
      const poId = getPoGroupId(it);
      if (poId && !map.has(poId)) {
        map.set(poId, it.ContractCode || poId);
      }
    });
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [items]);

  const displayedItems = useMemo(() => {
    if (!selectedPoFilter) return items;
    return items.filter((it) => getPoGroupId(it) === selectedPoFilter);
  }, [items, selectedPoFilter]);

  const activeSelectedPoId = useMemo(() => {
    if (selectedItems.length === 0) return null;
    return getPoGroupId(selectedItems[0]) || null;
  }, [selectedItems]);

  const activeSelectedPoLabel = useMemo(() => {
    if (selectedItems.length === 0) return "";
    return selectedItems[0].ContractCode || activeSelectedPoId || "";
  }, [selectedItems, activeSelectedPoId]);

  const selectableDisplayedItems = useMemo(() => {
    if (activeSelectedPoId) {
      return displayedItems.filter((it) => getPoGroupId(it) === activeSelectedPoId);
    }
    const uniquePos = Array.from(new Set(displayedItems.map((it) => getPoGroupId(it)).filter(Boolean)));
    return uniquePos.length === 1 ? displayedItems : [];
  }, [displayedItems, activeSelectedPoId]);

  const isAllCurrentPageSelected = useMemo(() => {
    if (selectableDisplayedItems.length === 0) return false;
    return selectableDisplayedItems.every((item) => selectedRowKeys.includes(getPoRowKey(item)));
  }, [selectableDisplayedItems, selectedRowKeys]);

  const isSomeCurrentPageSelected = useMemo(() => {
    return (
      selectableDisplayedItems.some((item) => selectedRowKeys.includes(getPoRowKey(item))) &&
      !isAllCurrentPageSelected
    );
  }, [selectableDisplayedItems, selectedRowKeys, isAllCurrentPageSelected]);

  const handleToggleSelectRow = useCallback(
    (record: PendingPoCancelItem, checked: boolean) => {
      const key = getPoRowKey(record);
      if (!checked) {
        setSelectedRowKeys((prev) => prev.filter((k) => k !== key));
        return;
      }

      if (activeSelectedPoId) {
        const rowPoId = getPoGroupId(record);
        if (rowPoId && activeSelectedPoId !== rowPoId) {
          message.warning(
            isEn
              ? `You can only select items from the same purchase order (${activeSelectedPoLabel})!`
              : `Chỉ được chọn hủy các dòng vật tư trong cùng 1 đơn hàng (${activeSelectedPoLabel})!`
          );
          return;
        }
      }

      setSelectedRowKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
    },
    [activeSelectedPoId, activeSelectedPoLabel, isEn]
  );

  const handleToggleSelectAll = useCallback(
    (checked: boolean) => {
      const targetKeys = selectableDisplayedItems.map(getPoRowKey);
      if (!checked) {
        setSelectedRowKeys((prev) => prev.filter((k) => !targetKeys.includes(k)));
        return;
      }
      if (targetKeys.length === 0) {
        message.warning(
          isEn
            ? "Please filter by 1 PO or select 1 item first to select all items of that PO!"
            : "Vui lòng lọc theo 1 đơn hàng PO hoặc chọn trước 1 dòng để chọn tất cả dòng của PO đó!"
        );
        return;
      }
      setSelectedRowKeys((prev) => Array.from(new Set([...prev, ...targetKeys])));
    },
    [selectableDisplayedItems, isEn]
  );

  const rawColumns: (ColumnType<PendingPoCancelItem> & { cannotHide?: boolean })[] = useMemo(
    () => [
      {
        title: (
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center" }}>
            <Checkbox
              checked={isAllCurrentPageSelected}
              indeterminate={isSomeCurrentPageSelected}
              disabled={selectableDisplayedItems.length === 0}
              onChange={(e) => handleToggleSelectAll(e.target.checked)}
            />
          </div>
        ),
        key: "selection",
        width: 46,
        align: "center" as const,
        fixed: "left" as const,
        cannotHide: true,
        render: (_val: any, record: PendingPoCancelItem) => {
          const key = getPoRowKey(record);
          const isSelected = selectedRowKeys.includes(key);
          const rowPoId = getPoGroupId(record);
          const isOtherPo = Boolean(activeSelectedPoId && rowPoId && activeSelectedPoId !== rowPoId);
          return (
            <Tooltip
              title={
                isOtherPo
                  ? isEn
                    ? `Only items from PO ${activeSelectedPoLabel} can be cancelled together`
                    : `Chỉ được chọn hủy các dòng cùng đơn hàng ${activeSelectedPoLabel}`
                  : undefined
              }
            >
              <Checkbox
                checked={isSelected}
                disabled={isOtherPo}
                onChange={(e) => handleToggleSelectRow(record, e.target.checked)}
              />
            </Tooltip>
          );
        },
      },
      {
        title: t.table?.stt || (isEn ? "No." : "STT"),
        key: "stt",
        width: 54,
        align: "center",
        cannotHide: true,
        render: (_val, record, index) =>
          record.RowNum ?? (currentPage - 1) * pageSize + index + 1,
      },
      {
        title: t.table?.warehouse || (isEn ? "Warehouse" : "Kho nhập"),
        dataIndex: "WarehouseName",
        key: "WarehouseName",
        width: 210,
        render: (text: string, record) => (
          <div>
            <div>{text || "---"}</div>
            {record.WarehouseCode && (
              <div style={{ fontSize: 11.5, color: "#718894", fontFamily: "monospace" }}>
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
        width: 180,
        render: (text: string, record) => (
          <div>
            <div style={{ fontFamily: "monospace", color: "#1e293b" }}>{text || "---"}</div>
            {record.ContractDate && (
              <div style={{ fontSize: 11.5, color: "#718894" }}>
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
        width: 210,
        render: (text: string, record) => (
          <div>
            <div style={{ color: "#123443", fontFamily: "monospace" }}>{text || "---"}</div>
            {record.ClientName && (
              <div style={{ fontSize: 11.5, color: "#718894" }}>{record.ClientName}</div>
            )}
          </div>
        ),
      },
      {
        title: "OrgCode / OrgName",
        dataIndex: "OrgName",
        key: "OrgName",
        width: 285,
        render: (_: any, record: PendingPoCancelItem) => {
          const raw = String(
            record.Orgcode || record.OrgCode || record.WBS || record.Wbs || ""
          ).trim();
          const orgCode = raw.includes(" - ") ? raw.split(" - ")[0].trim() : raw;
          let orgName = record.OrgName || record.Orgname || record.BudgetDescription || "";
          if (!orgName && raw.includes(" - ")) {
            orgName = raw.split(" - ").slice(1).join(" - ").trim();
          }
          return (
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span
                style={{
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                  color: orgCode ? "#1e293b" : "#94A3B8",
                  fontSize: 12.5,
                }}
              >
                {orgCode || "---"}
              </span>
              <span style={{ color: orgName ? "#718894" : "#94A3B8", fontSize: 11.5 }}>
                {orgName || "---"}
              </span>
            </div>
          );
        },
      },
      {
        title: t.table?.itemCode || (isEn ? "Item Code" : "Mã VT"),
        dataIndex: "ItemCode",
        key: "ItemCode",
        width: 145,
        render: (val: string) => (
          <span
            style={{
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
              color: val ? "#1e293b" : "#94A3B8",
              fontSize: 12.5,
            }}
          >
            {val || "---"}
          </span>
        ),
      },
      {
        title: t.table?.itemName || (isEn ? "Item Name" : "Tên vật tư"),
        dataIndex: "ItemName",
        key: "ItemName",
        width: 240,
        render: (text: string) => (
          <span style={{ color: "#123443", fontSize: 12.5 }}>{text || "---"}</span>
        ),
      },
      {
        title: t.table?.unit || (isEn ? "Unit" : "ĐVT"),
        dataIndex: "UomCode",
        key: "UomCode",
        width: 70,
        align: "center",
        render: (text: string) => text || "---",
      },
      {
        title: t.receipt?.colOrderQty || (isEn ? "Order Qty" : "SL đơn hàng"),
        dataIndex: "PO_Qnty",
        key: "PO_Qnty",
        width: 110,
        align: "right",
        render: (val: any) =>
          Number(val || 0).toLocaleString(isEn ? "en-US" : "vi-VN", { maximumFractionDigits: 2 }),
      },
      {
        title: t.receipt?.colReceivedQty || (isEn ? "Received Qty" : "SL Nhập kho"),
        dataIndex: "Total_Received_Qnty",
        key: "Total_Received_Qnty",
        width: 110,
        align: "right",
        render: (val: any) =>
          Number(val || 0).toLocaleString(isEn ? "en-US" : "vi-VN", { maximumFractionDigits: 2 }),
      },
      {
        title: t.receipt?.colRemainingQty || (isEn ? "Remaining Qty" : "SL còn lại"),
        dataIndex: "Remaining_Qnty",
        key: "Remaining_Qnty",
        width: 110,
        align: "right",
        render: (val: any) =>
          Number(val || 0).toLocaleString(isEn ? "en-US" : "vi-VN", { maximumFractionDigits: 2 }),
      },
      {
        title: isEn ? "Cancel Qty" : "SL Hủy",
        dataIndex: "Cancel_Qnty",
        key: "Cancel_Qnty",
        width: 125,
        align: "right",
        render: (val: any, record: PendingPoCancelItem) => {
          return (
            <InputNumber
              size="small"
              min={0}
              max={Math.max(0, Number(record.Remaining_Qnty ?? 0))}
              value={val}
              onFocus={() => handleAutoSelectCancelItem(record)}
              onChange={(newVal) => handleCancelQntyChange(record, newVal)}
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
        title: isEn ? "Cancel Reason" : "Lý do Hủy",
        dataIndex: "CancelReason",
        key: "CancelReason",
        width: 210,
        render: (val: string, record: PendingPoCancelItem) => {
          return (
            <Input
              placeholder={isEn ? "Cancel reason..." : "Lý do hủy..."}
              value={val || ""}
              onFocus={() => handleAutoSelectCancelItem(record)}
              onChange={(e) => handleCancelReasonChange(record, e.target.value)}
              size="small"
              style={{ borderRadius: 4 }}
            />
          );
        },
      },
    ],
    [
      currentPage,
      pageSize,
      selectedRowKeys,
      isAllCurrentPageSelected,
      isSomeCurrentPageSelected,
      selectableDisplayedItems.length,
      activeSelectedPoId,
      activeSelectedPoLabel,
      handleAutoSelectCancelItem,
      handleCancelQntyChange,
      handleCancelReasonChange,
      handleToggleSelectAll,
      handleToggleSelectRow,
      t,
      isEn,
    ]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns<PendingPoCancelItem>({
    tableKey: "purchase_order_processing_table_v2",
    columns: rawColumns,
    defaultScrollX: 2040,
  });

  return (
    <ErpPageContainer>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
          {/* Toolbar: Bộ lọc bên trái, Thao tác Xác nhận Hủy bên phải */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 14,
              gap: 12,
            }}
          >
            <Space size={10} wrap align="center" style={{ flex: 1 }}>
              <Select
                showSearch
                optionFilterProp="label"
                value={selectedWarehouseFilter}
                onChange={handleWarehouseChange}
                style={{ width: 210, height: 36 }}
                options={effectiveWarehouseOptions}
              />

              <Select
                showSearch
                allowClear
                optionFilterProp="label"
                placeholder={isEn ? "Filter by PO No..." : "Lọc theo số PO..."}
                value={selectedPoFilter}
                onChange={(val) => setSelectedPoFilter(val)}
                style={{ width: 190, height: 36 }}
                options={poFilterOptions}
              />

              <Input
                placeholder={
                  t.receipt?.searchReconcilePlaceholder ||
                  (isEn
                    ? "Search PO, item code, item name, vendor..."
                    : "Tìm mã PO, mã VT, tên VT, nhà cung cấp...")
                }
                allowClear
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                onPressEnter={handleSearch}
                style={{ width: 250, height: 36, borderRadius: 8, fontSize: 13.5 }}
                prefix={<IconSearch size={15} strokeWidth={1.8} style={{ color: "#bfbfbf" }} />}
              />

              <Button
                icon={<IconRefresh size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />}
                onClick={() => {
                  setSelectedPoFilter(undefined);
                  handleRefresh();
                }}
                loading={loading}
                style={{
                  height: 36,
                  borderRadius: 8,
                  borderColor: "#dce5e6",
                  fontSize: 13.5,
                  color: "#334155",
                }}
              >
                {t.common?.refresh || (isEn ? "Refresh" : "Làm mới")}
              </Button>
            </Space>

            <Space size={10} align="center">
              <Button
                type="primary"
                danger
                icon={<IconCircleX size={16} strokeWidth={1.8} />}
                style={{
                  height: 36,
                  borderRadius: 8,
                  fontSize: 13.5,
                  fontWeight: 500,
                }}
                disabled={selectedRowKeys.length === 0}
                onClick={handleOpenConfirmCancel}
              >
                {isEn ? "Confirm Cancel" : "Xác nhận Hủy"}{" "}
                {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ""}
              </Button>
            </Space>
          </div>

          {/* Main Table (Full Canvas) */}
          <Table
            className="erp-full-table"
            bordered
            tableLayout="fixed"
            components={{ header: { cell: ResizableTitle } }}
            rowKey={getPoRowKey}
            size="small"
            columns={tableColumns}
            dataSource={displayedItems}
            loading={loading}
            summary={(pageData) => {
              if (!pageData || pageData.length === 0) return null;
              const sumPo = pageData.reduce((s, r) => s + Number(r.PO_Qnty || 0), 0);
              const sumRec = pageData.reduce((s, r) => s + Number(r.Total_Received_Qnty || 0), 0);
              const sumRem = pageData.reduce((s, r) => s + Number(r.Remaining_Qnty || 0), 0);
              const sumCan = pageData.reduce((s, r) => s + Number(r.Cancel_Qnty || 0), 0);
              const numLocale = isEn ? "en-US" : "vi-VN";
              const summaryKeys = new Set(["PO_Qnty", "Total_Received_Qnty", "Remaining_Qnty", "Cancel_Qnty"]);
              const firstIdx = tableColumns.findIndex((c: any) =>
                summaryKeys.has(String(c.key ?? c.dataIndex ?? ""))
              );
              const leadingSpan = firstIdx > 0 ? firstIdx : 1;
              const remaining = tableColumns.slice(leadingSpan);
              return (
                <Table.Summary fixed>
                  <Table.Summary.Row style={{ background: "#f7fbfa", fontWeight: 700 }}>
                    <Table.Summary.Cell index={0} colSpan={leadingSpan} align="left">
                      {isEn ? "Σ Total" : "Σ Tổng cộng"}
                    </Table.Summary.Cell>
                    {remaining.map((col: any, idx: number) => {
                      const index = leadingSpan + idx;
                      const key = String(col.key ?? col.dataIndex ?? index);
                      if (key === "PO_Qnty") {
                        return (
                          <Table.Summary.Cell key={key} index={index} align="right">
                            {sumPo.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                          </Table.Summary.Cell>
                        );
                      }
                      if (key === "Total_Received_Qnty") {
                        return (
                          <Table.Summary.Cell key={key} index={index} align="right">
                            {sumRec.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                          </Table.Summary.Cell>
                        );
                      }
                      if (key === "Remaining_Qnty") {
                        return (
                          <Table.Summary.Cell key={key} index={index} align="right">
                            {sumRem.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                          </Table.Summary.Cell>
                        );
                      }
                      if (key === "Cancel_Qnty") {
                        return (
                          <Table.Summary.Cell key={key} index={index} align="right">
                            <span style={{ color: "#dc2626" }}>
                              {sumCan.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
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
            pagination={{
              current: pagination.current,
              pageSize: pagination.pageSize,
              total: selectedPoFilter ? displayedItems.length : pagination.total,
              showSizeChanger: true,
              pageSizeOptions: ["10", "20", "50", "100"],
              onChange: (page, pageSize) => {
                setSelectedRowKeys([]);
                fetchPendingItems(page, pageSize, selectedWarehouseFilter, searchKeyword);
              },
              showTotal: (total, range) =>
                `${range[0]}–${range[1]} / ${total} ${isEn ? "items" : "dòng vật tư"}`,
            }}
            scroll={{ x: scrollX, y: "100%" }}
          />
        </div>

      {/* Modal Xác nhận Hủy */}
      <Modal
        open={confirmModalOpen}
        onCancel={() => setConfirmModalOpen(false)}
        title={
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, color: "#123443" }}>
            <IconBan size={18} strokeWidth={1.8} style={{ color: "#dc2626" }} />
            {isEn
              ? `Confirm Cancel Purchase Order Items (${selectedItems.length})`
              : `Xác nhận Hủy phần còn lại đơn hàng (${selectedItems.length} dòng)`}
          </span>
        }
        width={920}
        centered
        footer={[
          <Button key="close" onClick={() => setConfirmModalOpen(false)}>
            {isEn ? "Close" : "Đóng"}
          </Button>,
          <Button
            key="confirm"
            type="primary"
            danger
            loading={confirmingCancel}
            onClick={handleConfirmCancel}
          >
            {isEn ? "Confirm Cancel" : "Xác nhận Hủy"}
          </Button>,
        ]}
      >
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontWeight: 600, fontSize: 12.5, color: "#334155", marginBottom: 6 }}>
            {isEn
              ? "Common Cancel Reason (applied to rows without individual reason):"
              : "Lý do hủy chung (áp dụng cho các dòng chưa nhập lý do riêng):"}
          </div>
          <Input.TextArea
            rows={2}
            value={commonCancelReason}
            onChange={(e) => setCommonCancelReason(e.target.value)}
            placeholder={
              isEn
                ? "Enter reason for cancelling remaining PO quantity..."
                : "Nhập lý do hủy số lượng còn lại của đơn hàng..."
            }
          />
        </div>

        <Table
          className="erp-detail-table"
          size="small"
          bordered
          pagination={false}
          rowKey={getPoRowKey}
          dataSource={selectedItems}
          scroll={{ y: 260 }}
          summary={() => {
            if (selectedItems.length === 0) return null;
            const totalRem = selectedItems.reduce((s, r) => s + Number(r.Remaining_Qnty || 0), 0);
            const totalCan = selectedItems.reduce((s, r) => s + Number(r.Cancel_Qnty || 0), 0);
            const numLocale = isEn ? "en-US" : "vi-VN";
            return (
              <Table.Summary fixed>
                <Table.Summary.Row style={{ background: "#f7fbfa", fontWeight: 700 }}>
                  <Table.Summary.Cell index={0} colSpan={3} align="left">
                    {isEn ? "Σ Total" : "Σ Tổng cộng"}
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={3} align="right">
                    {totalRem.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={4} align="right">
                    <span style={{ color: "#dc2626" }}>
                      {totalCan.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                    </span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={5} />
                </Table.Summary.Row>
              </Table.Summary>
            );
          }}
          columns={[
            {
              title: isEn ? "PO No." : "Số PO",
              dataIndex: "ContractCode",
              width: 145,
              render: (v) => <span style={{ fontFamily: "monospace", color: "#1e293b" }}>{v || "---"}</span>,
            },
            {
              title: t.table?.itemCode || (isEn ? "Item Code" : "Mã VT"),
              dataIndex: "ItemCode",
              width: 135,
              render: (v) => <span style={{ fontFamily: "monospace", color: "#1e293b" }}>{v || "---"}</span>,
            },
            {
              title: t.table?.itemName || (isEn ? "Item Name" : "Tên vật tư"),
              dataIndex: "ItemName",
              render: (text) => <span style={{ color: "#123443" }}>{text || "---"}</span>,
            },
            {
              title: isEn ? "Remaining" : "SL còn lại",
              dataIndex: "Remaining_Qnty",
              width: 95,
              align: "right",
              render: (v) => Number(v || 0).toLocaleString(isEn ? "en-US" : "vi-VN", { maximumFractionDigits: 2 }),
            },
            {
              title: isEn ? "Cancel Qty" : "SL Hủy",
              dataIndex: "Cancel_Qnty",
              width: 95,
              align: "right",
              render: (v) => (
                <span style={{ color: "#dc2626", fontWeight: 600 }}>
                  {Number(v || 0).toLocaleString(isEn ? "en-US" : "vi-VN", { maximumFractionDigits: 2 })}
                </span>
              ),
            },
            {
              title: isEn ? "Reason" : "Lý do Hủy",
              dataIndex: "CancelReason",
              width: 170,
              render: (v) =>
                (v || "").trim() ||
                commonCancelReason.trim() || (
                  <span style={{ color: "#94a3b8", fontStyle: "italic" }}>
                    {isEn ? "Required" : "Chưa nhập"}
                  </span>
                ),
            },
          ]}
        />
      </Modal>
    </ErpPageContainer>
  );
}
