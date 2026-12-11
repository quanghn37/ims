import React, { useMemo, useState, useEffect } from "react";
import { Button, Input, Popconfirm, Popover, Space, Table, Typography } from "antd";
import {
  IconCircleX,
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
          const isApproved = hasStatus && Number(statusCode) === 3;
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
          marginBottom: 14,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Input
            placeholder={t.contract.searchPlaceholder}
            prefix={<IconSearch size={16} strokeWidth={1.8} style={{ color: "#94A3B8" }} />}
            value={searchKeyword}
            onChange={(event) => setSearchKeyword(event.target.value)}
            allowClear
            style={{
              width: 280,
              height: 36,
              borderRadius: 8,
              borderColor: "#dce5e6",
              fontSize: 13.5,
              color: "#123443",
            }}
          />
          {isFiltering && (
            <Button
              icon={<IconCircleX size={15} strokeWidth={1.8} style={{ color: "#EF4444" }} />}
              onClick={() => { setSearchKeyword(""); setColumnFilters({}); }}
              style={{
                height: 36,
                borderRadius: 8,
                borderColor: "#FED7AA",
                background: "#FFF7ED",
                color: "#F97316",
                fontSize: 13,
                fontWeight: 500,
              }}
            >
              {t.common.clearFilter}
            </Button>
          )}
        </div>

        <Space size={10}>
          <Button
            icon={<IconRefresh size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />}
            onClick={() => onRefresh(pagination.current, pagination.pageSize)}
            style={{
              height: 36,
              borderRadius: 8,
              borderColor: "#dce5e6",
              background: "#FFFFFF",
              color: "#334155",
              fontSize: 13.5,
              fontWeight: 500,
            }}
          >
            {t.common.refresh}
          </Button>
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
