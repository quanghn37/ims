import React, { useMemo, useState, useEffect } from "react";
import { Button, Input, Popconfirm, Popover, Space, Table, Tooltip, Typography } from "antd";
import {
  IconFilter,
  IconPlus,
  IconRefresh,
  IconSearch,
} from "@tabler/icons-react";
import ActionIconButton from "@/components/common/ActionIconButton";
import { ContractItem } from "@/types";
import ResizableTitle from "@/components/table/ResizableTitle";
import { parseDateSafe } from "./types";
import { contractColumnFields } from "../_hooks/useContracts";
import ColumnFilterDropdown from "@/components/table/ColumnFilterDropdown";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import { useTranslation } from "@/locales/LanguageContext";
import { ApprovalBadge } from "@/components/common/ApprovalBadge";
import { usePaymentTerms } from "@/hooks/usePaymentTerms";

const { Text } = Typography;
type PaginationState = { current: number; pageSize: number; total: number };

interface ContractsTableProps {
  filteredContracts: ContractItem[];
  loading: boolean;
  searchKeyword: string;
  setSearchKeyword: (value: string) => void;
  columnFilters: Record<string, string>;
  setColumnFilters: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  pagination: PaginationState;
  isFiltering: boolean;
  columnSuggestions: Record<string, string[]>;
  storageKey: string;
  onRefresh: (page: number, pageSize: number) => void;
  onCreate: () => void;
  onEdit: (record: ContractItem) => void;
  onCreateAddendum: (record: ContractItem) => void;
  onDelete?: (record: ContractItem) => void;
}

