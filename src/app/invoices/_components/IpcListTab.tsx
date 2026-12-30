"use client";

import React, { useState, useMemo, useCallback, useEffect } from "react";
import { Table, Input, Select, DatePicker, Button, Space, Popover, Pagination } from "antd";
import type { ColumnsType } from "antd/es/table";
import { IconSearch, IconRefresh, IconPlus, IconX, IconFilter } from "@tabler/icons-react";
import dayjs from "dayjs";
import { renderStatusBadge, getStatusLabel } from "@/config/statusConfig";
import { useTranslation } from "@/locales/LanguageContext";
import ResizableTitle from "@/components/table/ResizableTitle";
import ColumnFilterDropdown from "@/components/table/ColumnFilterDropdown";
import { IpcRecord } from "../types";

const { RangePicker } = DatePicker;

const STORAGE_KEY_IPC_LIST_COL_WIDTHS = "IPC_LIST_COL_WIDTHS";

const defaultColWidths: Record<string, number> = {
  stt: 55,
  IpcId: 110,
  PONo: 145,
  ContractCode: 185,
  VendorName: 230,
  Type: 115,
  DocDate: 110,
  CreatedDate: 110,
  Description: 240,
  ProposedAmount: 130,
  ApprovedAmount: 130,
  StatusName: 130,
  IsAssigned: 95,
  VContractStatus: 120,
  CurrentAssignee: 140,
};

interface IpcListTabProps {
  ipcList: IpcRecord[];
  totalRows?: number;
  pageNum?: number;
  pageSize?: number;
  loading: boolean;
  onRefresh: () => void;
  onFilterChange?: (filters: {
    ApprovalStatus?: string;
    FromDate?: string;
    ToDate?: string;
    Keyword?: string;
    PageNum?: number;
    PageSize?: number;
  }) => void;
  onSelectIpc: (ipc: IpcRecord) => void;
  onNavigateToTab2: () => void;
}

