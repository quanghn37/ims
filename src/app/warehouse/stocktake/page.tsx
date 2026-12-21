"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Table,
  Input,
  Select,
  DatePicker,
  Button,
  Space,
  Tooltip,
  Typography,
  App,
} from "antd";
import type { ColumnType } from "antd/es/table";
import {
  SearchOutlined,
  ReloadOutlined,
  PlusOutlined,
  CloseCircleFilled,
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import { ErpPageContainer } from "@/components/layout/ErpPageContainer";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import ApprovalBadge from "@/components/common/ApprovalBadge";
import ActionIconButton from "@/components/common/ActionIconButton";
import { extractApiList, extractTotalRows } from "@/lib/api-client";
import { useTranslation } from "@/locales/LanguageContext";
import { warehouseApi } from "../api";
import { WarehouseOption } from "../period-control/_components/types";
import WarehouseMultiLovModal from "../period-control/_components/WarehouseMultiLovModal";
import StocktakeDetailView from "./_components/StocktakeDetailView";
import {
  StocktakeItem,
  formatStocktakeDate,
  getStocktakeStatusLabel,
} from "./_components/types";

const { Text } = Typography;
const { RangePicker } = DatePicker;

export default function WarehouseStocktakePage() {
  const { language } = useTranslation();
  const { message } = App.useApp();
  const isEn = language === "en";
  const numLocale = isEn ? "en-US" : "vi-VN";
  const currentYear = dayjs().year();

  // Danh mục kho (tải từ API get-warehouse-list)
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [loadingWarehouses, setLoadingWarehouses] = useState(false);
  const [isWarehouseLovOpen, setIsWarehouseLovOpen] = useState(false);

  // Bộ lọc (khớp tham số GET api/get-inventory-stocktake)
  const [selectedWarehouseIds, setSelectedWarehouseIds] = useState<(number | string)[]>([]);
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>([
    dayjs(`${currentYear}-01-01`),
    dayjs(`${currentYear}-12-31`),
  ]);
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [selectedPostingStatus, setSelectedPostingStatus] = useState<string>("ALL");
  const [searchKeyword, setSearchKeyword] = useState<string>("");

  // Dữ liệu danh sách & phân trang
  const [rows, setRows] = useState<StocktakeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 50,
    total: 0,
  });
  const currentPage = pagination.current;
  const currentPageSize = pagination.pageSize;

  // In-Place Detail View (tạo mới hoặc xem/sửa biên bản kiểm kê — tuyệt đối không dùng Drawer)
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [activeRecord, setActiveRecord] = useState<StocktakeItem | null>(null);

  const fetchWarehouses = useCallback(async () => {
    setLoadingWarehouses(true);
    try {
      const res = await warehouseApi.getWarehouseList({ PageNum: 1, PageSize: 200 });
      const list = extractApiList<any>(res);
      const mapped: WarehouseOption[] = list.map((w: any) => ({
        WarehouseId: w.WarehouseId ?? w.Id ?? w.id,
        WarehouseCode: w.WarehouseCode || w.Code || "",
        WarehouseName: w.WarehouseName || w.Name || `Kho #${w.WarehouseId ?? w.Id}`,
        CostingMethod: w.CostingMethod || "",
      }));
      setWarehouses(mapped);
    } catch (err) {
      console.warn("Lỗi tải danh sách kho:", err instanceof Error ? err.message : err);
    } finally {
      setLoadingWarehouses(false);
    }
  }, []);

  const fetchStocktakes = useCallback(
    async (overrides?: {
      warehouseIds?: (number | string)[];
      range?: [Dayjs | null, Dayjs | null] | null;
      status?: string;
      postingStatus?: string;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
      skipCache?: boolean;
    }) => {
      const whIds =
        overrides?.warehouseIds !== undefined ? overrides.warehouseIds : selectedWarehouseIds;
      const rangeVal = overrides?.range !== undefined ? overrides.range : dateRange;
      const statusVal = overrides?.status !== undefined ? overrides.status : selectedStatus;
      const postingVal =
        overrides?.postingStatus !== undefined ? overrides.postingStatus : selectedPostingStatus;
      const kwVal = overrides?.keyword !== undefined ? overrides.keyword : searchKeyword;
      const pageNum = overrides?.pageNum ?? currentPage;
      const pageSize = overrides?.pageSize ?? currentPageSize;

      const numericWhIds = whIds
        .map((id) => (!isNaN(Number(id)) ? Number(id) : id))
        .filter((id) => id !== "" && id !== null && id !== undefined);

      const singleWarehouseId = numericWhIds.length === 1 ? numericWhIds[0] : null;
      const multiWarehouseIds = numericWhIds.length > 1 ? numericWhIds : null;

      const fromDate = rangeVal?.[0] ? rangeVal[0].format("YYYY-MM-DD") : null;
      const toDate = rangeVal?.[1] ? rangeVal[1].format("YYYY-MM-DD") : null;

      setLoading(true);
      try {
        const res: any = await warehouseApi.getInventoryStocktake(
          {
            DisplayMode: "stocktake_list",
            WarehouseId: singleWarehouseId,
            WarehouseIds: multiWarehouseIds,
            Status: statusVal === "ALL" ? null : Number(statusVal),
            PostingStatus: postingVal === "ALL" ? null : Number(postingVal),
            FromDate: fromDate,
            ToDate: toDate,
            Keyword: kwVal.trim(),
            PageNum: pageNum,
            PageSize: pageSize,
          },
          overrides?.skipCache ? { skipCache: true } : undefined
        );

        const list = extractApiList<any>(res);
        const mapped: StocktakeItem[] = list.map((it: any, idx: number) => ({
          key: String(it.StocktakeId ?? `${it.DocCode || "kk"}_${idx}`),
          StocktakeId: Number(it.StocktakeId ?? 0),
          DocCode: it.DocCode || "---",
          WarehouseId: Number(it.WarehouseId ?? 0),
          WarehouseCode: it.WarehouseCode || "",
          WarehouseName: it.WarehouseName || "---",
          CostingMethod: it.CostingMethod ?? null,
          StocktakeDate: it.StocktakeDate || "",
          Description: it.Description ?? "",
          Status: Number(it.Status ?? 0),
          StatusName: it.StatusName ?? null,
          PostingStatus: Number(it.PostingStatus ?? 0),
          CreatedBy: it.CreatedBy ?? null,
          CreatedByName: it.CreatedByName ?? null,
          CreatedDate: it.CreatedDate ?? null,
          ModifiedBy: it.ModifiedBy ?? null,
          ModifiedByName: it.ModifiedByName ?? null,
          ModifiedDate: it.ModifiedDate ?? null,
          TotalCountedValue: Number(it.TotalCountedValue ?? 0),
          TotalSurplusValue: Number(it.TotalSurplusValue ?? 0),
          TotalShortageValue: Number(it.TotalShortageValue ?? 0),
          ActiveAssignees: it.ActiveAssignees ?? null,
        }));

        setRows(mapped);
        setPagination({
          current: pageNum,
          pageSize,
          total: extractTotalRows(res, mapped.length),
        });
      } catch (err: any) {
        console.warn("Lỗi tải danh sách kiểm kê kho:", err?.message || err);
        message.error(
          err?.message ||
            (isEn ? "Failed to load stocktake list." : "Không thể tải danh sách phiếu kiểm kê.")
        );
      } finally {
        setLoading(false);
      }
    },
    [
      selectedWarehouseIds,
      dateRange,
      selectedStatus,
      selectedPostingStatus,
      searchKeyword,
      currentPage,
      currentPageSize,
      isEn,
      message,
    ]
  );

  useEffect(() => {
    fetchWarehouses();
    fetchStocktakes({ pageNum: 1, pageSize: 50 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleResetFilters = () => {
    const defaultRange: [Dayjs, Dayjs] = [
      dayjs(`${currentYear}-01-01`),
      dayjs(`${currentYear}-12-31`),
    ];
    setSelectedWarehouseIds([]);
    setDateRange(defaultRange);
    setSelectedStatus("ALL");
    setSelectedPostingStatus("ALL");
    setSearchKeyword("");
    fetchStocktakes({
      warehouseIds: [],
      range: defaultRange,
      status: "ALL",
      postingStatus: "ALL",
      keyword: "",
      pageNum: 1,
      skipCache: true,
    });
  };

  const handleOpenCreate = () => {
    setActiveRecord(null);
    setIsDetailOpen(true);
  };

  const handleOpenDetail = (record: StocktakeItem) => {
    setActiveRecord(record);
    setIsDetailOpen(true);
  };

  const selectedWarehouseDisplay = useMemo(() => {
    if (selectedWarehouseIds.length === 0) return "";
    if (selectedWarehouseIds.length === 1) {
      const found = warehouses.find(
        (w) => String(w.WarehouseId) === String(selectedWarehouseIds[0])
      );
      return found
        ? `${found.WarehouseCode} - ${found.WarehouseName}`
        : `${isEn ? "Warehouse" : "Kho"} #${selectedWarehouseIds[0]}`;
    }
    return isEn
      ? `Selected ${selectedWarehouseIds.length} warehouses`
      : `Đã chọn ${selectedWarehouseIds.length} kho`;
  }, [selectedWarehouseIds, warehouses, isEn]);

  const selectedWarehouseTooltip = useMemo(() => {
    if (selectedWarehouseIds.length === 0) return "";
    return selectedWarehouseIds
      .map((id) => {
        const found = warehouses.find((w) => String(w.WarehouseId) === String(id));
        return found ? `${found.WarehouseCode} - ${found.WarehouseName}` : `#${id}`;
      })
      .join("\n");
  }, [selectedWarehouseIds, warehouses]);

  const rawColumns: (ColumnType<StocktakeItem> & { cannotHide?: boolean })[] = useMemo(
    () => [
      {
        title: "STT",
        key: "stt",
        width: 48,
        align: "center",
        cannotHide: true,
        render: (_v, _r, idx) => (
          <span style={{ color: "#718894", fontSize: 12.5 }}>
            {(currentPage - 1) * currentPageSize + idx + 1}
          </span>
        ),
      },
      {
        title: isEn ? "Stocktake No." : "Số biên bản",
        dataIndex: "DocCode",
        key: "DocCode",
        width: 165,
        align: "left",
        cannotHide: true,
        render: (val, record) => (
          <span
            onClick={(e) => {
              e.stopPropagation();
              handleOpenDetail(record);
            }}
            style={{
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
              color: "#008f89",
              fontWeight: 600,
              fontSize: 12.5,
              cursor: "pointer",
            }}
          >
            {val || "---"}
          </span>
        ),
      },
      {
        title: isEn ? "Stocktake Date" : "Ngày kiểm kê",
        dataIndex: "StocktakeDate",
        key: "StocktakeDate",
        width: 105,
        align: "center",
        render: (val) => (
          <span style={{ color: "#123443", fontSize: 12.5 }}>{formatStocktakeDate(val)}</span>
        ),
      },
      {
        title: isEn ? "Warehouse Code" : "Mã kho",
        dataIndex: "WarehouseCode",
        key: "WarehouseCode",
        width: 115,
        align: "left",
        render: (val) => (
          <span
            style={{
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
              color: "#1e293b",
              fontSize: 12.5,
            }}
          >
            {val || "---"}
          </span>
        ),
      },
      {
        title: isEn ? "Warehouse Name" : "Tên kho",
        dataIndex: "WarehouseName",
        key: "WarehouseName",
        width: 245,
        align: "left",
        render: (val) => (
          <span style={{ color: "#123443", fontSize: 12.5, wordBreak: "break-word" }}>
            {val || "---"}
          </span>
        ),
      },
      {
        title: isEn ? "Description" : "Diễn giải",
        dataIndex: "Description",
        key: "Description",
        width: 220,
        align: "left",
        render: (val) => (
          <span style={{ color: "#123443", fontSize: 12.5, wordBreak: "break-word" }}>
            {val || "---"}
          </span>
        ),
      },
      {
        title: isEn ? "Counted Value" : "Giá trị kiểm kê",
        dataIndex: "TotalCountedValue",
        key: "TotalCountedValue",
        width: 130,
        align: "right",
        render: (val) => (
          <span style={{ color: "#123443", fontSize: 12.5 }}>
            {Number(val || 0).toLocaleString(numLocale)}
          </span>
        ),
      },
      {
        title: isEn ? "Surplus Value" : "Giá trị thừa",
        dataIndex: "TotalSurplusValue",
        key: "TotalSurplusValue",
        width: 115,
        align: "right",
        render: (val) => {
          const n = Number(val || 0);
          return (
            <span
              style={{
                color: n > 0 ? "#008f89" : "#64748b",
                fontWeight: n > 0 ? 500 : 400,
                fontSize: 12.5,
              }}
            >
              {n.toLocaleString(numLocale)}
            </span>
          );
        },
      },
      {
        title: isEn ? "Shortage Value" : "Giá trị thiếu",
        dataIndex: "TotalShortageValue",
        key: "TotalShortageValue",
        width: 115,
        align: "right",
        render: (val) => {
          const n = Number(val || 0);
          return (
            <span
              style={{
                color: n > 0 ? "#dc2626" : "#64748b",
                fontWeight: n > 0 ? 500 : 400,
                fontSize: 12.5,
              }}
            >
              {n.toLocaleString(numLocale)}
            </span>
          );
        },
      },
      {
        title: isEn ? "Status" : "Trạng thái",
        dataIndex: "StatusName",
        key: "StatusName",
        width: 120,
        align: "left",
        render: (_val, record) => (
          <ApprovalBadge
            val={record.StatusName ?? record.Status}
            record={record}
            customLabel={getStocktakeStatusLabel(record.Status, record.StatusName, isEn)}
          />
        ),
      },
      {
        title: isEn ? "Created By" : "Người lập",
        dataIndex: "CreatedByName",
        key: "CreatedByName",
        width: 145,
        align: "left",
        render: (val) => (
          <span style={{ color: "#123443", fontSize: 12.5 }}>{val || "---"}</span>
        ),
      },
      {
        title: isEn ? "Action" : "Thao tác",
        key: "action",
        width: 75,
        align: "center",
        cannotHide: true,
        render: (_v, record) => (
          <ActionIconButton
            action={Number(record.Status) === 0 ? "edit" : "view"}
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenDetail(record);
            }}
          />
        ),
      },
    ],
    [isEn, numLocale, currentPage, currentPageSize]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns<StocktakeItem>({
    tableKey: "WAREHOUSE_STOCKTAKE_LIST_v2",
    columns: rawColumns,
    actionColumnKey: "action",
    defaultScrollX: 1580,
  });

  const summaryTotals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        counted: acc.counted + Number(r.TotalCountedValue || 0),
        surplus: acc.surplus + Number(r.TotalSurplusValue || 0),
        shortage: acc.shortage + Number(r.TotalShortageValue || 0),
      }),
      { counted: 0, surplus: 0, shortage: 0 }
    );
  }, [rows]);

  // In-Place Detail View (thay thế toàn màn hình, không dùng Drawer)
  if (isDetailOpen) {
    return (
      <StocktakeDetailView
        record={activeRecord}
        warehouses={warehouses}
        loadingWarehouses={loadingWarehouses}
        onClose={() => {
          setIsDetailOpen(false);
          setActiveRecord(null);
        }}
        onSaved={(updated) => {
          setActiveRecord(updated);
          fetchStocktakes({ skipCache: true });
        }}
      />
    );
  }

  return (
    <ErpPageContainer>
      <style>{`
        .stocktake-list-table.erp-full-table .ant-table-body {
          overflow-y: scroll !important;
        }
      `}</style>

      {/* Thanh bộ lọc + Nút Tạo mới (1 dòng ngang gọn gàng) */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
          gap: 8,
          flexWrap: "nowrap",
          overflowX: "auto",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
          {/* Popup LOV Kho nhiều lựa chọn có checkbox */}
          <Tooltip
            title={
              selectedWarehouseTooltip ? (
                <div style={{ whiteSpace: "pre-line", fontSize: 12 }}>
                  {selectedWarehouseTooltip}
                </div>
              ) : null
            }
          >
            <Input
              readOnly
              value={selectedWarehouseDisplay}
              placeholder={isEn ? "All Warehouses" : "Tất cả kho"}
              onClick={() => setIsWarehouseLovOpen(true)}
              style={{
                width: 220,
                height: 32,
                borderRadius: 6,
                cursor: "pointer",
                borderColor: selectedWarehouseIds.length > 0 ? "#008f89" : "#dce5e6",
              }}
              suffix={
                <Space size={4}>
                  {selectedWarehouseIds.length > 0 && (
                    <CloseCircleFilled
                      style={{ color: "#94A3B8", fontSize: 13, cursor: "pointer" }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedWarehouseIds([]);
                        fetchStocktakes({ warehouseIds: [], pageNum: 1 });
                      }}
                    />
                  )}
                  <SearchOutlined
                    style={{ color: "#008f89", fontSize: 14, cursor: "pointer" }}
                    onClick={() => setIsWarehouseLovOpen(true)}
                  />
                </Space>
              }
            />
          </Tooltip>

          {/* Khoảng ngày kiểm kê (FromDate - ToDate) */}
          <RangePicker
            value={dateRange}
            format="DD/MM/YYYY"
            allowClear
            placeholder={[isEn ? "From date" : "Từ ngày", isEn ? "To date" : "Đến ngày"]}
            style={{ width: 220, height: 32, borderRadius: 6 }}
            onChange={(vals) => {
              setDateRange(vals);
              fetchStocktakes({ range: vals, pageNum: 1 });
            }}
          />

          {/* Trạng thái phiếu (Status) */}
          <Select
            value={selectedStatus}
            onChange={(val) => {
              setSelectedStatus(val);
              fetchStocktakes({ status: val, pageNum: 1 });
            }}
            style={{ width: 135 }}
            options={[
              { value: "ALL", label: isEn ? "All Statuses" : "Tất cả trạng thái" },
              { value: "0", label: isEn ? "Draft" : "Đang lập" },
              { value: "2", label: isEn ? "Pending Approval" : "Chờ duyệt" },
              { value: "1", label: isEn ? "Approved" : "Đã duyệt" },
              { value: "-1", label: isEn ? "Rejected" : "Từ chối" },
            ]}
          />

          {/* Trạng thái ghi sổ (PostingStatus) */}
          <Select
            value={selectedPostingStatus}
            onChange={(val) => {
              setSelectedPostingStatus(val);
              fetchStocktakes({ postingStatus: val, pageNum: 1 });
            }}
            style={{ width: 135 }}
            options={[
              { value: "ALL", label: isEn ? "All Posting" : "Tất cả ghi sổ" },
              { value: "0", label: isEn ? "Unposted" : "Chưa ghi sổ" },
              { value: "1", label: isEn ? "Posted" : "Đã ghi sổ" },
            ]}
          />

          {/* Từ khóa tìm kiếm (Keyword) */}
          <Input
            allowClear
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            onPressEnter={() => fetchStocktakes({ pageNum: 1, skipCache: true })}
            placeholder={isEn ? "Search code, description..." : "Tìm số phiếu, diễn giải..."}
            prefix={<SearchOutlined style={{ color: "#94A3B8" }} />}
            style={{ width: 195, height: 32, borderRadius: 6 }}
          />

          <Button
            icon={<SearchOutlined />}
            onClick={() => fetchStocktakes({ pageNum: 1, skipCache: true })}
            style={{
              height: 32,
              borderRadius: 6,
              borderColor: "#dce5e6",
              color: "#334155",
            }}
          >
            {isEn ? "Search" : "Tìm kiếm"}
          </Button>

          <Button
            icon={<ReloadOutlined style={{ color: "#008f89" }} />}
            loading={loading}
            onClick={handleResetFilters}
            style={{
              height: 32,
              borderRadius: 6,
              borderColor: "#dce5e6",
              color: "#334155",
            }}
          >
            {isEn ? "Refresh" : "Làm mới"}
          </Button>
        </div>

        {/* Nút Tạo mới biên bản kiểm kê */}
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={handleOpenCreate}
          style={{
            background: "#008f89",
            borderColor: "#008f89",
            height: 32,
            borderRadius: 6,
            fontWeight: 500,
            boxShadow: "0 2px 4px rgba(0, 143, 137, 0.2)",
            flexShrink: 0,
          }}
        >
          {isEn ? "New Stocktake" : "Tạo biên bản"}
        </Button>
      </div>

      {/* Bảng danh sách Full Canvas */}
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
          className="stocktake-list-table erp-full-table"
          tableLayout="fixed"
          bordered
          size="small"
          components={{ header: { cell: ResizableTitle } }}
          rowKey="key"
          columns={tableColumns}
          dataSource={rows}
          loading={loading}
          onRow={(record) => ({
            onDoubleClick: () => handleOpenDetail(record),
            style: { cursor: "pointer" },
          })}
          summary={() => {
            if (rows.length === 0) return null;
            const summaryKeys = new Set([
              "TotalCountedValue",
              "TotalSurplusValue",
              "TotalShortageValue",
            ]);
            const firstIdx = tableColumns.findIndex((c: any) =>
              summaryKeys.has(String(c.key ?? c.dataIndex ?? ""))
            );
            const leadingSpan = firstIdx > 0 ? firstIdx : 1;
            const remainingCols = tableColumns.slice(leadingSpan);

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
                    if (key === "TotalCountedValue") {
                      return (
                        <Table.Summary.Cell key={key} index={index} align="right">
                          <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                            {summaryTotals.counted.toLocaleString(numLocale)}
                          </Text>
                        </Table.Summary.Cell>
                      );
                    }
                    if (key === "TotalSurplusValue") {
                      return (
                        <Table.Summary.Cell key={key} index={index} align="right">
                          <Text
                            strong
                            style={{
                              color: summaryTotals.surplus > 0 ? "#008f89" : "#64748b",
                              fontSize: 12.5,
                            }}
                          >
                            {summaryTotals.surplus.toLocaleString(numLocale)}
                          </Text>
                        </Table.Summary.Cell>
                      );
                    }
                    if (key === "TotalShortageValue") {
                      return (
                        <Table.Summary.Cell key={key} index={index} align="right">
                          <Text
                            strong
                            style={{
                              color: summaryTotals.shortage > 0 ? "#dc2626" : "#64748b",
                              fontSize: 12.5,
                            }}
                          >
                            {summaryTotals.shortage.toLocaleString(numLocale)}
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
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50", "100"],
            onChange: (page, pageSize) => {
              fetchStocktakes({ pageNum: page, pageSize });
            },
            showTotal: (total, range) =>
              `${range[0]}–${range[1]} / ${total} ${isEn ? "stocktakes" : "biên bản kiểm kê"}`,
          }}
          scroll={{ x: scrollX, y: "100%" }}
        />
      </div>

      {/* Popup LOV Kho nhiều lựa chọn có Checkbox */}
      <WarehouseMultiLovModal
        open={isWarehouseLovOpen}
        onClose={() => setIsWarehouseLovOpen(false)}
        warehouses={warehouses}
        loading={loadingWarehouses}
        selectedIds={selectedWarehouseIds}
        onRefresh={fetchWarehouses}
        isEn={isEn}
        onConfirm={(nextIds) => {
          setSelectedWarehouseIds(nextIds);
          fetchStocktakes({ warehouseIds: nextIds, pageNum: 1 });
        }}
      />
    </ErpPageContainer>
  );
}
