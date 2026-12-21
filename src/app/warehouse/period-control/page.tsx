"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Table,
  Input,
  Select,
  Button,
  Space,
  Checkbox,
  Tooltip,
  Typography,
  App,
} from "antd";
import type { ColumnType, ColumnsType } from "antd/es/table";
import {
  SearchOutlined,
  ReloadOutlined,
  LockOutlined,
  UnlockOutlined,
  CloseCircleFilled,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { ErpPageContainer } from "@/components/layout/ErpPageContainer";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import ApprovalBadge from "@/components/common/ApprovalBadge";
import { extractApiList, extractTotalRows } from "@/lib/api-client";
import { useTranslation } from "@/locales/LanguageContext";
import { warehouseApi } from "../api";
import {
  WarehousePeriodControlItem,
  WarehouseOption,
  PeriodLovOption,
  formatPeriodDisplay,
  formatAuditDateTime,
  isWeightedAverageCosting,
  buildCloseBlockReason,
  buildReopenBlockReason,
} from "./_components/types";
import {
  ClosePeriodModal,
  ReopenPeriodModal,
  PeriodAuditModal,
} from "./_components/PeriodActionModals";
import WarehouseMultiLovModal from "./_components/WarehouseMultiLovModal";

const { Text } = Typography;

const PRECHECK_COL_KEYS = new Set([
  "PendingDocCount",
  "NegativeStockCount",
  "UnpricedAvgIssueCount",
]);

export default function WarehousePeriodControlPage() {
  const { t, language } = useTranslation();
  const { message } = App.useApp();
  const isEn = language === "en";
  const numLocale = isEn ? "en-US" : "vi-VN";
  const currentYear = dayjs().year();

  // Filter states (map 1-1 với tham số API)
  const [selectedWarehouseIds, setSelectedWarehouseIds] = useState<(string | number)[]>([]);
  const [selectedYear, setSelectedYear] = useState<string>(String(currentYear));
  const [selectedPeriod, setSelectedPeriod] = useState<string | undefined>(undefined);
  const [selectedStatus, setSelectedStatus] = useState<"All" | "Open" | "Closed">("All");
  const [onlyWithWarnings, setOnlyWithWarnings] = useState(false);

  // Data states
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [loadingWarehouses, setLoadingWarehouses] = useState(false);
  const [isWarehouseLovOpen, setIsWarehouseLovOpen] = useState(false);
  const [periodLovOptions, setPeriodLovOptions] = useState<PeriodLovOption[]>([]);
  const [allRows, setAllRows] = useState<WarehousePeriodControlItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 50, total: 0 });
  const currentPage = pagination.current;
  const pageSize = pagination.pageSize;

  // Modal states
  const [closeTargets, setCloseTargets] = useState<WarehousePeriodControlItem[]>([]);
  const [reopenTarget, setReopenTarget] = useState<WarehousePeriodControlItem | null>(null);
  const [auditTarget, setAuditTarget] = useState<WarehousePeriodControlItem | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);

  // Tải danh sách kho từ API get-warehouse-list
  const fetchWarehouses = useCallback(async () => {
    setLoadingWarehouses(true);
    try {
      const data = await warehouseApi.getWarehouseList({
        PageNum: 1,
        PageSize: 500,
      });
      const list = extractApiList<any>(data);
      const mappedWhs: WarehouseOption[] = list
        .map((w: any, idx: number) => {
          const id = w.WarehouseId ?? w.Id ?? w.id ?? idx;
          return {
            WarehouseId: id,
            WarehouseCode: w.WarehouseCode || w.Code || w.code || `WH-${id}`,
            WarehouseName: w.WarehouseName || w.Name || w.name || "",
            CostingMethod: w.CostingMethod || w.costingMethod,
          };
        })
        .filter((w) => w.WarehouseName || w.WarehouseCode);

      setWarehouses(mappedWhs);
    } catch (err: any) {
      console.warn("Lỗi tải danh sách kho:", err instanceof Error ? err.message : err);
      message.error(
        err?.message ||
          (isEn ? "Failed to load warehouse list" : "Không thể tải danh sách kho")
      );
      setWarehouses([]);
    } finally {
      setLoadingWarehouses(false);
    }
  }, [isEn, message]);

  // Gọi API chính: api/get-inventory-period-control
  const fetchPeriodControlData = useCallback(
    async (
      overrides?: {
        warehouseIds?: (string | number)[];
        year?: string;
        period?: string | undefined;
        status?: "All" | "Open" | "Closed";
        keyword?: string;
        pageNum?: number;
        pageSize?: number;
      },
      skipCache = false
    ) => {
      const whIds = overrides?.warehouseIds ?? selectedWarehouseIds;
      const yearVal = overrides?.year !== undefined ? overrides.year : selectedYear;
      const periodVal = overrides && "period" in overrides ? overrides.period : selectedPeriod;
      const statusVal = overrides?.status ?? selectedStatus;
      const keywordVal = overrides?.keyword !== undefined ? overrides.keyword : "";
      const pageNum = overrides?.pageNum ?? currentPage;
      const requestedPageSize = overrides?.pageSize ?? pageSize;

      setLoading(true);
      try {
        const params: Record<string, any> = {
          WSId: "",
          Status: statusVal || "All",
          Keyword: keywordVal.trim(),
          PageNum: pageNum,
          PageSize: requestedPageSize,
        };

        if (whIds && whIds.length > 0) {
          params.WarehouseIds = whIds.map((id) =>
            !isNaN(Number(id)) ? Number(id) : id
          );
        }
        if (yearVal && !isNaN(Number(yearVal))) {
          params.Year = Number(yearVal);
        }
        if (periodVal) {
          params.Period = periodVal;
        }

        const res = await warehouseApi.getInventoryPeriodControl(params, {
          skipCache,
        });

        const list = extractApiList<any>(res);
        const mapped: WarehousePeriodControlItem[] = list.map((item: any, idx: number) => {
          const whId = item.WarehouseId ?? idx;
          const period = String(item.Period || "").trim();
          const rawStatus = String(item.Status || "Open").trim();
          const normalizedStatus =
            rawStatus.toLowerCase() === "closed" ? "Closed" : "Open";

          return {
            key: `${whId}_${period}_${item.PeriodControlId ?? idx}`,
            PeriodControlId: item.PeriodControlId ?? null,
            WarehouseId: whId,
            WarehouseCode: String(item.WarehouseCode || "").trim(),
            WarehouseName: String(item.WarehouseName || "").trim(),
            CostingMethod: String(item.CostingMethod || "").trim(),
            Period: period,
            Status: normalizedStatus,
            StatusName: item.StatusName ?? null,
            TotalMaterials: Number(item.TotalMaterials ?? 0),
            TotalClosingValue: Number(item.TotalClosingValue ?? 0),
            PendingDocCount: Number(item.PendingDocCount ?? 0),
            NegativeStockCount: Number(item.NegativeStockCount ?? 0),
            UnpricedAvgIssueCount: Number(item.UnpricedAvgIssueCount ?? 0),
            ClosedBy: item.ClosedBy ?? null,
            ClosedByName: item.ClosedByName ?? null,
            ClosedDate: item.ClosedDate ?? null,
            ReopenedBy: item.ReopenedBy ?? null,
            ReopenedByName: item.ReopenedByName ?? null,
            ReopenedDate: item.ReopenedDate ?? null,
            Remarks: item.Remarks ?? null,
            CreatedDate: item.CreatedDate ?? null,
            UpdatedDate: item.UpdatedDate ?? null,
            HasLaterClosedPeriod: Boolean(item.HasLaterClosedPeriod),
            CanClose: Boolean(item.CanClose),
            CanReopen: Boolean(item.CanReopen),
          };
        });

        setAllRows(mapped);
        const total = extractTotalRows(res, mapped.length);
        setPagination((prev) => ({
          ...prev,
          current: Number(res?.PageNum ?? pageNum),
          pageSize: Number(res?.PageSize ?? requestedPageSize),
          total,
        }));

        // Cập nhật danh sách LOV Kỳ khi chưa lọc riêng theo 1 kỳ (hoặc chờ API LOV Kỳ riêng)
        if (!periodVal) {
          const periodMap = new Map<string, PeriodLovOption>();
          mapped.forEach((r) => {
            if (!r.Period) return;
            if (!periodMap.has(r.Period)) {
              periodMap.set(r.Period, {
                Period: r.Period,
                TotalWarehouses: 0,
                OpenCount: 0,
                ClosedCount: 0,
              });
            }
            const opt = periodMap.get(r.Period)!;
            opt.TotalWarehouses += 1;
            if (r.Status === "Open") opt.OpenCount += 1;
            else opt.ClosedCount += 1;
          });
          setPeriodLovOptions(
            Array.from(periodMap.values()).sort((a, b) =>
              b.Period.localeCompare(a.Period)
            )
          );
        }
      } catch (err: any) {
        console.warn("Lỗi tải danh sách kiểm soát kỳ kho:", err instanceof Error ? err.message : err);
        message.error(
          err?.message ||
            (isEn
              ? "Failed to load inventory period control list"
              : "Không thể tải danh sách quản lý kỳ kế toán kho")
        );
        setAllRows([]);
        setPagination((prev) => ({ ...prev, total: 0 }));
      } finally {
        setLoading(false);
      }
    },
    [
      selectedWarehouseIds,
      selectedYear,
      selectedPeriod,
      selectedStatus,
      currentPage,
      pageSize,
      isEn,
      message,
    ]
  );

  useEffect(() => {
    fetchWarehouses();
    fetchPeriodControlData({ pageNum: 1, pageSize: 50 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lọc bổ sung phía client cho checkbox "Chỉ kỳ có cảnh báo" (các bộ lọc chính đã gửi lên server)
  const filteredRows = useMemo(() => {
    if (!onlyWithWarnings) return allRows;
    return allRows.filter(
      (r) =>
        r.PendingDocCount > 0 ||
        r.NegativeStockCount > 0 ||
        r.UnpricedAvgIssueCount > 0
    );
  }, [allRows, onlyWithWarnings]);

  // Chỉ giữ các dòng hợp lệ (CanClose = true) trong danh sách đang chọn
  const validSelectedKeys = useMemo(() => {
    const eligibleSet = new Set(
      filteredRows.filter((r) => r.CanClose).map((r) => r.key)
    );
    return selectedRowKeys.filter((k) => eligibleSet.has(String(k)));
  }, [filteredRows, selectedRowKeys]);

  // Tìm kỳ sau đang Closed của cùng kho (để hiển thị Tooltip Strict Reverse Reopen chính xác)
  const findLaterClosedPeriod = useCallback(
    (record: WarehousePeriodControlItem): string | null => {
      const later = allRows
        .filter(
          (other) =>
            String(other.WarehouseId) === String(record.WarehouseId) &&
            other.Period > record.Period &&
            other.Status === "Closed"
        )
        .sort((a, b) => b.Period.localeCompare(a.Period))[0];
      return later ? later.Period : null;
    },
    [allRows]
  );

  // Xác nhận Đóng kỳ (1 dòng hoặc Hàng loạt — gom theo Period tăng dần gọi POST api/upser-inventory-period mode CLOSE)
  const handleConfirmClose = async (remarks: string) => {
    if (closeTargets.length === 0) return;
    setSubmittingAction(true);
    try {
      // Gom các kho đã chọn theo từng kỳ Period (sắp xếp kỳ tăng dần để đóng tuần tự từ cũ -> mới)
      const periodGroupMap = new Map<string, (number | string)[]>();
      closeTargets.forEach((item) => {
        if (!item.Period) return;
        if (!periodGroupMap.has(item.Period)) {
          periodGroupMap.set(item.Period, []);
        }
        const whId = !isNaN(Number(item.WarehouseId))
          ? Number(item.WarehouseId)
          : item.WarehouseId;
        const list = periodGroupMap.get(item.Period)!;
        if (!list.includes(whId)) list.push(whId);
      });

      const sortedGroups = Array.from(periodGroupMap.entries()).sort((a, b) =>
        a[0].localeCompare(b[0])
      );

      let lastSuccessMessage = "";
      for (const [period, whIds] of sortedGroups) {
        const res: any = await warehouseApi.upsertInventoryPeriod(
          {
            Period: period,
            WarehouseIds: whIds,
            Remarks: remarks,
          },
          "CLOSE"
        );
        if (res?.Message) {
          lastSuccessMessage = res.Message;
        }
      }

      message.success(
        sortedGroups.length === 1 && lastSuccessMessage
          ? lastSuccessMessage
          : isEn
          ? `Successfully closed ${closeTargets.length} warehouse period(s).`
          : `Khóa sổ thành công ${closeTargets.length} kỳ kho.`
      );

      setSelectedRowKeys([]);
      setCloseTargets([]);
      await fetchPeriodControlData(undefined, true);
    } catch (err: any) {
      console.warn("Lỗi đóng kỳ kho:", err instanceof Error ? err.message : err);
      message.error(
        err?.message ||
          (isEn ? "Failed to close inventory period!" : "Khóa sổ kỳ kho thất bại!")
      );
    } finally {
      setSubmittingAction(false);
    }
  };

  // Xác nhận Mở lại kỳ (1 dòng, bắt buộc Remarks — gọi POST api/upser-inventory-period mode REOPEN)
  const handleConfirmReopen = async (remarks: string) => {
    if (!reopenTarget) return;
    setSubmittingAction(true);
    try {
      const whId = !isNaN(Number(reopenTarget.WarehouseId))
        ? Number(reopenTarget.WarehouseId)
        : reopenTarget.WarehouseId;

      const res: any = await warehouseApi.upsertInventoryPeriod(
        {
          Period: reopenTarget.Period,
          WarehouseIds: [whId],
          Remarks: remarks,
        },
        "REOPEN"
      );

      message.success(
        res?.Message ||
          (isEn
            ? `Reopened period ${formatPeriodDisplay(reopenTarget.Period)} successfully.`
            : `Mở lại kỳ kế toán kho ${formatPeriodDisplay(reopenTarget.Period)} thành công.`)
      );

      setReopenTarget(null);
      await fetchPeriodControlData(undefined, true);
    } catch (err: any) {
      console.warn("Lỗi mở lại kỳ kho:", err instanceof Error ? err.message : err);
      message.error(
        err?.message ||
          (isEn ? "Failed to reopen inventory period!" : "Mở lại kỳ kho thất bại!")
      );
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleResetFilters = () => {
    const defaultYear = String(currentYear);
    setSelectedWarehouseIds([]);
    setSelectedYear(defaultYear);
    setSelectedPeriod(undefined);
    setSelectedStatus("All");
    setOnlyWithWarnings(false);
    setSelectedRowKeys([]);
    setPagination((prev) => ({ ...prev, current: 1 }));
    fetchWarehouses();
    fetchPeriodControlData(
      {
        warehouseIds: [],
        year: defaultYear,
        period: undefined,
        status: "All",
        keyword: "",
        pageNum: 1,
      },
      true
    );
  };

  const renderPrecheckCell = useCallback((val: number, color: string, tooltip: string) => {
    if (val > 0) {
      return (
        <Tooltip title={tooltip}>
          <span
            style={{
              display: "inline-block",
              padding: "1px 8px",
              borderRadius: 4,
              fontWeight: 600,
              fontSize: 12.5,
              background: `${color}18`,
              color,
            }}
          >
            {val.toLocaleString(numLocale)}
          </span>
        </Tooltip>
      );
    }
    return <span style={{ color: "#CBD5E1", fontSize: 12.5 }}>0</span>;
  }, [numLocale]);

  // 11 cột lá phẳng (truyền vào usePersistedTableColumns để resize/ẩn hiện/lưu localStorage đầy đủ)
  const rawColumns: (ColumnType<WarehousePeriodControlItem> & { cannotHide?: boolean })[] =
    useMemo(
      () => [
        {
          title: t.table?.stt || (isEn ? "No." : "STT"),
          key: "stt",
          width: 44,
          align: "center",
          cannotHide: true,
          render: (_val, _record, index) =>
            (currentPage - 1) * pageSize + index + 1,
        },
        {
          title: isEn ? "Period" : "Kỳ kho",
          dataIndex: "Period",
          key: "Period",
          width: 82,
          align: "center",
          cannotHide: true,
          render: (val: string) => (
            <span
              style={{
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                fontWeight: 600,
                color: "#008f89",
                fontSize: 12.5,
              }}
            >
              {formatPeriodDisplay(val)}
            </span>
          ),
        },
        {
          title: isEn ? "Warehouse Code" : "Mã kho",
          dataIndex: "WarehouseCode",
          key: "WarehouseCode",
          width: 115,
          render: (val: string) => (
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
          title: isEn ? "Warehouse / Costing" : "Tên kho / PP tính giá",
          dataIndex: "WarehouseName",
          key: "WarehouseName",
          width: 220,
          render: (val: string, record) => (
            <div style={{ lineHeight: "17px" }}>
              <div style={{ color: "#123443", fontSize: 12.5 }}>{val || "---"}</div>
              {record.CostingMethod && (
                <div style={{ fontSize: 11, color: "#718894" }}>
                  {record.CostingMethod}
                </div>
              )}
            </div>
          ),
        },
        {
          title: isEn ? "Materials" : "SL vật tư",
          dataIndex: "TotalMaterials",
          key: "TotalMaterials",
          width: 78,
          align: "right",
          render: (val: number) => (
            <span style={{ color: "#123443", fontSize: 12.5 }}>
              {Number(val || 0).toLocaleString(numLocale)}
            </span>
          ),
        },
        {
          title: isEn ? "Closing Value" : "Giá trị tồn cuối",
          dataIndex: "TotalClosingValue",
          key: "TotalClosingValue",
          width: 118,
          align: "right",
          render: (val: number) => (
            <span style={{ color: "#123443", fontSize: 12.5 }}>
              {Number(val || 0).toLocaleString(numLocale)}
            </span>
          ),
        },
        {
          title: isEn ? "Pending Docs" : "Chờ duyệt",
          dataIndex: "PendingDocCount",
          key: "PendingDocCount",
          width: 82,
          align: "right",
          render: (val: number) =>
            renderPrecheckCell(
              Number(val || 0),
              "#dc2626",
              isEn
                ? "Inventory documents pending approval (Status = 2)"
                : "Phiếu kho còn đang Chờ duyệt (Status = 2)"
            ),
        },
        {
          title: isEn ? "Neg. Stock" : "Tồn âm",
          dataIndex: "NegativeStockCount",
          key: "NegativeStockCount",
          width: 74,
          align: "right",
          render: (val: number) =>
            renderPrecheckCell(
              Number(val || 0),
              "#ea580c",
              isEn
                ? "Materials with negative closing quantity (ClosingQty < 0)"
                : "Vật tư có tồn cuối kỳ âm (ClosingQty < 0)"
            ),
        },
        {
          title: isEn ? "Unpriced Avg" : "Chưa áp giá BQ",
          dataIndex: "UnpricedAvgIssueCount",
          key: "UnpricedAvgIssueCount",
          width: 108,
          align: "right",
          render: (val: number, record) => {
            if (!isWeightedAverageCosting(record.CostingMethod)) {
              return (
                <Tooltip
                  title={
                    isEn
                      ? "Applies to Weighted Average warehouses only"
                      : "Chỉ áp dụng cho kho tính giá Bình quân"
                  }
                >
                  <span style={{ color: "#CBD5E1" }}>—</span>
                </Tooltip>
              );
            }
            return renderPrecheckCell(
              Number(val || 0),
              "#d97706",
              isEn
                ? "Approved issue documents not yet priced by weighted average"
                : "Phiếu xuất đã duyệt chưa chạy áp giá bình quân"
            );
          },
        },
        {
          title: t.table?.status || (isEn ? "Status" : "Trạng thái"),
          dataIndex: "Status",
          key: "Status",
          width: 118,
          align: "left",
          render: (status: "Open" | "Closed", record) => (
            <ApprovalBadge
              val={status}
              record={record}
              customLabel={
                record.StatusName ||
                (status === "Closed"
                  ? isEn
                    ? "Closed"
                    : "Đã đóng kỳ"
                  : isEn
                  ? "Open"
                  : "Đang mở")
              }
            />
          ),
        },
        {
          title: isEn ? "Close / Reopen Audit" : "Lịch sử đóng / mở",
          key: "AuditTrail",
          width: 150,
          render: (_val, record) => {
            if (record.Status === "Closed" && record.ClosedDate) {
              return (
                <Tooltip
                  title={
                    isEn
                      ? "Click to view full audit history & remarks"
                      : "Nhấp xem chi tiết lịch sử đóng/mở & ghi chú"
                  }
                >
                  <div
                    onClick={() => setAuditTarget(record)}
                    style={{ cursor: "pointer", lineHeight: "16px" }}
                  >
                    <div style={{ fontSize: 12, color: "#123443" }}>
                      {isEn ? "Closed: " : "Đóng: "}
                      {record.ClosedByName || record.ClosedBy || "---"}
                    </div>
                    <div style={{ fontSize: 11, color: "#718894" }}>
                      {formatAuditDateTime(record.ClosedDate)}
                    </div>
                  </div>
                </Tooltip>
              );
            }
            if (record.ReopenedDate) {
              return (
                <Tooltip
                  title={
                    isEn
                      ? "Click to view full audit history & remarks"
                      : "Nhấp xem chi tiết lịch sử đóng/mở & ghi chú"
                  }
                >
                  <div
                    onClick={() => setAuditTarget(record)}
                    style={{ cursor: "pointer", lineHeight: "16px" }}
                  >
                    <div style={{ fontSize: 12, color: "#b45309" }}>
                      {isEn ? "Reopened: " : "Mở lại: "}
                      {record.ReopenedByName || record.ReopenedBy || "---"}
                    </div>
                    <div style={{ fontSize: 11, color: "#718894" }}>
                      {formatAuditDateTime(record.ReopenedDate)}
                    </div>
                  </div>
                </Tooltip>
              );
            }
            return <span style={{ color: "#94A3B8" }}>---</span>;
          },
        },
        {
          title: t.table?.action || (isEn ? "Action" : "Thao tác"),
          key: "action",
          width: 114,
          align: "center",
          cannotHide: true,
          render: (_val, record) => {
            if (record.Status === "Open") {
              const reason = record.CanClose
                ? isEn
                  ? "Close this warehouse period"
                  : "Đóng kỳ kho này"
                : buildCloseBlockReason(record, isEn);
              return (
                <Tooltip title={reason}>
                  <span style={{ display: "inline-block" }}>
                    <Button
                      size="small"
                      type={record.CanClose ? "primary" : "default"}
                      icon={<LockOutlined />}
                      disabled={!record.CanClose}
                      onClick={() => setCloseTargets([record])}
                      style={{
                        ...(record.CanClose
                          ? {
                              background: "#008f89",
                              borderColor: "#008f89",
                              color: "#ffffff",
                            }
                          : {}),
                        borderRadius: 6,
                        fontSize: 12,
                        height: 28,
                      }}
                    >
                      {isEn ? "Close" : "Đóng kỳ"}
                    </Button>
                  </span>
                </Tooltip>
              );
            }

            const laterPeriod = findLaterClosedPeriod(record);
            const reopenReason = record.CanReopen
              ? isEn
                ? "Reopen this warehouse period"
                : "Mở lại kỳ kho này"
              : buildReopenBlockReason(record, laterPeriod, isEn);

            return (
              <Tooltip title={reopenReason}>
                <span style={{ display: "inline-block" }}>
                  <Button
                    size="small"
                    icon={<UnlockOutlined />}
                    disabled={!record.CanReopen}
                    onClick={() => setReopenTarget(record)}
                    style={{
                      ...(record.CanReopen
                        ? {
                            background: "#eef8f6",
                            borderColor: "#b2ded9",
                            color: "#008f89",
                          }
                        : {}),
                      borderRadius: 6,
                      fontSize: 12,
                      height: 28,
                    }}
                  >
                    {isEn ? "Reopen" : "Mở lại"}
                  </Button>
                </span>
              </Tooltip>
            );
          },
        },
      ],
      [t, isEn, numLocale, currentPage, pageSize, findLaterClosedPeriod, renderPrecheckCell]
    );

  const { tableColumns, scrollX } = usePersistedTableColumns<WarehousePeriodControlItem>({
    tableKey: "warehouse_period_control_v3",
    columns: rawColumns,
    actionColumnKey: "action",
    defaultScrollX: 1280,
  });

  // Gộp nhóm tiêu đề "Kiểm tra trước đóng kỳ (Pre-check)" cho các cột Pre-check liền kề
  const groupedTableColumns: ColumnsType<WarehousePeriodControlItem> = useMemo(() => {
    const result: ColumnsType<WarehousePeriodControlItem> = [];
    let i = 0;
    while (i < tableColumns.length) {
      const col: any = tableColumns[i];
      const key = String(col.key ?? col.dataIndex ?? "");
      if (PRECHECK_COL_KEYS.has(key)) {
        const groupChildren: any[] = [];
        while (
          i < tableColumns.length &&
          PRECHECK_COL_KEYS.has(
            String((tableColumns[i] as any).key ?? (tableColumns[i] as any).dataIndex ?? "")
          )
        ) {
          groupChildren.push(tableColumns[i]);
          i++;
        }
        result.push({
          title: (
            <span style={{ color: "#008f89", fontWeight: 700 }}>
              {isEn ? "Pre-check Validation" : "Kiểm tra trước đóng kỳ (Pre-check)"}
            </span>
          ),
          key: "precheck_group",
          children: groupChildren,
        } as any);
      } else {
        result.push(col);
        i++;
      }
    }
    return result;
  }, [tableColumns, isEn]);

  // Tổng hợp cho Table.Summary fixed
  const summaryTotals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => ({
        materials: acc.materials + Number(r.TotalMaterials || 0),
        closingValue: acc.closingValue + Number(r.TotalClosingValue || 0),
        pending: acc.pending + Number(r.PendingDocCount || 0),
        negative: acc.negative + Number(r.NegativeStockCount || 0),
        unpriced: acc.unpriced + Number(r.UnpricedAvgIssueCount || 0),
      }),
      { materials: 0, closingValue: 0, pending: 0, negative: 0, unpriced: 0 }
    );
  }, [filteredRows]);

  const yearOptions = useMemo(() => {
    return [
      { value: "", label: isEn ? "All Years" : "Tất cả năm" },
      { value: String(currentYear), label: `${isEn ? "Year" : "Năm"} ${currentYear}` },
      { value: String(currentYear - 1), label: `${isEn ? "Year" : "Năm"} ${currentYear - 1}` },
    ];
  }, [currentYear, isEn]);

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

  return (
    <ErpPageContainer>
      <style>{`
        .period-control-table.erp-full-table .ant-table-body {
          overflow-y: scroll !important;
        }
      `}</style>
      {/* Thanh Bộ lọc + Đóng hàng loạt hợp lệ (1 dòng gọn duy nhất) */}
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
          {/* Popup LOV Kho nhiều lựa chọn có checkbox (WarehouseIds) */}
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
                width: 210,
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
                        setSelectedRowKeys([]);
                        fetchPeriodControlData({ warehouseIds: [], pageNum: 1 });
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

          {/* Năm (Year) */}
          <Select
            value={selectedYear}
            onChange={(val) => {
              const nextPeriod =
                val && selectedPeriod && !selectedPeriod.startsWith(val)
                  ? undefined
                  : selectedPeriod;
              setSelectedYear(val);
              setSelectedPeriod(nextPeriod);
              setSelectedRowKeys([]);
              fetchPeriodControlData({ year: val, period: nextPeriod, pageNum: 1 });
            }}
            style={{ width: 112 }}
            options={yearOptions}
          />

          {/* LOV Kỳ (Period) */}
          <Select
            showSearch
            allowClear
            placeholder={isEn ? "All Periods" : "Tất cả kỳ"}
            value={selectedPeriod}
            onChange={(val) => {
              setSelectedPeriod(val);
              setSelectedRowKeys([]);
              fetchPeriodControlData({ period: val, pageNum: 1 });
            }}
            style={{ width: 135 }}
            popupMatchSelectWidth={230}
            optionFilterProp="searchLabel"
            options={periodLovOptions.map((p) => ({
              value: p.Period,
              searchLabel: `${formatPeriodDisplay(p.Period)} ${p.Period}`,
              label: (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <span
                    style={{
                      fontFamily:
                        "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                      fontWeight: 600,
                      color: "#008f89",
                    }}
                  >
                    {formatPeriodDisplay(p.Period)}
                  </span>
                  <span style={{ fontSize: 11.5, color: "#718894" }}>
                    {p.TotalWarehouses} {isEn ? "wh" : "kho"}
                    {p.OpenCount > 0
                      ? ` (${p.OpenCount} ${isEn ? "open" : "mở"})`
                      : ""}
                  </span>
                </div>
              ),
            }))}
            filterOption={(input, option: any) =>
              String(option?.searchLabel ?? "")
                .toLowerCase()
                .includes(input.toLowerCase())
            }
          />

          {/* Trạng thái (Status) */}
          <Select
            value={selectedStatus}
            onChange={(val) => {
              setSelectedStatus(val);
              setSelectedRowKeys([]);
              fetchPeriodControlData({ status: val, pageNum: 1 });
            }}
            style={{ width: 145 }}
            options={[
              { value: "All", label: isEn ? "All Statuses" : "Tất cả trạng thái" },
              { value: "Open", label: isEn ? "Open" : "Đang mở" },
              { value: "Closed", label: isEn ? "Closed" : "Đã đóng kỳ" },
            ]}
          />

          {/* Lọc nhanh kỳ có cảnh báo */}
          <Checkbox
            checked={onlyWithWarnings}
            onChange={(e) => {
              setOnlyWithWarnings(e.target.checked);
              setPagination((p) => ({ ...p, current: 1 }));
            }}
            style={{ fontSize: 13, color: "#334155", marginLeft: 4, whiteSpace: "nowrap" }}
          >
            {isEn ? "Warnings only" : "Chỉ kỳ có cảnh báo"}
          </Checkbox>

          <Button
            icon={<ReloadOutlined style={{ color: "#008f89" }} />}
            onClick={handleResetFilters}
            loading={loading}
            style={{
              height: 32,
              borderRadius: 6,
              borderColor: "#dce5e6",
              color: "#334155",
            }}
          >
            {t.common?.refresh || (isEn ? "Refresh" : "Làm mới")}
          </Button>
        </div>

        {/* Đóng kỳ hàng loạt cho các dòng hợp lệ (CanClose = true) */}
        <Button
          type="primary"
          icon={<LockOutlined />}
          disabled={validSelectedKeys.length === 0}
          onClick={() => {
            const targets = filteredRows.filter((r) =>
              validSelectedKeys.includes(r.key)
            );
            if (targets.length > 0) setCloseTargets(targets);
          }}
          style={{
            ...(validSelectedKeys.length > 0
              ? {
                  background: "#008f89",
                  borderColor: "#008f89",
                  boxShadow: "0 2px 4px rgba(0, 143, 137, 0.2)",
                }
              : {}),
            height: 32,
            borderRadius: 6,
            fontWeight: 500,
            flexShrink: 0,
          }}
        >
          {isEn ? "Close Selected" : "Đóng kỳ đã chọn"}
          {validSelectedKeys.length > 0 ? ` (${validSelectedKeys.length})` : ""}
        </Button>
      </div>

      {/* Bảng dữ liệu Full Canvas */}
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
          className="period-control-table erp-full-table"
          tableLayout="fixed"
          bordered
          size="small"
          components={{ header: { cell: ResizableTitle } }}
          rowKey="key"
          columns={groupedTableColumns}
          dataSource={filteredRows}
          loading={loading}
          rowSelection={{
            columnWidth: 40,
            selectedRowKeys: validSelectedKeys,
            onChange: (keys) => setSelectedRowKeys(keys),
            getCheckboxProps: (record) => ({
              disabled: !record.CanClose,
            }),
            renderCell: (_checked, record, _index, originNode) => {
              if (!record.CanClose) {
                return (
                  <Tooltip title={buildCloseBlockReason(record, isEn)}>
                    <span>{originNode}</span>
                  </Tooltip>
                );
              }
              return originNode;
            },
          }}
          summary={() => {
            if (filteredRows.length === 0) return null;
            // +1 offset cho cột selection checkbox
            const summaryKeys = new Set([
              "TotalMaterials",
              "TotalClosingValue",
              "PendingDocCount",
              "NegativeStockCount",
              "UnpricedAvgIssueCount",
            ]);
            const firstIdx = tableColumns.findIndex((c: any) =>
              summaryKeys.has(String(c.key ?? c.dataIndex ?? ""))
            );
            const leadingSpan = (firstIdx > 0 ? firstIdx : 1) + 1;
            const remainingCols = tableColumns.slice(firstIdx > 0 ? firstIdx : 1);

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

                    if (key === "TotalMaterials") {
                      return (
                        <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                          <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                            {summaryTotals.materials.toLocaleString(numLocale)}
                          </Text>
                        </Table.Summary.Cell>
                      );
                    }
                    if (key === "TotalClosingValue") {
                      return (
                        <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                          <Text strong style={{ color: "#008f89", fontSize: 12.5 }}>
                            {summaryTotals.closingValue.toLocaleString(numLocale)}
                          </Text>
                        </Table.Summary.Cell>
                      );
                    }
                    if (key === "PendingDocCount") {
                      return (
                        <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                          <Text
                            strong
                            style={{
                              color: summaryTotals.pending > 0 ? "#dc2626" : "#94A3B8",
                              fontSize: 12.5,
                            }}
                          >
                            {summaryTotals.pending.toLocaleString(numLocale)}
                          </Text>
                        </Table.Summary.Cell>
                      );
                    }
                    if (key === "NegativeStockCount") {
                      return (
                        <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                          <Text
                            strong
                            style={{
                              color: summaryTotals.negative > 0 ? "#ea580c" : "#94A3B8",
                              fontSize: 12.5,
                            }}
                          >
                            {summaryTotals.negative.toLocaleString(numLocale)}
                          </Text>
                        </Table.Summary.Cell>
                      );
                    }
                    if (key === "UnpricedAvgIssueCount") {
                      return (
                        <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                          <Text
                            strong
                            style={{
                              color: summaryTotals.unpriced > 0 ? "#d97706" : "#94A3B8",
                              fontSize: 12.5,
                            }}
                          >
                            {summaryTotals.unpriced.toLocaleString(numLocale)}
                          </Text>
                        </Table.Summary.Cell>
                      );
                    }
                    return (
                      <Table.Summary.Cell key={key} index={index} {...fixedProps} />
                    );
                  })}
                </Table.Summary.Row>
              </Table.Summary>
            );
          }}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: onlyWithWarnings ? filteredRows.length : pagination.total,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50", "100"],
            onChange: (page, pageSize) => {
              setSelectedRowKeys([]);
              fetchPeriodControlData({ pageNum: page, pageSize });
            },
            showTotal: (total, range) =>
              `${range[0]}–${range[1]} / ${total} ${isEn ? "periods" : "kỳ kho"}`,
          }}
          scroll={{ x: scrollX + 40, y: "100%" }}
        />
      </div>

      {/* Modal Đóng kỳ (1 dòng hoặc Hàng loạt) */}
      <ClosePeriodModal
        open={closeTargets.length > 0}
        targets={closeTargets}
        submitting={submittingAction}
        isEn={isEn}
        onCancel={() => setCloseTargets([])}
        onConfirm={handleConfirmClose}
      />

      {/* Modal Mở lại kỳ (bắt buộc nhập lý do Remarks) */}
      <ReopenPeriodModal
        open={Boolean(reopenTarget)}
        target={reopenTarget}
        submitting={submittingAction}
        isEn={isEn}
        onCancel={() => setReopenTarget(null)}
        onConfirm={handleConfirmReopen}
      />

      {/* Modal Lịch sử đóng / mở kỳ & Remarks */}
      <PeriodAuditModal
        open={Boolean(auditTarget)}
        record={auditTarget}
        isEn={isEn}
        onClose={() => setAuditTarget(null)}
      />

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
          setSelectedRowKeys([]);
          fetchPeriodControlData({ warehouseIds: nextIds, pageNum: 1 });
        }}
      />
    </ErpPageContainer>
  );
}