export const IpcListTab: React.FC<IpcListTabProps> = ({
  ipcList,
  totalRows = 0,
  pageNum = 1,
  pageSize = 50,
  loading,
  onRefresh,
  onFilterChange,
  onSelectIpc,
  onNavigateToTab2,
}) => {
  const { t, language } = useTranslation();
  const [contractKeyword, setContractKeyword] = useState("");
  const [searchKeyword, setSearchKeyword] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);

  // Bộ lọc theo nhãn từng cột (Filter on header label)
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>({});
  const [openFilterKey, setOpenFilterKey] = useState<string | null>(null);
  const [anchorRect, setAnchorRect] = useState<{ bottom: number; left: number; width: number } | null>(null);

  // Quản lý kéo dãn cột & lưu vào localStorage
  const [colWidths, setColWidths] = useState<Record<string, number>>(() => {
    if (typeof window === "undefined") return defaultColWidths;
    try {
      const saved = localStorage.getItem(STORAGE_KEY_IPC_LIST_COL_WIDTHS);
      if (saved) return { ...defaultColWidths, ...JSON.parse(saved) };
    } catch (e) {
      console.warn("Lỗi đọc cấu hình kích thước cột danh sách IPC:", (e as { message?: unknown })?.message || e);
    }
    return defaultColWidths;
  });

  const handleResize = useCallback(
    (colKey: string) => (_: any, { size }: { size: { width: number } }) => {
      setColWidths((prev) => {
        const updated = { ...prev, [colKey]: Math.max(size.width, 40) };
        try {
          localStorage.setItem(STORAGE_KEY_IPC_LIST_COL_WIDTHS, JSON.stringify(updated));
        } catch {
          // Best-effort: Lưu độ rộng cột vào localStorage
        }
        return updated;
      });
    },
    []
  );

  const formatVnd = (num?: number | null) => {
    if (num === undefined || num === null) return "---";
    return new Intl.NumberFormat("vi-VN").format(num);
  };

  const triggerApiFilter = useCallback(
    (overrides?: {
      contractKw?: string;
      searchKw?: string;
      status?: string;
      dates?: [dayjs.Dayjs | null, dayjs.Dayjs | null] | null;
      pageNum?: number;
      pageSize?: number;
    }) => {
      const nextContractKw = overrides?.contractKw !== undefined ? overrides.contractKw : contractKeyword;
      const nextSearchKw = overrides?.searchKw !== undefined ? overrides.searchKw : searchKeyword;
      const nextStatus = overrides?.status !== undefined ? overrides.status : selectedStatus;
      const nextDates = overrides?.dates !== undefined ? overrides.dates : dateRange;
      const nextPageNum = overrides?.pageNum !== undefined ? overrides.pageNum : 1;
      const nextPageSize = overrides?.pageSize !== undefined ? overrides.pageSize : pageSize;

      const combinedKeyword = [nextContractKw.trim(), nextSearchKw.trim()].filter(Boolean).join(" ");
      const fromDate = nextDates?.[0] ? nextDates[0].format("YYYY-MM-DD") : "";
      const toDate = nextDates?.[1] ? nextDates[1].format("YYYY-MM-DD") : "";
      const approvalStatus = nextStatus === "ALL" ? "All" : nextStatus;

      if (onFilterChange) {
        onFilterChange({
          Keyword: combinedKeyword,
          ApprovalStatus: approvalStatus,
          FromDate: fromDate,
          ToDate: toDate,
          PageNum: nextPageNum,
          PageSize: nextPageSize,
        });
      } else {
        onRefresh();
      }
    },
    [contractKeyword, searchKeyword, selectedStatus, dateRange, pageSize, onFilterChange, onRefresh]
  );

  // Gợi ý lọc cho từng cột từ danh sách ipcList
  const columnSuggestions = useMemo(() => {
    const sets: Record<string, Set<string>> = {
      IpcId: new Set(),
      PONo: new Set(),
      ContractCode: new Set(),
      VendorName: new Set(),
      Type: new Set(),
      DocDate: new Set(),
      CreatedDate: new Set(),
      Description: new Set(),
      ProposedAmount: new Set(),
      ApprovedAmount: new Set(),
      StatusName: new Set(),
      IsAssigned: new Set(),
      VContractStatus: new Set(),
      CurrentAssignee: new Set(),
    };

    ipcList.forEach((item) => {
      const ipcCode = item.IpcId || item.POCode;
      if (ipcCode) sets.IpcId.add(String(ipcCode).trim());
      if (item.PONo) sets.PONo.add(String(item.PONo).trim());
      if (item.ContractCode) sets.ContractCode.add(String(item.ContractCode).trim());

      const vName = item.VendorName && item.VendorName !== "---" ? item.VendorName : item.ContractName;
      if (vName && vName !== "---") sets.VendorName.add(String(vName).trim());
      if (item.Type) sets.Type.add(String(item.Type).trim());

      const d = item.DocDate || item.PaymentDate || item.CreatedDate;
      if (d) {
        const formatted = dayjs(d).isValid() ? dayjs(d).format("DD/MM/YYYY") : String(d).split("T")[0];
        if (formatted) sets.DocDate.add(formatted);
      }
      if (item.CreatedDate) {
        const formatted = dayjs(item.CreatedDate).isValid() ? dayjs(item.CreatedDate).format("DD/MM/YYYY") : String(item.CreatedDate).split("T")[0];
        if (formatted) sets.CreatedDate.add(formatted);
      }

      const desc = item.Description && item.Description !== "---" ? item.Description : item.POName;
      if (desc && desc !== "---") sets.Description.add(String(desc).trim());

      if (item.ProposedAmount) sets.ProposedAmount.add(formatVnd(item.ProposedAmount));
      if (item.ApprovedAmount) sets.ApprovedAmount.add(formatVnd(item.ApprovedAmount));

      const st = item.StatusName || item.ApprovalStatus;
      if (st) sets.StatusName.add(String(st).trim());
      if (item.IsAssigned) sets.IsAssigned.add(String(item.IsAssigned).trim());
      if (item.VContractStatus) sets.VContractStatus.add(String(item.VContractStatus).trim());

      const user = item.CurrentAssignee && item.CurrentAssignee !== "---" ? item.CurrentAssignee : item.CreatedBy;
      if (user && user !== "---") sets.CurrentAssignee.add(String(user).trim());
    });

    const map: Record<string, string[]> = {};
    for (const [k, s] of Object.entries(sets)) {
      map[k] = Array.from(s).slice(0, 50);
    }
    return map;
  }, [ipcList]);

  // Đóng popover khi scroll ngoài
  useEffect(() => {
    if (!openFilterKey) return;
    const handleScroll = (e: Event) => {
      const target = e.target as HTMLElement;
      if (target && typeof target.closest === "function" && target.closest(".ant-popover")) {
        return;
      }
      setOpenFilterKey(null);
      setAnchorRect(null);
    };
    window.addEventListener("scroll", handleScroll, true);
    return () => window.removeEventListener("scroll", handleScroll, true);
  }, [openFilterKey]);

  // Dữ liệu lọc theo từng tiêu đề cột trên Header (Toolbar đã gọi API get-ipc-list)
  const filteredData = useMemo(() => {
    return ipcList.filter((item) => {
      // Column Filters (từ từng tiêu đề cột trên Header)
      for (const [colKey, filterVal] of Object.entries(columnFilters)) {
        if (!filterVal || !filterVal.trim()) continue;
        const targetVal = filterVal.trim().toLowerCase();

        if (colKey === "IpcId") {
          const val = String(item.IpcId || item.POCode || "").toLowerCase();
          if (!val.includes(targetVal)) return false;
        } else if (colKey === "PONo") {
          const val = (item.PONo || "").toLowerCase();
          if (!val.includes(targetVal)) return false;
        } else if (colKey === "ContractCode") {
          const val = (item.ContractCode || "").toLowerCase();
          if (!val.includes(targetVal)) return false;
        } else if (colKey === "VendorName") {
          const val = (item.VendorName || item.ContractName || "").toLowerCase();
          if (!val.includes(targetVal)) return false;
        } else if (colKey === "Type") {
          const val = (item.Type || "").toLowerCase();
          if (!val.includes(targetVal)) return false;
        } else if (colKey === "DocDate") {
          const d = item.DocDate || item.PaymentDate || item.CreatedDate;
          const formatted = d && dayjs(d).isValid() ? dayjs(d).format("DD/MM/YYYY") : (d ? String(d).split("T")[0] : "");
          if (!formatted.toLowerCase().includes(targetVal)) return false;
        } else if (colKey === "CreatedDate") {
          const d = item.CreatedDate;
          const formatted = d && dayjs(d).isValid() ? dayjs(d).format("DD/MM/YYYY") : (d ? String(d).split("T")[0] : "");
          if (!formatted.toLowerCase().includes(targetVal)) return false;
        } else if (colKey === "Description") {
          const val = (item.Description || item.POName || "").toLowerCase();
          if (!val.includes(targetVal)) return false;
        } else if (colKey === "ProposedAmount") {
          const val = String(item.ProposedAmount ?? "");
          const formatted = formatVnd(item.ProposedAmount);
          if (!val.includes(targetVal) && !formatted.includes(targetVal)) return false;
        } else if (colKey === "ApprovedAmount") {
          const val = String(item.ApprovedAmount ?? "");
          const formatted = formatVnd(item.ApprovedAmount);
          if (!val.includes(targetVal) && !formatted.includes(targetVal)) return false;
        } else if (colKey === "StatusName") {
          const val = (item.StatusName || item.ApprovalStatus || "").toLowerCase();
          if (!val.includes(targetVal)) return false;
        } else if (colKey === "IsAssigned") {
          const val = (item.IsAssigned || "").toLowerCase();
          if (!val.includes(targetVal)) return false;
        } else if (colKey === "VContractStatus") {
          const val = (item.VContractStatus || "").toLowerCase();
          if (!val.includes(targetVal)) return false;
        } else if (colKey === "CurrentAssignee") {
          const val = (item.CurrentAssignee || item.CreatedBy || "").toLowerCase();
          if (!val.includes(targetVal)) return false;
        }
      }

      return true;
    });
  }, [ipcList, columnFilters]);

  // Cột gốc hiển thị
  const baseColumns: ColumnsType<IpcRecord> = useMemo(
    () => [
      {
        title: t("invoices.table.stt"),
        key: "stt",
        width: defaultColWidths.stt,
        align: "center",
        render: (_: any, __: any, index: number) => (
          <span style={{ color: "#64748b" }}>{(pageNum - 1) * pageSize + index + 1}</span>
        ),
      },
      {
        title: t("invoices.table.ipc"),
        dataIndex: "IpcId",
        key: "IpcId",
        width: defaultColWidths.IpcId,
        align: "left",
        render: (val: string, record: IpcRecord) => (
          <span style={{ color: "#008f89", fontWeight: 700, fontFamily: "monospace" }}>
            {val || record.POCode || "---"}
          </span>
        ),
      },
      {
        title: language === "vi" ? "Số chứng từ" : "PONo",
        dataIndex: "PONo",
        key: "PONo",
        width: defaultColWidths.PONo,
        align: "left",
        render: (val: string, record: IpcRecord) => (
          <span
            onClick={() => onSelectIpc(record)}
            style={{
              fontFamily: "monospace",
              color: "#1677ff",
              fontWeight: 400,
              cursor: "pointer",
            }}
          >
            {val || "---"}
          </span>
        ),
      },
      {
        title: t("invoices.table.contractCode"),
        dataIndex: "ContractCode",
        key: "ContractCode",
        width: defaultColWidths.ContractCode,
        align: "left",
        render: (val: string) => <span style={{ fontFamily: "monospace" }}>{val || "---"}</span>,
      },
      {
        title: t("invoices.table.vendor"),
        dataIndex: "VendorName",
        key: "VendorName",
        width: defaultColWidths.VendorName,
        align: "left",
        ellipsis: true,
        render: (val: string, record: IpcRecord) => {
          const text = val && val !== "---" ? val : record.ContractName || "---";
          return <span title={text}>{text}</span>;
        },
      },
      {
        title: language === "vi" ? "Loại HĐ" : "Type",
        dataIndex: "Type",
        key: "Type",
        width: defaultColWidths.Type,
        align: "left",
        render: (val: string) => <span>{val || "---"}</span>,
      },
      {
        title: language === "vi" ? "Ngày thanh toán" : "Payment Date",
        dataIndex: "DocDate",
        key: "DocDate",
        width: defaultColWidths.DocDate,
        align: "center",
        render: (val: string, record: IpcRecord) => {
          const d = val || record.PaymentDate || record.CreatedDate;
          return (
            <span>
              {d && dayjs(d).isValid() ? dayjs(d).format("DD/MM/YYYY") : (d ? String(d).split("T")[0] : "---")}
            </span>
          );
        },
      },
      {
        title: language === "vi" ? "Ngày tạo" : "Created Date",
        dataIndex: "CreatedDate",
        key: "CreatedDate",
        width: defaultColWidths.CreatedDate,
        align: "center",
        render: (val: string) => (
          <span>
            {val && dayjs(val).isValid() ? dayjs(val).format("DD/MM/YYYY") : (val ? String(val).split("T")[0] : "---")}
          </span>
        ),
      },
      {
        title: t("invoices.table.desc"),
        dataIndex: "Description",
        key: "Description",
        width: defaultColWidths.Description,
        align: "left",
        ellipsis: true,
        render: (val: string, record: IpcRecord) => {
          const text = val && val !== "---" ? val : record.POName || "---";
          return <span title={text}>{text}</span>;
        },
      },
      {
        title: t("invoices.table.proposedAmount"),
        dataIndex: "ProposedAmount",
        key: "ProposedAmount",
        width: defaultColWidths.ProposedAmount,
        align: "right",
        render: (val: number) => <span>{val ? formatVnd(val) : "---"}</span>,
      },
      {
        title: t("invoices.table.approvedAmount"),
        dataIndex: "ApprovedAmount",
        key: "ApprovedAmount",
        width: defaultColWidths.ApprovedAmount,
        align: "right",
        render: (val: number | null) => (
          <span style={{ color: val ? "#123443" : "#94a3b8" }}>
            {val ? formatVnd(val) : "---"}
          </span>
        ),
      },
      {
        title: t("invoices.table.status"),
        dataIndex: "StatusName",
        key: "StatusName",
        width: defaultColWidths.StatusName,
        align: "left",
        render: (_: any, record: IpcRecord) =>
          renderStatusBadge(
            record.Status ?? record.StatusName ?? record.ApprovalStatus,
            record.StatusName || record.ApprovalStatus || getStatusLabel(record.Status, language)
          ),
      },
      {
        title: language === "vi" ? "Giao việc" : "Assigned",
        dataIndex: "IsAssigned",
        key: "IsAssigned",
        width: defaultColWidths.IsAssigned,
        align: "center",
        render: (val: string) => <span>{val || "---"}</span>,
      },
      {
        title: "VContract",
        dataIndex: "VContractStatus",
        key: "VContractStatus",
        width: defaultColWidths.VContractStatus,
        align: "left",
        render: (val: string) => <span>{val || "---"}</span>,
      },
      {
        title: t("invoices.table.assignee"),
        dataIndex: "CurrentAssignee",
        key: "CurrentAssignee",
        width: defaultColWidths.CurrentAssignee,
        align: "left",
        render: (val: string | null, record: IpcRecord) => {
          const text = val && val !== "---" ? val : record.CreatedBy || "---";
          return <span style={{ color: text !== "---" ? "#123443" : "#94a3b8" }}>{text}</span>;
        },
      },
    ],
    [t, language, pageNum, pageSize]
  );

  // Meta cột đang mở Popover lọc
  const activeColumnMeta = useMemo(() => {
    if (!openFilterKey) return null;
    const col = baseColumns.find((c: any) => (c.key || c.dataIndex) === openFilterKey);
    const label = typeof col?.title === "string" ? col.title : openFilterKey;
    const suggestions = columnSuggestions[openFilterKey] || [];
    return { label, suggestions };
  }, [openFilterKey, baseColumns, columnSuggestions]);

  // Hợp nhất độ rộng cột đã lưu, gắn sự kiện kéo resize & click lọc trên label
  const mergedColumns = useMemo(() => {
    const filterableKeys = [
      "IpcId",
      "PONo",
      "ContractCode",
      "VendorName",
      "Type",
      "DocDate",
      "CreatedDate",
      "Description",
      "ProposedAmount",
      "ApprovedAmount",
      "StatusName",
      "IsAssigned",
      "VContractStatus",
      "CurrentAssignee",
    ];

    return baseColumns.map((col: any) => {
      const colKey = String(col.key || col.dataIndex);
      const currentWidth = colWidths[colKey] || col.width || 100;
      const isFilterable = filterableKeys.includes(colKey);
      const activeValue = columnFilters[colKey] || "";
      const rawTitle = typeof col.title === "string" ? col.title : colKey;

      const titleNode = isFilterable ? (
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
            setOpenFilterKey((prev) => (prev === colKey ? null : colKey));
          }}
          style={{
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            color: activeValue ? "#008f89" : "inherit",
            fontWeight: activeValue ? 700 : "inherit",
            userSelect: "none",
          }}
          title={language === "en" ? `Click to filter by ${rawTitle}` : `Bấm để lọc theo ${rawTitle}`}
        >
          <span>{rawTitle}</span>
          {activeValue ? (
            <span
              style={{
                display: "inline-block",
                width: 6,
                height: 6,
                borderRadius: "50%",
                backgroundColor: "#008f89",
                flexShrink: 0,
              }}
              title={`Đang lọc: "${activeValue}"`}
            />
          ) : (
            <IconFilter size={12} style={{ color: "#94a3b8", opacity: 0.6 }} />
          )}
        </span>
      ) : (
        col.title
      );

      return {
        ...col,
        title: titleNode,
        width: currentWidth,
        onHeaderCell: (column: any) => ({
          width: column.width,
          onResize: handleResize(colKey),
        }),
      };
    });
  }, [baseColumns, colWidths, handleResize, columnFilters, language]);

  const totalScrollX = useMemo(() => {
    return mergedColumns.reduce((sum, col: any) => sum + (Number(col.width) || 100), 0);
  }, [mergedColumns]);

  const hasActiveFilters = Object.keys(columnFilters).length > 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", gap: 10 }}>
      {/* Filter Bar */}
      <div
        style={{
          background: "#fafcfb",
          border: "1px solid #dce5e6",
          borderRadius: 8,
          padding: "8px 12px",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
        }}
      >
        <Space wrap size={8}>
          {/* Nhập số hợp đồng (gọi api/get-ipc-list truyền Keyword) */}
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 12, color: "#64748b" }}>{t("invoices.filter.contract")}</span>
            <Input.Search
              size="small"
              allowClear
              value={contractKeyword}
              onChange={(e) => {
                const val = e.target.value;
                setContractKeyword(val);
                if (!val) {
                  triggerApiFilter({ contractKw: "" });
                }
              }}
              onSearch={(val) => triggerApiFilter({ contractKw: val })}
              placeholder={language === "en" ? "Enter contract no..." : "Nhập số hợp đồng..."}
              style={{ width: 220 }}
            />
          </div>

          {/* Bộ lọc trạng thái */}
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 12, color: "#64748b" }}>{t("invoices.filter.status")}</span>
            <Select
              size="small"
              value={selectedStatus}
              onChange={(val) => {
                setSelectedStatus(val);
                triggerApiFilter({ status: val });
              }}
              style={{ width: 130 }}
              options={[
                { value: "ALL", label: t("invoices.filter.allStatuses") },
                { value: "0", label: getStatusLabel(0, language) },
                { value: "2", label: getStatusLabel(2, language) },
                { value: "1", label: getStatusLabel(1, language) },
                { value: "-1", label: getStatusLabel(-1, language) },
              ]}
            />
          </div>

          {/* Khoảng ngày */}
          <RangePicker
            size="small"
            format="DD/MM/YYYY"
            value={dateRange}
            onChange={(dates) => {
              const nextDates = (dates as [dayjs.Dayjs | null, dayjs.Dayjs | null] | null) || null;
              setDateRange(nextDates);
              triggerApiFilter({ dates: nextDates });
            }}
            style={{ width: 220 }}
            placeholder={[language === "en" ? "From date" : "Từ ngày", language === "en" ? "To date" : "Đến ngày"]}
          />

          {/* Tìm kiếm chung */}
          <Input.Search
            size="small"
            placeholder={t("invoices.filter.searchPlaceholder")}
            value={searchKeyword}
            onChange={(e) => {
              const val = e.target.value;
              setSearchKeyword(val);
              if (!val) {
                triggerApiFilter({ searchKw: "" });
              }
            }}
            onSearch={(val) => triggerApiFilter({ searchKw: val })}
            style={{ width: 190 }}
            allowClear
          />

          {/* Nút xóa nhanh tất cả lọc trên cột nếu có */}
          {hasActiveFilters && (
            <Button
              size="small"
              icon={<IconX size={13} />}
              onClick={() => setColumnFilters({})}
              style={{
                borderColor: "#FED7AA",
                background: "#FFF7ED",
                color: "#F97316",
                fontSize: 12,
              }}
            >
              {language === "en" ? "Clear column filters" : "Xóa lọc cột"}
            </Button>
          )}
        </Space>

        <Space size={8}>
          <Button
            size="small"
            icon={<IconRefresh size={14} />}
            onClick={() => {
              setColumnFilters({});
              triggerApiFilter();
            }}
            loading={loading}
          >
            {t("invoices.filter.refresh")}
          </Button>
          <Button
            size="small"
            type="primary"
            icon={<IconPlus size={14} />}
            onClick={onNavigateToTab2}
            style={{ backgroundColor: "#008f89", borderColor: "#008f89" }}
          >
            {t("invoices.filter.createIpc")}
          </Button>
        </Space>
      </div>

      {/* Table */}
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <Table<IpcRecord>
          className="erp-detail-table erp-full-table"
          bordered
          components={{
            header: {
              cell: ResizableTitle,
            },
          }}
          columns={mergedColumns}
          dataSource={filteredData}
          rowKey={(record) => String(record.PaymentId || record.IpcId || record.POCode)}
          size="small"
          loading={loading}
          pagination={false}
          scroll={{ x: Math.max(totalScrollX, 1200), y: "100%" }}
        />
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
          <Pagination
            size="small"
            current={pageNum}
            pageSize={pageSize}
            total={totalRows}
            showSizeChanger
            pageSizeOptions={["20", "50", "100", "200"]}
            showTotal={(total, range) => `${range[0]}-${range[1]} / ${total}`}
            onChange={(nextPage, nextSize) =>
              triggerApiFilter({ pageNum: nextPage, pageSize: nextSize })
            }
          />
        </div>
      </div>

      {/* Popover lọc theo cột khi bấm vào tiêu đề (Label) */}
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
};

export default IpcListTab;
