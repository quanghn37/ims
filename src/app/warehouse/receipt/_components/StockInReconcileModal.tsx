"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Modal,
  Table,
  Button,
  Space,
  Typography,
  Checkbox,
  Input,
  InputNumber,
  Select,
  App,
} from "antd";
import { IconScale, IconRefresh, IconCircleCheck, IconSearch } from "@tabler/icons-react";
import { warehouseApi } from "../../api";
import { extractApiList } from "@/lib/api-client";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import { useTranslation } from "@/locales/LanguageContext";

const { Text } = Typography;

interface StockInReconcileModalProps {
  open: boolean;
  onClose: () => void;
  contractId?: string | number;
  budgetList?: any[];
  loadingBudgetList?: boolean;
  transactionId?: string | number;
  poCode?: string;
  onSuccess?: () => void;
}

export default function StockInReconcileModal({
  open,
  onClose,
  contractId,
  budgetList = [],
  loadingBudgetList = false,
  transactionId,
  poCode,
  onSuccess,
}: StockInReconcileModalProps) {
  const { t, language } = useTranslation();
  const { message } = App.useApp();
  const isEn = language === "en";
  const numLocale = isEn ? "en-US" : "vi-VN";

  const [loadingReconcile, setLoadingReconcile] = useState(false);
  const [submittingReconcile, setSubmittingReconcile] = useState(false);
  const [poItems, setPoItems] = useState<any[]>([]);
  const [selectedPoRowKeys, setSelectedPoRowKeys] = useState<React.Key[]>([]);
  const [searchText, setSearchText] = useState("");

  const budgetOptions = useMemo(() => {
    return (budgetList || []).map((b: any) => {
      const code = String(b.OrgCode || b.Orgcode || b.WBS || "").trim();
      const desc = String(b.Description || b.ItemName || b.OrgName || b.Orgname || "").trim();
      const full = code && desc ? `${code} - ${desc}` : code || desc;
      return {
        value: code,
        label: (
          <div title={full} style={{ whiteSpace: "normal", wordBreak: "break-word", lineHeight: "1.3", padding: "2px 0" }}>
            <span style={{ fontWeight: 600, color: "#008f89" }}>{code}</span>
            {desc && <span style={{ color: "#595959", marginLeft: 6 }}>- {desc}</span>}
          </div>
        ),
        searchKey: full.toLowerCase(),
        orgName: desc,
      };
    });
  }, [budgetList]);

  // Tải danh sách vật tư từ đơn hàng PO để đối chiếu
  const fetchPoReconcile = useCallback(async () => {
    if (!contractId) {
      message.warning(
        isEn
          ? "Stock-in receipt is missing PO reference to reconcile!"
          : "Phiếu nhập chưa có thông tin đơn hàng PO để đối chiếu!"
      );
      return;
    }

    setLoadingReconcile(true);
    try {
      const res = await warehouseApi.getInventoryPoReconcile({
        ContractId: contractId,
        TransactionId: transactionId || "",
      });
      const list = extractApiList<any>(res);
      const mappedList = list.map((item: any, idx: number) => {
        const remaining = Math.max(
          0,
          Number(
            item.Remaining_Qnty !== undefined && item.Remaining_Qnty !== null
              ? item.Remaining_Qnty
              : Number(item.PO_Qnty || 0) - Number(item.Total_Received_Qnty || 0)
          )
        );
        const rawSuggested = Number(
          item.Suggested_Qnty !== undefined && item.Suggested_Qnty !== null
            ? item.Suggested_Qnty
            : item["Suggested Qnty"] !== undefined && item["Suggested Qnty"] !== null
            ? item["Suggested Qnty"]
            : remaining
        );
        const suggested = Math.min(Math.max(0, rawSuggested), remaining);
        const key = String(
          item.SourceSubmissionId ?? item.MaterialId ?? item.ItemCode ?? idx
        );
        return {
          ...item,
          _key: key,
          Remaining_Qnty: remaining,
          Suggested_Qnty: suggested,
          Remarks: item.Remarks || "",
        };
      });
      setPoItems(mappedList);
      setSelectedPoRowKeys([]);
      if (mappedList.length === 0) {
        message.info(
          isEn
            ? "No remaining items found in this PO!"
            : "Không còn dòng vật tư khả dụng nào từ đơn hàng PO!"
        );
      }
    } catch (err: any) {
      console.warn("Lỗi đối chiếu đơn hàng:", err instanceof Error ? err.message : err);
      message.error(
        err?.message ||
          (isEn
            ? "Unable to load PO reconciliation data"
            : "Không thể tải dữ liệu đối chiếu đơn hàng")
      );
    } finally {
      setLoadingReconcile(false);
    }
  }, [contractId, transactionId, isEn, message]);

  useEffect(() => {
    if (open) {
      setSearchText("");
      fetchPoReconcile();
    } else {
      setPoItems([]);
      setSelectedPoRowKeys([]);
      setSearchText("");
    }
  }, [open, fetchPoReconcile]);

  // Cập nhật số lượng gợi ý nhập trên từng dòng popup (chặn vượt Remaining_Qnty & tự chọn dòng)
  const handleSuggestedQntyChange = useCallback((key: string, val: number | null) => {
    const target = poItems.find((i) => i._key === key);
    const maxRem = Math.max(0, Number(target?.Remaining_Qnty ?? 0));
    let nextVal = val !== null && val !== undefined ? Number(val) : 0;
    if (nextVal < 0) nextVal = 0;
    if (target && nextVal > maxRem) {
      message.warning(
        isEn
          ? `Receipt quantity (${nextVal}) cannot exceed remaining quantity (${maxRem})!`
          : `Số lượng nhập (${nextVal}) không được vượt quá số lượng còn lại (${maxRem})!`
      );
      nextVal = maxRem;
    }

    setPoItems((prev) =>
      prev.map((item) =>
        item._key === key ? { ...item, Suggested_Qnty: nextVal } : item
      )
    );

    if (nextVal > 0) {
      setSelectedPoRowKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
    }
  }, [poItems, isEn, message]);

  // Cập nhật Orgcode trên từng dòng nếu PO chưa có sẵn
  const handleOrgcodeChange = useCallback((key: string, orgCode: string) => {
    const clean = String(orgCode || "").trim();
    const matched = budgetOptions.find((b) => b.value === clean);
    const orgName = matched?.orgName || "";
    setPoItems((prev) =>
      prev.map((item) =>
        item._key === key
          ? { ...item, Orgcode: clean, OrgCode: clean, OrgName: orgName, Orgname: orgName }
          : item
      )
    );
  }, [budgetOptions]);

  // Cập nhật ghi chú trên từng dòng popup
  const handleRemarksChange = useCallback((key: string, val: string) => {
    setPoItems((prev) =>
      prev.map((item) =>
        item._key === key ? { ...item, Remarks: val } : item
      )
    );
  }, []);

  const filteredPoItems = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return poItems;
    return poItems.filter((it) => {
      const code = String(it.ItemCode || it.itemCode || it.SystemCode || "").toLowerCase();
      const name = String(it.ItemName || it.itemName || it.Description || "").toLowerCase();
      const org = String(it.Orgcode || it.OrgCode || it.WBS || "").toLowerCase();
      const orgName = String(it.OrgName || it.Orgname || it.BudgetDescription || "").toLowerCase();
      return code.includes(q) || name.includes(q) || org.includes(q) || orgName.includes(q);
    });
  }, [poItems, searchText]);

  // Xác nhận thêm các dòng đã chọn vào phiếu nhập bằng API Create_InventorySubmission
  const handleConfirmReconcile = async () => {
    const selectedItems = poItems.filter((item) => selectedPoRowKeys.includes(item._key));
    if (selectedItems.length === 0) {
      message.warning(
        isEn
          ? "Please select at least one material to import into stock-in receipt!"
          : "Vui lòng chọn ít nhất một dòng vật tư để đưa vào phiếu nhập!"
      );
      return;
    }

    if (!transactionId) {
      message.error(
        isEn
          ? "Stock-in TransactionId not found!"
          : "Không tìm thấy TransactionId của phiếu nhập!"
      );
      return;
    }

    const invalidQtyItem = selectedItems.find(
      (i) => i.Suggested_Qnty === undefined || i.Suggested_Qnty === null || Number(i.Suggested_Qnty) <= 0
    );
    if (invalidQtyItem) {
      message.warning(
        isEn
          ? `Receipt quantity of "${invalidQtyItem.ItemName || invalidQtyItem.ItemCode}" must be greater than 0!`
          : `Số lượng nhập của vật tư "${invalidQtyItem.ItemName || invalidQtyItem.ItemCode}" phải lớn hơn 0!`
      );
      return;
    }

    const exceededQtyItem = selectedItems.find(
      (i) => Number(i.Suggested_Qnty || 0) > Math.max(0, Number(i.Remaining_Qnty ?? 0))
    );
    if (exceededQtyItem) {
      const rem = Math.max(0, Number(exceededQtyItem.Remaining_Qnty ?? 0));
      message.warning(
        isEn
          ? `Receipt quantity of "${exceededQtyItem.ItemName || exceededQtyItem.ItemCode}" cannot exceed remaining quantity (${rem})!`
          : `Số lượng nhập của vật tư "${exceededQtyItem.ItemName || exceededQtyItem.ItemCode}" không được vượt quá số lượng còn lại (${rem})!`
      );
      return;
    }

    const missingOrgItem = selectedItems.find(
      (i) => !(i.Orgcode || i.OrgCode || i.WBS || i.Wbs || "").trim()
    );
    if (missingOrgItem) {
      message.warning(
        isEn
          ? `Item "${missingOrgItem.ItemName || missingOrgItem.ItemCode}" is missing OrgCode.`
          : `Vật tư "${missingOrgItem.ItemName || missingOrgItem.ItemCode}" chưa có OrgCode. Vui lòng chọn trước khi xác nhận!`
      );
      return;
    }

    const payloadItems = selectedItems.map((poItem) => {
      const qnty = Number(
        poItem.Suggested_Qnty ?? poItem.Remaining_Qnty ?? poItem.PO_Qnty ?? 0
      );
      const unitPrice = Number(poItem.UnitPrice ?? poItem.unitPrice ?? 0);
      const taxRate = Number(poItem.TaxRate ?? 0.1);
      const subName =
        poItem.ItemName || poItem.itemName || poItem.Description || (isEn ? "Material" : "Vật tư");

      return {
        MaterialId: Number(poItem.MaterialId ?? 0),
        SourceSubmissionId: Number(poItem.SourceSubmissionId ?? 0),
        SubmissionName: subName,
        Qnty: qnty,
        UnitPrice: unitPrice,
        TaxRate: taxRate,
        Orgcode: poItem.Orgcode || poItem.OrgCode || poItem.WBS || poItem.Wbs || "",
        Orgname: poItem.Orgname || poItem.OrgName || poItem.BudgetDescription || "",
        OrgName: poItem.Orgname || poItem.OrgName || poItem.BudgetDescription || "",
        Remarks: poItem.Remarks || "",
      };
    });

    setSubmittingReconcile(true);
    try {
      await warehouseApi.createInventorySubmissionFromPo({
        TransactionId: Number(transactionId),
        ApplyDefinedAssignment: "Yes",
        Items: payloadItems,
      });

      message.success(
        isEn
          ? `Imported ${payloadItems.length} materials into stock-in receipt successfully!`
          : `Đã đưa ${payloadItems.length} vật tư vào phiếu nhập thành công!`
      );
      onClose();

      if (onSuccess) {
        onSuccess();
      }
    } catch (err: any) {
      console.warn("Lỗi khi thêm vật tư từ đơn hàng vào phiếu nhập:", err instanceof Error ? err.message : err);
      message.error(
        err?.message ||
          (isEn
            ? "Cannot add materials into stock-in receipt!"
            : "Không thể đưa vật tư vào phiếu nhập!")
      );
    } finally {
      setSubmittingReconcile(false);
    }
  };

  const allFilteredSelected =
    filteredPoItems.length > 0 &&
    filteredPoItems.every((it) => selectedPoRowKeys.includes(it._key));
  const someFilteredSelected =
    filteredPoItems.some((it) => selectedPoRowKeys.includes(it._key)) &&
    !allFilteredSelected;

  // Cột bảng vật tư trong Modal đối chiếu PO
  const baseColumns = useMemo(
    () => [
      {
        title: (
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center" }}>
            <Checkbox
              checked={allFilteredSelected}
              indeterminate={someFilteredSelected}
              onChange={(e) => {
                const visibleKeys = filteredPoItems.map((it) => it._key);
                if (e.target.checked) {
                  setSelectedPoRowKeys((prev) => Array.from(new Set([...prev, ...visibleKeys])));
                } else {
                  setSelectedPoRowKeys((prev) => prev.filter((k) => !visibleKeys.includes(k)));
                }
              }}
            />
          </div>
        ),
        key: "selection",
        width: 44,
        align: "center" as const,
        cannotHide: true,
        render: (_: any, record: any) => {
          const isChecked = selectedPoRowKeys.includes(record._key);
          return (
            <Checkbox
              checked={isChecked}
              onChange={(e) => {
                const checked = e.target.checked;
                setSelectedPoRowKeys((prev) =>
                  checked ? [...prev, record._key] : prev.filter((k) => k !== record._key)
                );
              }}
            />
          );
        },
      },
      {
        title: t.table?.itemCode || (isEn ? "Item Code" : "Mã VT"),
        dataIndex: "ItemCode",
        key: "ItemCode",
        width: 135,
        cannotHide: true,
        render: (val: any, record: any) => {
          const code = val || record.itemCode || record.SystemCode || "";
          return (
            <span
              style={{
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                color: code ? "#1e293b" : "#94A3B8",
                fontSize: 12.5,
              }}
            >
              {code || "---"}
            </span>
          );
        },
      },
      {
        title: t.lov.colItemName || (isEn ? "Material Name" : "Tên vật tư"),
        dataIndex: "ItemName",
        key: "ItemName",
        width: 215,
        render: (val: any, record: any) => (
          <span style={{ color: "#123443", fontSize: 12.5 }}>
            {val || record.itemName || record.Description || "---"}
          </span>
        ),
      },
      {
        title: "OrgCode *",
        dataIndex: "Orgcode",
        key: "OrgCode",
        width: 155,
        render: (val: any, record: any) => {
          const raw = String(
            val || record.Orgcode || record.OrgCode || record.WBS || record.Wbs || ""
          ).trim();
          const orgCode = raw.includes(" - ") ? raw.split(" - ")[0].trim() : raw;
          const isSelected = selectedPoRowKeys.includes(record._key);
          if (orgCode) {
            return (
              <span
                style={{
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                  color: "#1e293b",
                  fontSize: 12.5,
                }}
              >
                {orgCode}
              </span>
            );
          }
          return (
            <Select
              size="small"
              showSearch
              allowClear
              loading={loadingBudgetList}
              status={isSelected && !orgCode ? "error" : undefined}
              placeholder={isEn ? "Select Orgcode..." : "Chọn mã NS..."}
              value={orgCode || undefined}
              options={budgetOptions}
              onChange={(next) => handleOrgcodeChange(record._key, String(next || ""))}
              filterOption={(input, option: any) =>
                String(option?.searchKey ?? "").includes(input.toLowerCase())
              }
              style={{ width: "100%" }}
              popupMatchSelectWidth={320}
              styles={{ popup: { root: { maxHeight: 280, overflowY: "auto" } } }}
            />
          );
        },
      },
      {
        title: "OrgName",
        dataIndex: "OrgName",
        key: "OrgName",
        width: 155,
        render: (val: any, record: any) => {
          const raw = String(
            record.Orgcode || record.OrgCode || record.WBS || record.Wbs || ""
          ).trim();
          let orgName = val || record.OrgName || record.Orgname || record.BudgetDescription || "";
          if (!orgName && raw.includes(" - ")) {
            orgName = raw.split(" - ").slice(1).join(" - ").trim();
          }
          return (
            <span style={{ color: orgName ? "#123443" : "#94A3B8", fontSize: 12.5 }} title={orgName}>
              {orgName || "---"}
            </span>
          );
        },
      },
      {
        title: t.lov.colUnit,
        dataIndex: "UomCode",
        key: "UomCode",
        width: 60,
        align: "center" as const,
        render: (val: any, r: any) => val || r.Unit || r.unit || "---",
      },
      {
        title: isEn ? "PO Qty" : "SL Đơn hàng",
        dataIndex: "PO_Qnty",
        key: "PO_Qnty",
        width: 90,
        align: "right" as const,
        render: (val: any, r: any) => {
          const q = val !== undefined ? val : r.Qnty ?? r.OrderQty ?? 0;
          return Number(q).toLocaleString(numLocale, { maximumFractionDigits: 2 });
        },
      },
      {
        title: isEn ? "Received" : "Đã nhập",
        dataIndex: "Total_Received_Qnty",
        key: "Total_Received_Qnty",
        width: 85,
        align: "right" as const,
        render: (val: any) =>
          Number(val ?? 0).toLocaleString(numLocale, { maximumFractionDigits: 2 }),
      },
      {
        title: isEn ? "Remaining" : "Còn lại",
        dataIndex: "Remaining_Qnty",
        key: "Remaining_Qnty",
        width: 85,
        align: "right" as const,
        render: (val: any, r: any) => {
          const rem =
            val !== undefined
              ? Number(val)
              : Math.max(0, Number(r.PO_Qnty || 0) - Number(r.Total_Received_Qnty || 0));
          return (
            <span style={{ color: rem > 0 ? "#d97706" : "#15803d", fontWeight: 500 }}>
              {rem.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
            </span>
          );
        },
      },
      {
        title: isEn ? "Receipt Qty" : "SL nhập",
        dataIndex: "Suggested_Qnty",
        key: "Suggested_Qnty",
        width: 105,
        align: "right" as const,
        render: (_: any, record: any) => (
          <InputNumber
            size="small"
            min={0}
            max={Math.max(0, Number(record.Remaining_Qnty ?? 0))}
            value={record.Suggested_Qnty}
            onChange={(newVal) => handleSuggestedQntyChange(record._key, newVal)}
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
        ),
      },
      {
        title: t.itemDrawer.notes,
        dataIndex: "Remarks",
        key: "Remarks",
        width: 140,
        render: (_: any, record: any) => (
          <Input
            size="small"
            value={record.Remarks}
            placeholder={isEn ? "Receipt notes..." : "Ghi chú..."}
            onChange={(e) => handleRemarksChange(record._key, e.target.value)}
            style={{ borderRadius: 4 }}
          />
        ),
      },
    ],
    [
      allFilteredSelected,
      someFilteredSelected,
      filteredPoItems,
      selectedPoRowKeys,
      budgetOptions,
      loadingBudgetList,
      isEn,
      numLocale,
      t,
      handleSuggestedQntyChange,
      handleOrgcodeChange,
      handleRemarksChange,
    ]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns({
    tableKey: "STOCKIN_RECONCILE_MODAL_V2",
    columns: baseColumns as any,
    defaultScrollX: 1220,
  });

  const summaryTotals = useMemo(() => {
    const selectedSet = new Set(selectedPoRowKeys);
    return filteredPoItems.reduce(
      (acc, it) => ({
        po: acc.po + Number(it.PO_Qnty ?? it.Qnty ?? 0),
        received: acc.received + Number(it.Total_Received_Qnty ?? 0),
        remaining: acc.remaining + Number(it.Remaining_Qnty ?? 0),
        selectedReceipt:
          acc.selectedReceipt + (selectedSet.has(it._key) ? Number(it.Suggested_Qnty ?? 0) : 0),
      }),
      { po: 0, received: 0, remaining: 0, selectedReceipt: 0 }
    );
  }, [filteredPoItems, selectedPoRowKeys]);

  return (
    <Modal
      title={
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <IconScale size={18} strokeWidth={1.8} style={{ color: "#008f89" }} />
          <span style={{ fontSize: 15, fontWeight: 700, color: "#123443" }}>
            {isEn ? "Reconcile Purchase Order (PO)" : "Đối chiếu đơn hàng PO"}
            {poCode ? (
              <span
                style={{
                  marginLeft: 8,
                  color: "#008f89",
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                  fontSize: 13.5,
                }}
              >
                {poCode}
              </span>
            ) : null}
          </span>
        </div>
      }
      open={open}
      onCancel={onClose}
      width={1280}
      centered
      style={{ maxWidth: "calc(100vw - 100px)" }}
      styles={{ wrapper: { paddingLeft: 60, boxSizing: "border-box" } }}
      footer={
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
          }}
        >
          <Text type="secondary" style={{ fontSize: 12.5 }}>
            {isEn ? "Selected: " : "Đã chọn: "}
            <strong style={{ color: "#008f89" }}>{selectedPoRowKeys.length}</strong>{" "}
            {isEn ? "materials" : "vật tư"}
            {summaryTotals.selectedReceipt > 0 && (
              <span style={{ marginLeft: 8, color: "#123443" }}>
                | {isEn ? "Total Receipt Qty: " : "Tổng SL nhập: "}
                <strong style={{ color: "#008f89" }}>
                  {summaryTotals.selectedReceipt.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                </strong>
              </span>
            )}
          </Text>

          <Space size={8}>
            <Button
              onClick={onClose}
              style={{ height: 32, borderRadius: 6, borderColor: "#dce5e6" }}
            >
              {t.common.close}
            </Button>
            <Button
              type="primary"
              icon={<IconCircleCheck size={16} strokeWidth={1.8} />}
              style={{
                ...(selectedPoRowKeys.length > 0
                  ? {
                      background: "#008f89",
                      borderColor: "#008f89",
                      boxShadow: "0 2px 4px rgba(0, 143, 137, 0.2)",
                    }
                  : {}),
                height: 32,
                borderRadius: 6,
                fontWeight: 500,
              }}
              onClick={handleConfirmReconcile}
              disabled={selectedPoRowKeys.length === 0}
              loading={submittingReconcile}
            >
              {isEn
                ? `Add to Receipt (${selectedPoRowKeys.length})`
                : `Chọn vật tư (${selectedPoRowKeys.length})`}
            </Button>
          </Space>
        </div>
      }
    >
      <style>{`
        .stockin-reconcile-modal-table .ant-input-number-input {
          text-align: right !important;
        }
      `}</style>
      <div
        style={{
          marginBottom: 10,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <Space size={10}>
          <Input
            prefix={<IconSearch size={15} strokeWidth={1.8} style={{ color: "#94A3B8" }} />}
            placeholder={
              isEn
                ? "Search item code, name, budget code..."
                : "Tìm mã VT, tên vật tư, mã ngân sách..."
            }
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            allowClear
            style={{ width: 290, height: 32, borderRadius: 6, fontSize: 13 }}
          />
          {searchText.trim() && (
            <Text type="secondary" style={{ fontSize: 12.5 }}>
              {isEn ? "Found " : "Tìm thấy "}
              <strong style={{ color: "#008f89" }}>{filteredPoItems.length}</strong> / {poItems.length}
            </Text>
          )}
        </Space>

        <Button
          icon={<IconRefresh size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />}
          onClick={fetchPoReconcile}
          loading={loadingReconcile}
          style={{ height: 32, borderRadius: 6, borderColor: "#dce5e6", color: "#334155" }}
        >
          {isEn ? "Reload PO" : "Tải lại PO"}
        </Button>
      </div>

      <Table
        className="stockin-reconcile-modal-table erp-detail-table"
        tableLayout="fixed"
        bordered
        components={{ header: { cell: ResizableTitle } }}
        rowKey="_key"
        dataSource={filteredPoItems}
        columns={tableColumns as any}
        loading={loadingReconcile}
        size="small"
        pagination={false}
        scroll={{ x: scrollX, y: 400 }}
        summary={() => {
          if (filteredPoItems.length === 0) return null;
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
          return (
            <Table.Summary fixed>
              <Table.Summary.Row style={{ background: "#f7fbfa", fontWeight: 700 }}>
                <Table.Summary.Cell index={0} colSpan={leadingSpan} align="left">
                  <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                    {isEn ? "Σ Total" : "Σ Tổng cộng"}
                  </Text>
                </Table.Summary.Cell>
                {remaining.map((col: any, idx: number) => {
                  const index = leadingSpan + idx;
                  const key = String(col.key ?? col.dataIndex ?? index);
                  if (key === "PO_Qnty") {
                    return (
                      <Table.Summary.Cell key={key} index={index} align="right">
                        <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                          {summaryTotals.po.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                        </Text>
                      </Table.Summary.Cell>
                    );
                  }
                  if (key === "Total_Received_Qnty") {
                    return (
                      <Table.Summary.Cell key={key} index={index} align="right">
                        <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                          {summaryTotals.received.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                        </Text>
                      </Table.Summary.Cell>
                    );
                  }
                  if (key === "Remaining_Qnty") {
                    return (
                      <Table.Summary.Cell key={key} index={index} align="right">
                        <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                          {summaryTotals.remaining.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                        </Text>
                      </Table.Summary.Cell>
                    );
                  }
                  if (key === "Suggested_Qnty") {
                    return (
                      <Table.Summary.Cell key={key} index={index} align="right">
                        <Text strong style={{ color: "#008f89", fontSize: 12.5 }}>
                          {summaryTotals.selectedReceipt.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                        </Text>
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
    </Modal>
  );
}