export default function ContractsTable({
  filteredContracts,
  loading,
  searchKeyword,
  setSearchKeyword,
  columnFilters,
  setColumnFilters,
  pagination,
  isFiltering,
  columnSuggestions,
  storageKey,
  onRefresh,
  onCreate,
  onEdit,
  onCreateAddendum,
  onDelete,
}: ContractsTableProps) {
  const { t, language } = useTranslation();
  const isEn = language === "en";
  const [filterOpen, setFilterOpen] = useState(false);
  const { formatTerm } = usePaymentTerms(true);
  const initialMainColumns = useMemo(
    () => [
      {
        title: t.contract.code,
        dataIndex: "ContractCode",
        key: "ContractCode",
        width: 160,
        render: (val: string, r: ContractItem) => {
          const code = val || (r as any).Contractcode || (r as any).Code;
          if (!code) return <span>---</span>;
          return (
            <a
              href={`/contracts?id=${r.ContractId}`}
              onClick={(e) => {
                if (!e.ctrlKey && !e.metaKey && !e.shiftKey && e.button === 0) {
                  e.preventDefault();
                  onEdit(r);
                }
              }}
              style={{
                cursor: "pointer",
                fontWeight: 600,
                color: "#008f89",
                fontFamily: "monospace",
                fontSize: 13,
                textDecoration: "none",
              }}
              title={isEn ? "View contract detail (Ctrl+Click for new tab)" : "Xem chi tiết hợp đồng (Ctrl+Click mở tab mới)"}
            >
              {code}
            </a>
          );
        },
      },
      {
        title: t.contract.contractCategory,
        dataIndex: "S_Type",
        key: "S_Type",
        width: 100,
        align: "center" as const,
        render: (val: string, r: any) => {
          const type = val || r.s_type || r.S_type || r.ContractCategory || r.Category;
          if (!type) return <span style={{ color: "#a0aec0" }}>---</span>;
          return <span style={{ color: "#262626" }}>{String(type).trim()}</span>;
        },
      },
      {
        title: t.contract.mainContract,
        dataIndex: "MainCode",
        key: "MainCode",
        width: 220,
        ellipsis: true,
        render: (val: string, r: any) => {
          const text = val || r.MainContractCode || r.MainContractName || "---";
          return (
            <span title={text} style={{ fontFamily: "monospace", color: "#1e293b" }}>
              {text}
            </span>
          );
        },
      },
      {
        title: t.contract.vendor,
        dataIndex: "Venname",
        key: "Venname",
        width: 220,
        ellipsis: true,
        render: (_: any, record: any) => {
          const text = record.Venname || record.ClientName || record.CompanyName || record.VendorName || "---";
          return <span title={text}>{text}</span>;
        },
      },
      {
        title: t.contract.description,
        dataIndex: "Description",
        key: "Description",
        width: 260,
        ellipsis: true,
        render: (val: string, r: any) => {
          const text = val || r.Remarks || r.ContractName || "Hợp đồng cung cấp vật tư & thiết bị";
          return <span title={text}>{text}</span>;
        },
      },
      {
        title: t.contract.signDate,
        key: "ContractDate",
        width: 130,
        align: "center" as const,
        render: (_: any, record: any) => {
          const raw = record.ContractDate || record.Contractdate || record.SignDate || record.Signdate;
          const d = parseDateSafe(raw);
          return (
            <Text type="secondary">
              {d ? d.format("DD/MM/YYYY") : raw || "---"}
            </Text>
          );
        },
      },
      {
        title: t.contract.amount,
        dataIndex: "ContractedAmount",
        key: "ContractedAmount",
        width: 160,
        align: "right" as const,
        render: (val: number | null | undefined, r: any) => (
          <Text style={{ color: "#262626" }}>
            {Number(val ?? r.Amount ?? r.ContractedAmount ?? r.TotalAmount ?? 0).toLocaleString(isEn ? "en-US" : "vi-VN")}
          </Text>
        ),
      },
      {
        title: t.contract.paymentTerm,
        dataIndex: "PayTerms",
        key: "PayTerms",
        width: 180,
        render: (val: string, r: any) => {
          const rawVal = val || r.PaymentTerm || r.PayTermsId || r.PayTermId || r.PaytermId;
          const display = formatTerm(rawVal);
          return <Text title={display}>{display || "---"}</Text>;
        },
      },
      {
        title: t.contract.currency,
        dataIndex: "Currency",
        key: "Currency",
        width: 90,
        align: "center" as const,
        render: (val: string, r: any) => <span style={{ color: "#262626" }}>{val || r.Currency || "VND"}</span>,
      },
      {
        title: t.table.status,
        dataIndex: "StatusName",
        key: "StatusName",
        width: 120,
        align: "left" as const,
        render: (val: string, r: any) => {
          const raw = val ?? r.StatusCode ?? "";
          return <ApprovalBadge val={raw} record={r} customLabel={r.StatusName || (typeof val === "string" ? val : undefined)} />;
        },
      },
      {
        title: t.table.currentAssignee,
        dataIndex: "CurrentAssignee",
        key: "CurrentAssignee",
        width: 140,
        render: (val: string, r: any) => {
          const name = String(val || r.Assignee || r.CurrentRole || "").trim();
          const clean = name.toLowerCase();
          const isDone =
            !name ||
            clean === "đã hoàn tất" ||
            clean === "da hoan tat" ||
            clean === "hoàn tất" ||
            clean === "hoan tat" ||
            clean === "completed" ||
            clean === "done" ||
            clean === "finish" ||
            clean === "finished";

          if (isDone) {
            return null;
          }

          return (
            <span style={{ color: "#123443", fontSize: 13, fontWeight: 500 }}>
              {name}
            </span>
          );
        },
      },
      {
        title: t.table.createdDate,
        dataIndex: "CreatedDate",
        key: "CreatedDate",
        width: 120,
        align: "center" as const,
        render: (val: string, r: any) => {
          const raw = val || r.Contractdate || r.SignDate || r.CreatedDate;
          if (!raw) return "---";
          const d = parseDateSafe(raw);
          return d ? d.format("DD/MM/YYYY") : String(raw).substring(0, 10);
        },
      },
      {
        title: t.table.createdBy,
        dataIndex: "CreatedBy",
        key: "CreatedBy",
        width: 120,
        render: (val: string, r: any) => <span style={{ color: "#123443", fontSize: 13 }}>{val || r.Createdby || "Hệ thống"}</span>,
      },
      {
        key: "_spacer",
        title: "",
        width: undefined,
        render: () => null,
      },
      {
        title: t.table.action,
        key: "action",
        width: 76,
        align: "center" as const,
        fixed: "right" as const,
        cannotHide: true,
        onCell: () => ({ style: { padding: "4px 2px", whiteSpace: "nowrap" } }),
        render: (_: any, record: ContractItem) => {
          const statusCode = (record as any).StatusCode ?? (record as any).Status;
          const hasStatus =
            statusCode !== undefined &&
            statusCode !== null &&
            String(statusCode).trim() !== "";
          const isApproved = hasStatus && Number(statusCode) === 1;
          const isDraftRow = hasStatus && Number(statusCode) === 0;
          const isNotAddendum =
            String((record as any).IsAddendum ?? "").trim().toUpperCase() === "N";

          return (
            <Space size={4} wrap={false} onClick={(e) => e.stopPropagation()}>
              {isApproved && isNotAddendum && (
                <ActionIconButton
                  action="add"
                  tooltip={t.contract.createAddendumTooltip}
                  size="small"
                  onClick={() => onCreateAddendum(record)}
                />
              )}
              {isDraftRow && onDelete && (
                <Popconfirm
                  title={t.contract.deleteContract}
                  description={t.common.confirmDelete}
                  onConfirm={() => onDelete(record)}
                  okText={t.common.delete}
                  cancelText={t.common.cancel}
                  okButtonProps={{ danger: true }}
                >
                  <span>
                    <ActionIconButton
                      action="delete"
                      tooltip={t.common.delete}
                      size="small"
                    />
                  </span>
                </Popconfirm>
              )}
            </Space>
          );
        },
      },
    ],
    [onEdit, onCreateAddendum, onDelete, t, formatTerm, isEn]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns({
    tableKey: storageKey,
    columns: initialMainColumns as any,
    actionColumnKey: "action",
    defaultScrollX: 1650,
  });

  const [openFilterKey, setOpenFilterKey] = useState<string | null>(null);
  const [anchorRect, setAnchorRect] = useState<{ bottom: number; left: number; width: number } | null>(null);

  const activeColumnMeta = useMemo(() => {
    if (!openFilterKey) return null;
    const col = initialMainColumns.find((c) => (c.key || c.dataIndex) === openFilterKey);
    const label = typeof col?.title === "string" ? col.title : openFilterKey;
    const suggestions = columnSuggestions[openFilterKey] || [];
    return { label, suggestions };
  }, [openFilterKey, initialMainColumns, columnSuggestions]);

  useEffect(() => {
    if (!openFilterKey) return;
    const handleScroll = (e: Event) => {
      const target = e.target as HTMLElement;
      if (
        target &&
        typeof target.closest === "function" &&
        target.closest(".ant-popover")
      ) {
        return;
      }
      setOpenFilterKey(null);
      setAnchorRect(null);
    };
    window.addEventListener("scroll", handleScroll, true);
    return () => window.removeEventListener("scroll", handleScroll, true);
  }, [openFilterKey]);

  const mergedColumns = useMemo(
    () =>
      tableColumns.map((column: any) => {
        const key = String(column.key ?? column.dataIndex ?? "");
        if (key === "_spacer" || key === "action") {
          return column;
        }
        const searchable = key && contractColumnFields[key];
        if (!searchable) return column;
        const initialColumn = initialMainColumns.find(
          (c) => String(c.key || c.dataIndex) === key
        );
        const activeValue = columnFilters[key] || "";
        const rawTitle = typeof initialColumn?.title === "string" ? initialColumn.title : key;
        const titleNode = (
          <span
            className="column-title-clickable"
            onClick={(e) => {
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              setAnchorRect({
                bottom: rect.bottom,
                left: rect.left,
                width: rect.width,
              });
              setOpenFilterKey((prev) => (prev === key ? null : key));
            }}
            style={{
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              color: activeValue ? "#008f89" : "inherit",
              fontWeight: activeValue ? 600 : "inherit",
              userSelect: "none",
            }}
            title={`Bấm để tìm kiếm / lọc theo ${rawTitle}`}
          >
            <span>{rawTitle}</span>
            {activeValue && (
              <span
                style={{
                  display: "inline-block",
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  backgroundColor: "#008f89",
                  flexShrink: 0,
                }}
                title={`Đang lọc: "${activeValue}"`}
              />
            )}
          </span>
        );

        return {
          ...column,
          title: titleNode,
        };
      }),
    [tableColumns, initialMainColumns, columnFilters]
  );

  return (
    <div
      style={{
        background: "#FFFFFF",
        padding: 0,
        flex: 1,
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
        boxSizing: "border-box",
      }}
    >
      {/* STYLE OVERRIDES DÀNH CHO CỘT TÌM KIẾM THEO TIÊU ĐỀ */}
      <style>{`
        .contract-main-table .column-title-clickable {
          transition: color 0.15s ease;
        }
        .contract-main-table .ant-table-thead > tr > th:hover .column-title-clickable {
          color: #008f89 !important;
        }
      `}</style>

      {/* TOOLBAR HEADER - LIỀN MẠCH, KHÔNG TRÙNG LẶP TIÊU ĐỀ */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 10,
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", flex: 1, minWidth: 260 }}>
          <Input
            placeholder={t.contract.searchPlaceholder}
            prefix={<IconSearch size={15} strokeWidth={1.8} style={{ color: "#94A3B8" }} />}
            value={searchKeyword}
            onChange={(event) => setSearchKeyword(event.target.value)}
            allowClear
            style={{
              width: 280,
              height: 34,
              borderRadius: 6,
              borderColor: "#dce5e6",
              fontSize: 13,
              color: "#123443",
            }}
          />
          {Object.entries(columnFilters)
            .filter(([, val]) => Boolean(val && val.trim()))
            .map(([key, val]) => (
              <span
                key={key}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "2px 8px",
                  borderRadius: 4,
                  background: "#f1f5f9",
                  border: "1px solid #dce5e6",
                  fontSize: 12,
                  color: "#334155",
                }}
              >
                <strong style={{ color: "#008f89" }}>{val}</strong>
                <button
                  type="button"
                  onClick={() =>
                    setColumnFilters((prev) => {
                      const next = { ...prev };
                      delete next[key];
                      return next;
                    })
                  }
                  style={{
                    border: "none",
                    background: "transparent",
                    cursor: "pointer",
                    color: "#64748b",
                    padding: 0,
                    lineHeight: 1,
                    fontSize: 13,
                  }}
                >
                  ×
                </button>
              </span>
            ))}
          {isFiltering && (
            <button
              type="button"
              onClick={() => { setSearchKeyword(""); setColumnFilters({}); }}
              style={{
                border: "none",
                background: "transparent",
                color: "#008f89",
                fontSize: 12.5,
                fontWeight: 500,
                cursor: "pointer",
                padding: "0 4px",
              }}
            >
              {t.common.clearFilter}
            </button>
          )}
        </div>

        <Space size={6}>
          <Tooltip title={t.common.refresh}>
            <Button
              icon={<IconRefresh size={16} strokeWidth={1.8} style={{ color: "#475569" }} />}
              onClick={() => onRefresh(pagination.current, pagination.pageSize)}
              style={{
                width: 34,
                height: 34,
                borderRadius: 6,
                borderColor: "#dce5e6",
                background: "#FFFFFF",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            />
          </Tooltip>
          <Popover
            open={filterOpen}
            onOpenChange={setFilterOpen}
            trigger="click"
            placement="bottomRight"
            title={
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minWidth: 260 }}>
                <span style={{ fontWeight: 700, color: "#123443" }}>{isEn ? "Filter" : "Bộ lọc"}</span>
                {Object.values(columnFilters).some(Boolean) && (
                  <button
                    type="button"
                    onClick={() => setColumnFilters({})}
                    style={{ border: "none", background: "transparent", color: "#008f89", fontSize: 12, cursor: "pointer" }}
                  >
                    {t.common.clearFilter}
                  </button>
                )}
              </div>
            }
            content={
              <div style={{ width: 280, display: "flex", flexDirection: "column", gap: 10, paddingTop: 4 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 4 }}>
                    {isEn ? "Contract Code" : "Số hợp đồng"}
                  </div>
                  <Input
                    size="small"
                    allowClear
                    value={columnFilters.ContractCode || ""}
                    onChange={(e) => setColumnFilters((prev) => ({ ...prev, ContractCode: e.target.value }))}
                    placeholder={isEn ? "Enter contract code..." : "Nhập số hợp đồng..."}
                  />
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 4 }}>
                    {isEn ? "Supplier" : "Nhà cung cấp"}
                  </div>
                  <Input
                    size="small"
                    allowClear
                    value={columnFilters.SupplierName || ""}
                    onChange={(e) => setColumnFilters((prev) => ({ ...prev, SupplierName: e.target.value }))}
                    placeholder={isEn ? "Enter supplier..." : "Nhập tên nhà cung cấp..."}
                  />
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 4 }}>
                    {isEn ? "Status" : "Trạng thái"}
                  </div>
                  <Input
                    size="small"
                    allowClear
                    value={columnFilters.StatusName || ""}
                    onChange={(e) => setColumnFilters((prev) => ({ ...prev, StatusName: e.target.value }))}
                    placeholder={isEn ? "Enter status..." : "Nhập trạng thái..."}
                  />
                </div>
              </div>
            }
          >
            <Tooltip title={isEn ? "Filter" : "Bộ lọc"}>
              <Button
                icon={
                  <IconFilter
                    size={16}
                    strokeWidth={1.8}
                    style={{ color: Object.values(columnFilters).some(Boolean) ? "#008f89" : "#475569" }}
                  />
                }
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 6,
                  borderColor: Object.values(columnFilters).some(Boolean) ? "#008f89" : "#dce5e6",
                  background: Object.values(columnFilters).some(Boolean) ? "#f0fdfa" : "#FFFFFF",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              />
            </Tooltip>
          </Popover>
          <Button
            type="primary"
            icon={<IconPlus size={16} strokeWidth={2} />}
            style={{
              background: "#008f89",
              borderColor: "#008f89",
              height: 36,
              borderRadius: 8,
              fontSize: 13.5,
              fontWeight: 500,
              color: "#FFFFFF",
              boxShadow: "0 2px 4px rgba(0, 143, 137, 0.2)",
            }}
            onClick={onCreate}
          >
            {t.common.createContract}
          </Button>
        </Space>
      </div>

      <Table
        className="contract-main-table erp-full-table"
        size="small"
        bordered
        tableLayout="fixed"
        components={{ header: { cell: ResizableTitle } }}
        dataSource={filteredContracts}
        columns={mergedColumns}
        rowKey={(record) => record.ContractId ?? record.ContractID ?? record.Id ?? record.ID ?? record.ContractCode ?? record.Code ?? JSON.stringify(record)}
        loading={loading}
        scroll={{ x: scrollX, y: "100%" }}
        onRow={(record) => ({
          onDoubleClick: () => onEdit(record),
          style: { cursor: "pointer" },
        })}
        summary={(pageData) => {
          if (!pageData || pageData.length === 0) return null;
          const totalAmount = pageData.reduce(
            (sum, r: any) => sum + Number(r.ContractedAmount ?? r.Amount ?? r.TotalAmount ?? 0),
            0
          );
          const amountIdx = mergedColumns.findIndex(
            (col: any) => String(col.key ?? col.dataIndex ?? "") === "ContractedAmount"
          );
          const leadingSpan = amountIdx > 0 ? amountIdx : 1;
          const remainingCols = mergedColumns.slice(leadingSpan);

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
                  if (key === "ContractedAmount") {
                    return (
                      <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                        <Text strong style={{ color: "#008f89", fontSize: 12.5 }}>
                          {totalAmount.toLocaleString(isEn ? "en-US" : "vi-VN")}
                        </Text>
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
          total: Object.values(columnFilters).some(Boolean)
            ? filteredContracts.length
            : pagination.total,
          onChange: (page, pageSize) => onRefresh(page, pageSize),
          showSizeChanger: true,
          pageSizeOptions: ["100", "200", "500", "1000"],
          showTotal: (total, range) => `${range[0]}–${range[1]} / ${total} ${t.table.records}`,
        }}
      />

      {/* SINGLE POPOVER DUY NHẤT NGOÀI TABLE */}
      <Popover
        open={Boolean(openFilterKey && anchorRect)}
        onOpenChange={(visible) => {
          if (!visible) {
            setOpenFilterKey(null);
            setAnchorRect(null);
          }
        }}
        trigger={[]}
        placement="bottomLeft"
        overlayStyle={{ zIndex: 1050 }}
        content={
          openFilterKey && activeColumnMeta ? (
            <ColumnFilterDropdown
              colKey={openFilterKey}
              label={activeColumnMeta.label}
              value={columnFilters[openFilterKey] || ""}
              suggestions={activeColumnMeta.suggestions}
              close={() => {
                setOpenFilterKey(null);
                setAnchorRect(null);
              }}
              onApply={(val) => {
                const trimmed = val ? val.trim() : "";
                setColumnFilters((previous) => {
                  if (!trimmed) {
                    const next = { ...previous };
                    delete next[openFilterKey];
                    return next;
                  }
                  return { ...previous, [openFilterKey]: trimmed };
                });
                setOpenFilterKey(null);
                setAnchorRect(null);
              }}
              onClear={() => {
                setColumnFilters((previous) => {
                  const next = { ...previous };
                  delete next[openFilterKey];
                  return next;
                });
                setOpenFilterKey(null);
                setAnchorRect(null);
              }}
            />
          ) : null
        }
      >
        {anchorRect ? (
          <div
            style={{
              position: "fixed",
              top: anchorRect.bottom,
              left: anchorRect.left,
              width: anchorRect.width,
              height: 1,
              pointerEvents: "none",
            }}
          />
        ) : null}
      </Popover>
    </div>
  );
}
