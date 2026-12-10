"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Modal,
  Table,
  Button,
  Input,
  InputNumber,
  Select,
  Typography,
  Space,
  message,
} from "antd";
import { AuditOutlined, PlusOutlined, SearchOutlined } from "@ant-design/icons";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import ApprovalBadge from "@/components/common/ApprovalBadge";
import { useTranslation } from "@/locales/LanguageContext";

const { Text } = Typography;

interface PriceCompareDrawerProps {
  open: boolean;
  onClose: () => void;
  selectedOrderId?: any;
  priceCompareItems: any[];
  loadingPriceCompare: boolean;
  selectedPriceCompareKeys: React.Key[];
  setSelectedPriceCompareKeys: (keys: React.Key[]) => void;
  priceCompareStartProcess?: boolean;
  setPriceCompareStartProcess?: (v: boolean) => void;
  submittingPriceCompare: boolean;
  onChangeQnty: (itemId: any, qnty: number) => void;
  onChangeOrgcode?: (itemId: any, orgCode: string, orgName: string) => void;
  onAddSelectedToOrder: () => void;
  existingItemIds?: Set<string>;
  budgetList?: any[];
  loadingBudgetList?: boolean;
}

export default function PriceCompareDrawer({
  open,
  onClose,
  selectedOrderId,
  priceCompareItems,
  loadingPriceCompare,
  selectedPriceCompareKeys,
  setSelectedPriceCompareKeys,
  submittingPriceCompare,
  onChangeQnty,
  onChangeOrgcode,
  onAddSelectedToOrder,
  existingItemIds,
  budgetList = [],
}: PriceCompareDrawerProps) {
  const { t, language } = useTranslation();
  const budgetOptions = useMemo(() => {
    return (budgetList || []).map((b: any) => {
      const code = (b.OrgCode || b.Orgcode || b.WBS || "").trim();
      const desc = (b.Description || b.ItemName || "").trim();
      const fullLabel = code && desc ? `${code} - ${desc}` : code || desc;
      return {
        value: code,
        label: (
          <div title={fullLabel} style={{ whiteSpace: "normal", wordBreak: "break-word", lineHeight: "1.3", padding: "2px 0" }}>
            <span style={{ fontWeight: 600, color: "#008f89" }}>{code}</span>
            {desc && <span style={{ color: "#595959", marginLeft: 6 }}>- {desc}</span>}
          </div>
        ),
        searchKey: fullLabel.toLowerCase(),
      };
    });
  }, [budgetList]);

  const [searchText, setSearchText] = useState("");
  const [expandedRowKeys, setExpandedRowKeys] = useState<React.Key[]>([]);
  const [bulkOrgcode, setBulkOrgcode] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!open) {
      setSearchText("");
      setBulkOrgcode(undefined);
    }
  }, [open]);

  const handleApplyBulkOrgcode = () => {
    if (!bulkOrgcode) return;
    if (selectedPriceCompareKeys.length === 0) {
      message.warning(
        language === "en"
          ? "Please select at least 1 material row first"
          : "Vui lòng chọn ít nhất 1 dòng vật tư trước"
      );
      return;
    }
    const cleanVal = String(bulkOrgcode).trim();
    const matched = budgetList?.find((b: any) => {
      const code = (b.OrgCode || b.Orgcode || b.WBS || "").trim();
      return code === cleanVal;
    });
    const orgName = matched ? (matched.Description || matched.ItemName || "").trim() : "";
    selectedPriceCompareKeys.forEach((key) => {
      if (!String(key).startsWith("group_")) {
        onChangeOrgcode?.(key, cleanVal, orgName);
      }
    });
    message.success(
      language === "en"
        ? `Applied Orgcode ${cleanVal} to ${selectedPriceCompareKeys.length} selected rows`
        : `Đã áp dụng Orgcode ${cleanVal} cho ${selectedPriceCompareKeys.length} dòng đã chọn`
    );
  };

  const filteredItems = useMemo(() => {
    if (!searchText.trim()) return priceCompareItems || [];
    const term = searchText.trim().toLowerCase();
    return (priceCompareItems || []).filter((item: any) => {
      const name = String(item.ItemName || item.Description || "").toLowerCase();
      const code = String(item.ItemCode || item.MaterialId || item.ItemId || "").toLowerCase();
      const contractCode = String(item.ContractCode || "").toLowerCase();
      return name.includes(term) || code.includes(term) || contractCode.includes(term);
    });
  }, [priceCompareItems, searchText]);

  const groupedData = useMemo(() => {
    const groups = new Map<string, any[]>();
    for (const item of filteredItems) {
      const code = String(item.ContractCode || "").trim() || (language === "en" ? "Other" : "Khác");
      if (!groups.has(code)) groups.set(code, []);
      groups.get(code)!.push(item);
    }
    return Array.from(groups.entries()).map(([contractCode, children]) => ({
      _rowKey: `group_${contractCode}`,
      _isGroup: true,
      ContractCode: contractCode,
      children,
    }));
  }, [filteredItems, language]);

  useEffect(() => {
    setExpandedRowKeys(groupedData.map((g) => g._rowKey));
  }, [groupedData]);

  const basePriceCompareColumns = useMemo(
    () => [
      {
        title: t.table.itemCode || (language === "en" ? "Item Code" : "Mã VT"),
        dataIndex: "ItemCode",
        key: "ItemCode",
        width: 145,
        cannotHide: true,
        render: (_: any, r: any) => {
          if (r._isGroup) {
            return (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  minWidth: 0,
                  overflow: "hidden",
                  whiteSpace: "nowrap",
                  verticalAlign: "middle",
                }}
              >
                <strong style={{ color: "#008f89", fontSize: 13, fontFamily: "monospace", flexShrink: 0 }}>
                  {r.ContractCode}
                </strong>
              </span>
            );
          }
          const itemCode = r.ItemCode || (r.MaterialId ? String(r.MaterialId) : "");
          return (
            <span
              style={{
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                fontSize: 12.5,
                color: itemCode ? "#1e293b" : "#94A3B8",
              }}
            >
              {itemCode ? String(itemCode).replace(/^\(|\)$/g, "") : "---"}
            </span>
          );
        },
      },
      {
        title: t.table.itemName || (language === "en" ? "Material Name" : "Tên vật tư"),
        dataIndex: "ItemName",
        key: "ItemName",
        width: 220,
        render: (val: string, r: any) => {
          if (r._isGroup) return null;
          const rId = String(r.MaterialId ?? r.ItemId ?? r.ItemCode ?? "");
          const isAlreadyAdded = existingItemIds?.has(rId);
          return (
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", lineHeight: "18px" }}>
              <span style={{ fontWeight: 400, color: "#123443", fontSize: 12.5 }}>
                {val || r.Description || "---"}
              </span>
              {isAlreadyAdded && (
                <ApprovalBadge
                  val={1}
                  customLabel={language === "en" ? "Already in Order" : "Đã có trong ĐH"}
                />
              )}
            </div>
          );
        },
      },
      {
        title: t.lov.colUnit,
        dataIndex: "UomCode",
        key: "UomCode",
        width: 60,
        align: "center" as const,
        render: (val: string, r: any) => (r._isGroup ? null : val || r.Unit || "---"),
      },
      {
        title: language === "en" ? "Quantity" : "Số lượng",
        dataIndex: "Qnty",
        key: "Qnty",
        align: "right" as const,
        width: 85,
        render: (val: number, r: any) =>
          r._isGroup ? null : Number(val || 0).toLocaleString(language === "en" ? "en-US" : "vi-VN"),
      },
      {
        title: t.itemDrawer.unitPrice,
        dataIndex: "UnitPrice",
        key: "UnitPrice",
        align: "right" as const,
        width: 100,
        render: (val: number, r: any) =>
          r._isGroup ? null : Number(val || 0).toLocaleString(language === "en" ? "en-US" : "vi-VN"),
      },
      {
        title: language === "en" ? "Budget Code *" : "Mã ngân sách *",
        dataIndex: "Orgcode",
        key: "Orgcode",
        width: 205,
        render: (_: any, record: any) => {
          if (record._isGroup) return null;
          const id = record._rowKey ?? record.ContractSubmissionId ?? record.SourceId ?? record.MaterialId ?? record.ItemId;
          const isSelected = selectedPriceCompareKeys.some((k) => String(k) === String(id));
          const hasError = isSelected && !record.Orgcode;
          return (
            <Select
              size="small"
              status={hasError ? "error" : undefined}
              showSearch
              allowClear
              placeholder={language === "en" ? "Select Orgcode / WBS... *" : "Chọn Orgcode / WBS... *"}
              value={record.Orgcode || undefined}
              onChange={(val) => {
                const cleanVal = String(val || "").trim();
                const matched = budgetList?.find((b: any) => {
                  const code = (b.OrgCode || b.Orgcode || b.WBS || "").trim();
                  return code === cleanVal;
                });
                const orgName = matched ? (matched.Description || matched.ItemName || "").trim() : "";
                onChangeOrgcode?.(id, cleanVal, orgName);
              }}
              options={budgetOptions}
              filterOption={(input, option: any) =>
                String(option?.searchKey ?? "").includes(input.toLowerCase())
              }
              style={{ width: "100%" }}
              popupMatchSelectWidth={320}
              styles={{ popup: { root: { width: 320, maxWidth: 350, maxHeight: 300, overflowY: "auto" } } }}
            />
          );
        },
      },
      {
        title: language === "en" ? "Order Qty" : "SL đơn hàng",
        key: "OrderQnty",
        align: "right" as const,
        width: 105,
        render: (_: any, record: any) => {
          if (record._isGroup) return null;
          const id = record._rowKey ?? record.ContractSubmissionId ?? record.SourceId ?? record.MaterialId ?? record.ItemId;
          const rId = String(record.MaterialId ?? record.ItemId ?? record.ItemCode ?? "");
          const isAlreadyAdded = existingItemIds?.has(rId);
          return (
            <InputNumber
              size="small"
              min={0}
              disabled={isAlreadyAdded}
              value={record.OrderQnty}
              onChange={(v) => onChangeQnty(id, Number(v || 0))}
              style={{ width: "100%" }}
              formatter={(val) => `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
              parser={(val) => Number(val?.replace(/,/g, "") || 0) as any}
            />
          );
        },
      },
      {
        title: t.itemDrawer.totalPrice,
        key: "TotalAmount",
        align: "right" as const,
        width: 115,
        render: (_: any, record: any) => {
          if (record._isGroup) return null;
          const total = Number(record.UnitPrice || 0) * Number(record.OrderQnty || 0);
          return <Text style={{ color: "#123443" }}>{total.toLocaleString(language === "en" ? "en-US" : "vi-VN")}</Text>;
        },
      },
    ],
    [budgetList, budgetOptions, existingItemIds, onChangeOrgcode, onChangeQnty, language, t, selectedPriceCompareKeys]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns({
    tableKey: "PRICE_COMPARE_COL_WIDTHS_V4",
    columns: basePriceCompareColumns as any,
    defaultScrollX: 1035,
  });

  const mergedColumns = useMemo(() => {
    const totalCols = tableColumns.length;
    return tableColumns.map((col: any, index: number) => ({
      ...col,
      onCell: (r: any) => ({
        colSpan: r._isGroup ? (index === 0 ? totalCols : 0) : 1,
      }),
    }));
  }, [tableColumns]);

  const { selectedTotalQty, selectedTotalAmount } = useMemo(() => {
    let q = 0;
    let amt = 0;
    (priceCompareItems || []).forEach((it: any) => {
      const id = String(it._rowKey ?? it.ContractSubmissionId ?? it.SourceId ?? it.MaterialId ?? it.ItemId);
      if (selectedPriceCompareKeys.some((k) => String(k) === id)) {
        const orderQ = Number(it.OrderQnty || 0);
        q += orderQ;
        amt += orderQ * Number(it.UnitPrice || 0);
      }
    });
    return { selectedTotalQty: q, selectedTotalAmount: amt };
  }, [priceCompareItems, selectedPriceCompareKeys]);

  return (
    <Modal
      title={
        <Space>
          <AuditOutlined style={{ color: "#008f89" }} />
          <Text strong style={{ fontSize: 15, color: "#123443" }}>
            {language === "en"
              ? `Reconcile from Contract ${selectedOrderId ? `- Purchase Order #${selectedOrderId}` : ""}`
              : `Đối chiếu từ hợp đồng ${selectedOrderId ? `- Đơn hàng PO #${selectedOrderId}` : ""}`}
          </Text>
        </Space>
      }
      open={open}
      onCancel={onClose}
      width={1280}
      centered
      wrapStyle={{ paddingLeft: 60, boxSizing: "border-box" }}
      style={{ maxWidth: "calc(100vw - 100px)" }}
      footer={
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <Space size="middle">
            <Text type="secondary" style={{ fontSize: 12.5 }}>
              {language === "en" ? "Selected: " : "Đã chọn: "}
              <strong style={{ color: "#008f89" }}>{selectedPriceCompareKeys.length}</strong>{" "}
              {language === "en" ? "materials" : "vật tư"}
              {selectedTotalAmount > 0 && (
                <span style={{ marginLeft: 8, color: "#123443" }}>
                  | {language === "en" ? "Total: " : "Thành tiền: "}
                  <strong style={{ color: "#008f89" }}>
                    {selectedTotalAmount.toLocaleString(language === "en" ? "en-US" : "vi-VN")}
                  </strong>
                </span>
              )}
            </Text>
          </Space>
          <Space size={8}>
            <Button
              onClick={onClose}
              style={{ borderRadius: 6, height: 32, borderColor: "#dce5e6" }}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              style={{
                ...(selectedPriceCompareKeys.length > 0
                  ? { background: "#008f89", borderColor: "#008f89" }
                  : {}),
                borderRadius: 6,
                height: 32,
                fontWeight: 500,
              }}
              loading={submittingPriceCompare}
              disabled={selectedPriceCompareKeys.length === 0}
              onClick={onAddSelectedToOrder}
            >
              {language === "en" ? "Add to Order" : "Thêm vào đơn hàng"}
            </Button>
          </Space>
        </div>
      }
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <Space size={10} wrap>
          <Input
            placeholder={language === "en" ? "Search contract code, item name, code..." : "Tìm số HĐ, tên, mã vật tư..."}
            prefix={<SearchOutlined style={{ color: "#94A3B8", fontSize: 15 }} />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            allowClear
            style={{
              width: 280,
              height: 32,
              borderRadius: 6,
              borderColor: "#dce5e6",
              fontSize: 13,
              color: "#123443",
            }}
          />
          {searchText.trim() && (
            <Text type="secondary" style={{ fontSize: 12.5 }}>
              {language === "en" ? "Found " : "Tìm thấy "}
              <Text strong style={{ color: "#008f89" }}>{filteredItems.length}</Text> / {priceCompareItems.length}
            </Text>
          )}
        </Space>

        <Space size={8} wrap>
          {budgetOptions.length > 0 && (
            <>
              <Select
                showSearch
                allowClear
                placeholder={
                  language === "en"
                    ? "Bulk apply Budget Code (Orgcode)..."
                    : "Áp nhanh mã ngân sách (Orgcode)..."
                }
                value={bulkOrgcode}
                onChange={setBulkOrgcode}
                options={budgetOptions}
                filterOption={(input, option: any) =>
                  String(option?.searchKey ?? "").includes(input.toLowerCase())
                }
                style={{ width: 250, height: 32 }}
                popupMatchSelectWidth={340}
                styles={{ popup: { root: { maxHeight: 300, overflowY: "auto" } } }}
              />
              <Button
                onClick={handleApplyBulkOrgcode}
                disabled={!bulkOrgcode || selectedPriceCompareKeys.length === 0}
                style={{
                  ...(bulkOrgcode && selectedPriceCompareKeys.length > 0
                    ? { borderColor: "#008f89", color: "#008f89" }
                    : {}),
                  borderRadius: 6,
                  height: 32,
                  fontSize: 12.5,
                  fontWeight: 500,
                }}
              >
                {language === "en"
                  ? `Apply (${selectedPriceCompareKeys.length})`
                  : `Áp dụng (${selectedPriceCompareKeys.length})`}
              </Button>
            </>
          )}

          {groupedData.length > 0 && (
            <Button
              size="small"
              onClick={() => {
                if (expandedRowKeys.length >= groupedData.length) {
                  setExpandedRowKeys([]);
                } else {
                  setExpandedRowKeys(groupedData.map((g) => g._rowKey));
                }
              }}
              style={{ borderColor: "#dce5e6", borderRadius: 6, height: 32, color: "#334155", padding: "0 10px" }}
            >
              {expandedRowKeys.length >= groupedData.length
                ? (language === "en" ? "Collapse All" : "Thu gọn")
                : (language === "en" ? "Expand All" : "Mở rộng")}
            </Button>
          )}
        </Space>
      </div>
      <style>{`
        .price-compare-tree-table .ant-table-row-level-0 td {
          background: #eef8f6 !important;
          font-weight: 600 !important;
          padding: 6px 8px !important;
          white-space: nowrap !important;
          vertical-align: middle !important;
        }
        .price-compare-tree-table .ant-table-row-level-0:hover td {
          background: #e0f2ef !important;
        }
        .price-compare-tree-table .ant-input-number-input {
          text-align: right !important;
        }
        .price-compare-tree-table .ant-table-row-indent,
        .price-compare-tree-table .ant-table-row-expand-icon-spaced {
          display: none !important;
          width: 0 !important;
          min-width: 0 !important;
          max-width: 0 !important;
          margin: 0 !important;
          padding: 0 !important;
        }
      `}</style>
      <Table
        className="price-compare-tree-table erp-detail-table"
        tableLayout="fixed"
        bordered
        components={{ header: { cell: ResizableTitle } }}
        dataSource={groupedData}
        columns={mergedColumns as any}
        rowKey={(r: any) => String(r._rowKey ?? r.ContractSubmissionId ?? r.SourceId ?? r.MaterialId ?? r.ItemId)}
        loading={loadingPriceCompare}
        pagination={false}
        size="small"
        scroll={{ x: scrollX, y: 420 }}
        summary={() => {
          if (filteredItems.length === 0) return null;
          // +1 offset cho cột selection checkbox của AntD
          const summaryValueKeys = new Set(["OrderQnty", "TotalAmount"]);
          const firstSummaryIdx = mergedColumns.findIndex((col: any) =>
            summaryValueKeys.has(String(col.key ?? col.dataIndex ?? ""))
          );
          const leadingSpan = (firstSummaryIdx > 0 ? firstSummaryIdx : 1) + 1;
          const remainingCols = mergedColumns.slice(firstSummaryIdx > 0 ? firstSummaryIdx : 1);
          const numLocale = language === "en" ? "en-US" : "vi-VN";

          return (
            <Table.Summary fixed>
              <Table.Summary.Row style={{ background: "#f7fbfa", fontWeight: 700 }}>
                <Table.Summary.Cell index={0} colSpan={leadingSpan} align="left">
                  <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                    {language === "en" ? "Σ Total (Selected)" : "Σ Tổng cộng (Đã chọn)"}
                  </Text>
                </Table.Summary.Cell>
                {remainingCols.map((col: any, idx: number) => {
                  const index = leadingSpan + idx;
                  const key = String(col.key ?? col.dataIndex ?? index);
                  if (key === "OrderQnty") {
                    return (
                      <Table.Summary.Cell key={key} index={index} align="right">
                        <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                          {selectedTotalQty.toLocaleString(numLocale)}
                        </Text>
                      </Table.Summary.Cell>
                    );
                  }
                  if (key === "TotalAmount") {
                    return (
                      <Table.Summary.Cell key={key} index={index} align="right">
                        <Text strong style={{ color: "#008f89", fontSize: 12.5 }}>
                          {selectedTotalAmount.toLocaleString(numLocale)}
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
        expandable={{
          indentSize: 0,
          expandedRowKeys,
          onExpandedRowsChange: (keys) => setExpandedRowKeys([...keys]),
          expandRowByClick: false,
          expandIcon: ({ expanded, onExpand, record }: any) => {
            if (!record._isGroup) return null;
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
        rowSelection={{
          checkStrictly: false,
          selectedRowKeys: selectedPriceCompareKeys,
          onChange: (keys) =>
            setSelectedPriceCompareKeys(
              keys.filter((k) => !String(k).startsWith("group_"))
            ),
          getCheckboxProps: (record: any) => {
            if (record._isGroup) {
              const children = record.children || [];
              const allChildrenDisabled =
                children.length > 0 &&
                children.every((c: any) => {
                  const rId = String(c.MaterialId ?? c.ItemId ?? c.ItemCode ?? "");
                  return existingItemIds?.has(rId);
                });
              return { disabled: allChildrenDisabled };
            }
            const rId = String(record.MaterialId ?? record.ItemId ?? record.ItemCode ?? "");
            const isAlreadyAdded = existingItemIds?.has(rId);
            return {
              disabled: isAlreadyAdded,
            };
          },
        }}
      />
    </Modal>
  );
}
