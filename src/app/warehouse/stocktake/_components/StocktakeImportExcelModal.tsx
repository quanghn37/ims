"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import {
  Modal,
  Button,
  Upload,
  Typography,
  Table,
  Space,
  Spin,
  Input,
  InputNumber,
  Tooltip,
  Popconfirm,
  Segmented,
  App,
} from "antd";
import {
  FileExcelOutlined,
  InfoCircleFilled,
  CloudUploadOutlined,
  LoadingOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import { useTranslation } from "@/locales/LanguageContext";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedColumnWidths } from "@/lib/table-utils";
import ApprovalBadge from "@/components/common/ApprovalBadge";
import ActionIconButton from "@/components/common/ActionIconButton";
import { warehouseApi } from "../../api";

const STORAGE_KEY_STOCKTAKE_IMPORT_EXCEL = "table_cols_stocktake_import_excel_v2";

const { Text } = Typography;
const { Dragger } = Upload;

export interface StocktakeImportRowPatch {
  LocalId: number;
  ItemCode?: string;
  Qnty?: number | null;
  Remarks?: string;
  IsDeleted?: boolean;
}

export interface StocktakeImportPreviewRow {
  RowNum?: number;
  LocalId: number;
  SubmissionId?: number | null;
  MaterialId?: number | null;
  ItemCode?: string | null;
  ItemName?: string | null;
  Unit?: string | null;
  SystemQty?: number | string | null;
  QntyRaw?: string | null;
  Qnty?: number | string | null;
  DiffQty?: number | string | null;
  UnitPrice?: number | string | null;
  Amount?: number | string | null;
  DiffValue?: number | string | null;
  Remarks?: string | null;
  RowStatus?: "VALID" | "SKIPPED" | "INVALID" | string;
  IsValid: boolean | number;
  ErrorMessage?: string | null;
  Messenger?: string | null;
}

export interface StocktakePreviewResult {
  cacheId?: string;
  canImport?: boolean;
  total?: number;
  validCount?: number;
  skippedCount?: number;
  invalidCount?: number;
  message?: string;
  data?: StocktakeImportPreviewRow[];
}

interface StocktakeImportExcelModalProps {
  open: boolean;
  onClose: () => void;
  stocktakeId: number | null;
  docCode?: string;
  onImported?: () => void;
}

function parseNumericValue(val: unknown): number {
  if (val === undefined || val === null || val === "") return 0;
  const num = Number(String(val).replace(/,/g, "").trim());
  return Number.isFinite(num) ? num : 0;
}

function parseNullableNumber(val: unknown): number | null {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).replace(/,/g, "").trim();
  if (trimmed === "") return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function isRowSkipped(row: StocktakeImportPreviewRow): boolean {
  return String(row.RowStatus || "").toUpperCase() === "SKIPPED";
}

function isRowValid(row: StocktakeImportPreviewRow): boolean {
  if (isRowSkipped(row)) return true;
  return row.IsValid === true || row.IsValid === 1 || String(row.RowStatus || "").toUpperCase() === "VALID";
}

function buildPreviewState(res: any, fallbackCacheId?: string): StocktakePreviewResult {
  const rows: StocktakeImportPreviewRow[] = Array.isArray(res?.Data)
    ? res.Data
    : Array.isArray(res?.data)
    ? res.data
    : [];

  const total = res?.Total !== undefined ? Number(res.Total) : rows.length;
  const skippedCount =
    res?.SkippedCount !== undefined
      ? Number(res.SkippedCount)
      : rows.filter((r) => isRowSkipped(r)).length;
  const invalidCount =
    res?.InvalidCount !== undefined
      ? Number(res.InvalidCount)
      : rows.filter((r) => !isRowSkipped(r) && !isRowValid(r)).length;
  const validCount =
    res?.ValidCount !== undefined
      ? Number(res.ValidCount)
      : rows.filter((r) => !isRowSkipped(r) && isRowValid(r)).length;

  const canImport =
    res?.CanImport !== undefined
      ? Boolean(res.CanImport)
      : validCount > 0 && invalidCount === 0;

  return {
    cacheId: res?.CacheId || res?.Cacheid || fallbackCacheId,
    canImport,
    total,
    validCount,
    skippedCount,
    invalidCount,
    message: res?.Message || res?.message || "",
    data: rows,
  };
}

export default function StocktakeImportExcelModal({
  open,
  onClose,
  stocktakeId,
  docCode,
  onImported,
}: StocktakeImportExcelModalProps) {
  const { t, language } = useTranslation();
  const { message } = App.useApp();
  const isEn = language === "en";
  const numLocale = isEn ? "en-US" : "vi-VN";

  const [importFileList, setImportFileList] = useState<any[]>([]);
  const [previewing, setPreviewing] = useState(false);
  const [revalidating, setRevalidating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [previewResult, setPreviewResult] = useState<StocktakePreviewResult | null>(null);
  const [editedRows, setEditedRows] = useState<Record<number, StocktakeImportRowPatch>>({});
  const [deletingLocalId, setDeletingLocalId] = useState<number | null>(null);
  const [filterMode, setFilterMode] = useState<"all" | "error">("all");

  useEffect(() => {
    if (!open) {
      setImportFileList([]);
      setPreviewResult(null);
      setEditedRows({});
      setDeletingLocalId(null);
      setFilterMode("all");
      setPreviewing(false);
      setRevalidating(false);
      setImporting(false);
    }
  }, [open]);

  useEffect(() => {
    setEditedRows({});
    setFilterMode("all");
  }, [previewResult?.cacheId]);

  useEffect(() => {
    if ((previewResult?.invalidCount || 0) === 0 && Object.keys(editedRows).length === 0) {
      setFilterMode("all");
    }
  }, [previewResult?.invalidCount, editedRows]);

  // Bước 1 + 2: Upload file -> api/import-data lấy CacheId -> gọi api/stocktake/import-preview (Mode: VALIDATE)
  const handleSelectFile = async (rawFile: any) => {
    if (!stocktakeId) {
      message.warning(
        isEn ? "Stocktake ID not found." : "Không tìm thấy mã biên bản kiểm kê để import."
      );
      return;
    }

    const cleanFile = rawFile?.originFileObj || rawFile;
    if (!cleanFile) return;

    setEditedRows({});
    setImportFileList([cleanFile]);
    setPreviewing(true);
    setPreviewResult(null);

    try {
      // 1. Upload file Excel vào DataTemp (WorkType = Inventory_stocktake, StartRow = 8, SourceId = StocktakeId)
      const formData = new FormData();
      formData.append("file", cleanFile);
      formData.append("WorkType", "Inventory_stocktake");
      formData.append("StartRow", "8");
      formData.append("SourceId", String(stocktakeId));

      const uploadRes: any = await warehouseApi.uploadImportData(formData);
      const cacheId =
        uploadRes?.CacheId ||
        uploadRes?.Cacheid ||
        uploadRes?.Results?.[0]?.CacheId ||
        uploadRes?.Result?.CacheId;

      if (!cacheId) {
        throw new Error(
          uploadRes?.Message ||
            (isEn ? "Failed to obtain CacheId from upload." : "Không thể lấy CacheId phiên làm việc.")
        );
      }

      // 2. Gọi API kiểm tra & xem trước (Mode: VALIDATE)
      let previewRes: any;
      try {
        previewRes = await warehouseApi.importStocktakePreview({
          Mode: "VALIDATE",
          CacheId: cacheId,
          StocktakeId: Number(stocktakeId),
          Rows: [],
        });
      } catch (previewErr: any) {
        if (previewErr?.data && Array.isArray(previewErr.data.Data)) {
          previewRes = previewErr.data;
        } else {
          throw previewErr;
        }
      }

      const nextState = buildPreviewState(previewRes, cacheId);
      setPreviewResult(nextState);

      if (nextState.canImport) {
        message.success(
          previewRes?.Message ||
            (isEn
              ? "All data is valid and ready to import."
              : "Kiểm tra hợp lệ, sẵn sàng import số liệu kiểm kê.")
        );
      } else {
        message.warning(
          previewRes?.Message ||
            (isEn
              ? `${nextState.invalidCount} row(s) have errors. You can edit or delete them directly in the table.`
              : `Có ${nextState.invalidCount} dòng chưa hợp lệ. Bạn có thể sửa hoặc xóa trực tiếp trên lưới.`)
        );
      }
    } catch (err: any) {
      console.warn("Preview Stocktake Excel Error:", err?.message || err);
      message.error(
        err?.message ||
          (isEn
            ? "Failed to upload and validate Excel file."
            : "Tải lên và kiểm tra file Excel thất bại.")
      );
      setImportFileList([]);
      setPreviewResult(null);
    } finally {
      setPreviewing(false);
    }
  };

  const handleCellChange = useCallback(
    (
      row: StocktakeImportPreviewRow,
      field: "ItemCode" | "Qnty" | "Remarks",
      value: string | number | null
    ) => {
      const localId = Number(row.LocalId);
      setEditedRows((prev) => {
        const existing = prev[localId];
        const nextPatch: StocktakeImportRowPatch = {
          LocalId: localId,
          ItemCode:
            existing?.ItemCode !== undefined ? existing.ItemCode : String(row.ItemCode ?? ""),
          Qnty: existing && "Qnty" in existing ? existing.Qnty : parseNullableNumber(row.Qnty),
          Remarks: existing?.Remarks !== undefined ? existing.Remarks : String(row.Remarks ?? ""),
        };

        if (field === "ItemCode") {
          nextPatch.ItemCode = String(value ?? "");
        } else if (field === "Qnty") {
          nextPatch.Qnty =
            value === null || value === undefined || value === ""
              ? null
              : Math.max(0, Number(value) || 0);
        } else if (field === "Remarks") {
          nextPatch.Remarks = String(value ?? "");
        }

        return {
          ...prev,
          [localId]: nextPatch,
        };
      });
    },
    []
  );

  // Kiểm tra lại / Xóa dòng trên CacheId hiện tại (POST api/stocktake/import-preview với Rows)
  const revalidateWithServer = useCallback(
    async (
      patches: StocktakeImportRowPatch[],
      options?: { isDelete?: boolean }
    ): Promise<boolean> => {
      if (!stocktakeId || !previewResult?.cacheId) return false;
      setRevalidating(true);
      try {
        let previewRes: any;
        try {
          previewRes = await warehouseApi.importStocktakePreview({
            Mode: "VALIDATE",
            CacheId: previewResult.cacheId,
            StocktakeId: Number(stocktakeId),
            Rows: patches,
          });
        } catch (err: any) {
          if (err?.data && Array.isArray(err.data.Data)) {
            previewRes = err.data;
          } else {
            throw err;
          }
        }

        const nextState = buildPreviewState(previewRes, previewResult.cacheId);
        setPreviewResult(nextState);

        if (options?.isDelete) {
          message.success(
            previewRes?.Message ||
              (isEn ? "Deleted row from import preview." : "Đã xóa dòng khỏi danh sách import.")
          );
        } else if (nextState.canImport) {
          message.success(
            previewRes?.Message ||
              (isEn
                ? "All data is valid and ready to import."
                : "Tất cả dữ liệu hợp lệ, sẵn sàng import.")
          );
        } else {
          message.warning(
            previewRes?.Message ||
              (isEn
                ? `${nextState.invalidCount} row(s) still have errors.`
                : `Vẫn còn ${nextState.invalidCount} dòng lỗi cần chỉnh sửa.`)
          );
        }
        return true;
      } catch (err: any) {
        console.warn("Revalidate Stocktake Import Error:", err?.message || err);
        message.error(
          err?.message || (isEn ? "Re-validation failed." : "Kiểm tra lại dữ liệu thất bại.")
        );
        return false;
      } finally {
        setRevalidating(false);
      }
    },
    [stocktakeId, previewResult?.cacheId, isEn, message]
  );

  const handleDeleteRow = useCallback(
    async (row: StocktakeImportPreviewRow) => {
      const localId = Number(row.LocalId);
      if (!Number.isFinite(localId)) return;
      setDeletingLocalId(localId);
      try {
        const otherPatches = Object.values(editedRows).filter(
          (p) => Number(p.LocalId) !== localId
        );
        const payloadRows: StocktakeImportRowPatch[] = [
          ...otherPatches,
          { LocalId: localId, IsDeleted: true },
        ];
        const ok = await revalidateWithServer(payloadRows, { isDelete: true });
        if (ok) {
          setEditedRows({});
        }
      } finally {
        setDeletingLocalId(null);
      }
    },
    [editedRows, revalidateWithServer]
  );

  const handleClickRevalidate = useCallback(async () => {
    const patches = Object.values(editedRows);
    const ok = await revalidateWithServer(patches);
    if (ok) {
      setEditedRows({});
    }
  }, [editedRows, revalidateWithServer]);

  // Bước 3: Thực thi Import chính thức (POST api/stocktake/import-execute, Mode: EXECUTE)
  const handleClickExecute = useCallback(async () => {
    if (!stocktakeId || !previewResult?.cacheId) return;
    const patches = Object.values(editedRows);
    setImporting(true);
    try {
      let executeRes: any;
      try {
        executeRes = await warehouseApi.importStocktakeExecute({
          Mode: "EXECUTE",
          CacheId: previewResult.cacheId,
          StocktakeId: Number(stocktakeId),
          ...(patches.length > 0 ? { Rows: patches } : {}),
        });
      } catch (err: any) {
        if (err?.data && Array.isArray(err.data.Data) && err.data.Data.length > 0) {
          setPreviewResult(buildPreviewState(err.data, previewResult.cacheId));
          setEditedRows({});
          message.warning(
            err.data.Message ||
              (isEn
                ? "Import failed due to invalid rows. Please check and fix directly on the table."
                : "Import thất bại do có dòng dữ liệu lỗi. Vui lòng kiểm tra và sửa trực tiếp trên lưới.")
          );
          return;
        }
        throw err;
      }

      const isExplicitFailure =
        executeRes?.Success === false ||
        executeRes?.Success === "false" ||
        executeRes?.success === false;

      if (isExplicitFailure) {
        if (Array.isArray(executeRes?.Data) && executeRes.Data.length > 0) {
          setPreviewResult(buildPreviewState(executeRes, previewResult.cacheId));
        }
        setEditedRows({});
        message.warning(
          executeRes?.Message ||
            (isEn
              ? "Import failed due to invalid rows."
              : "Import thất bại do có dòng dữ liệu lỗi. Vui lòng kiểm tra lại.")
        );
        return;
      }

      setEditedRows({});
      message.success(
        executeRes?.Message ||
          (isEn
            ? "Imported stocktake counts successfully!"
            : "Import số liệu kiểm kê thành công!")
      );
      onClose();
      onImported?.();
    } catch (err: any) {
      console.warn("Execute Stocktake Import Error:", err?.message || err);
      message.error(
        err?.message ||
          (isEn ? "Failed to execute stocktake import." : "Thực thi Import kiểm kê thất bại.")
      );
    } finally {
      setImporting(false);
    }
  }, [stocktakeId, previewResult?.cacheId, editedRows, isEn, onClose, onImported, message]);

  const editedCount = Object.keys(editedRows).length;
  const previewRows = useMemo(() => previewResult?.data || [], [previewResult?.data]);

  const displayRows = useMemo(() => {
    return previewRows.map((row) => {
      const localId = Number(row.LocalId);
      const patch = editedRows[localId];
      if (!patch) return row;
      const nextQnty =
        "Qnty" in patch ? (patch.Qnty ?? null) : parseNullableNumber(row.Qnty);
      const sysQty = parseNullableNumber(row.SystemQty);
      const nextDiff =
        nextQnty !== null && sysQty !== null
          ? Number((nextQnty - sysQty).toFixed(4))
          : row.DiffQty;
      return {
        ...row,
        ItemCode: patch.ItemCode !== undefined ? patch.ItemCode : row.ItemCode,
        Qnty: nextQnty,
        DiffQty: nextDiff,
        Remarks: patch.Remarks !== undefined ? patch.Remarks : row.Remarks,
      };
    });
  }, [previewRows, editedRows]);

  const filteredDisplayRows = useMemo(() => {
    if (filterMode === "error") {
      return displayRows.filter((row) => {
        const ok = isRowValid(row);
        const isEdited = Boolean(editedRows[Number(row.LocalId)]);
        return !ok || isEdited;
      });
    }
    return displayRows;
  }, [displayRows, filterMode, editedRows]);

  const totalSystemQty = useMemo(
    () => filteredDisplayRows.reduce((sum, r) => sum + parseNumericValue(r.SystemQty), 0),
    [filteredDisplayRows]
  );

  const totalQnty = useMemo(
    () => filteredDisplayRows.reduce((sum, r) => sum + parseNumericValue(r.Qnty), 0),
    [filteredDisplayRows]
  );

  const totalDiffQty = useMemo(
    () =>
      filteredDisplayRows.reduce((sum, r) => {
        const diff = parseNullableNumber(r.DiffQty);
        return sum + (diff !== null ? diff : 0);
      }, 0),
    [filteredDisplayRows]
  );

  const isBusy = previewing || revalidating || importing;

  const initialColumns = useMemo(
    () => [
      {
        title: t.table.stt,
        dataIndex: "RowNum",
        key: "stt",
        width: 50,
        align: "center" as const,
        render: (_: any, __: any, index: number) => (
          <Text style={{ fontSize: 12.5, color: "#475569" }}>{index + 1}</Text>
        ),
      },
      {
        title: t.table.itemCode,
        dataIndex: "ItemCode",
        key: "ItemCode",
        width: 185,
        align: "left" as const,
        render: (val: any, record: StocktakeImportPreviewRow) => {
          const ok = isRowValid(record);
          const isDirty = Boolean(editedRows[Number(record.LocalId)]);
          return (
            <Input
              size="small"
              disabled={isBusy}
              value={String(val ?? "")}
              placeholder={isEn ? "Item code..." : "Nhập mã VT..."}
              status={!ok && !isDirty && !val ? "error" : undefined}
              onChange={(e) => handleCellChange(record, "ItemCode", e.target.value)}
              style={{
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                fontSize: 12.5,
                color: "#1e293b",
              }}
            />
          );
        },
      },
      {
        title: t.table.itemName,
        dataIndex: "ItemName",
        key: "ItemName",
        width: 235,
        align: "left" as const,
        render: (itemName: string) => (
          <div
            style={{
              fontWeight: 400,
              fontSize: 12.5,
              color: itemName ? "#123443" : "#94a3b8",
              lineHeight: 1.35,
            }}
            title={itemName || ""}
          >
            {itemName || "—"}
          </div>
        ),
      },
      {
        title: t.table.unit,
        dataIndex: "Unit",
        key: "Unit",
        width: 68,
        align: "center" as const,
        render: (val: string) => (
          <Text style={{ fontSize: 12.5, color: val ? "#123443" : "#94a3b8" }}>
            {val || "—"}
          </Text>
        ),
      },
      {
        title: isEn ? "Book Qty" : "SL Sổ sách",
        dataIndex: "SystemQty",
        key: "SystemQty",
        width: 100,
        align: "right" as const,
        render: (val: any) => {
          const parsed = parseNullableNumber(val);
          return (
            <Text style={{ fontSize: 12.5, color: parsed !== null ? "#123443" : "#94a3b8" }}>
              {parsed !== null
                ? parsed.toLocaleString(numLocale, { maximumFractionDigits: 2 })
                : "—"}
            </Text>
          );
        },
      },
      {
        title: isEn ? "Counted Qty" : "SL kiểm kê",
        dataIndex: "Qnty",
        key: "Qnty",
        width: 110,
        align: "right" as const,
        render: (val: any, record: StocktakeImportPreviewRow) => {
          const parsed = parseNullableNumber(val);
          const ok = isRowValid(record);
          const isDirty = Boolean(editedRows[Number(record.LocalId)]);
          return (
            <InputNumber
              size="small"
              min={0}
              disabled={isBusy}
              value={parsed}
              status={!ok && !isDirty && parsed === null ? "error" : undefined}
              controls={false}
              placeholder="—"
              formatter={(v) =>
                v !== undefined && v !== null && String(v) !== ""
                  ? String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                  : ""
              }
              parser={(v) => Number((v || "0").replace(/,/g, "")) as any}
              onChange={(nextVal) => handleCellChange(record, "Qnty", nextVal)}
              style={{ width: "100%", fontSize: 12.5 }}
              className="erp-import-num-right"
            />
          );
        },
      },
      {
        title: isEn ? "Variance" : "Chênh lệch",
        dataIndex: "DiffQty",
        key: "DiffQty",
        width: 92,
        align: "right" as const,
        render: (val: any) => {
          const parsed = parseNullableNumber(val);
          if (parsed === null) {
            return <Text style={{ fontSize: 12.5, color: "#94a3b8" }}>—</Text>;
          }
          return (
            <Text
              style={{
                fontSize: 12.5,
                color: parsed > 0 ? "#008f89" : parsed < 0 ? "#dc2626" : "#64748b",
                fontWeight: parsed !== 0 ? 500 : 400,
              }}
            >
              {parsed > 0
                ? `+${parsed.toLocaleString(numLocale, { maximumFractionDigits: 2 })}`
                : parsed.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
            </Text>
          );
        },
      },
      {
        title: t.table.remarks,
        dataIndex: "Remarks",
        key: "Remarks",
        width: 170,
        align: "left" as const,
        render: (val: any, record: StocktakeImportPreviewRow) => (
          <Input
            size="small"
            disabled={isBusy}
            value={String(val ?? "")}
            placeholder={isEn ? "Remarks..." : "Ghi chú..."}
            onChange={(e) => handleCellChange(record, "Remarks", e.target.value)}
            style={{ fontSize: 12.5, color: "#123443" }}
          />
        ),
      },
      {
        title: t.table.status,
        dataIndex: "IsValid",
        key: "IsValid",
        width: 105,
        align: "left" as const,
        render: (_: any, record: StocktakeImportPreviewRow) => {
          const isDirty = Boolean(editedRows[Number(record.LocalId)]);
          if (isDirty) {
            return (
              <ApprovalBadge
                val="In-Progress"
                customLabel={isEn ? "Edited" : "Đã sửa"}
              />
            );
          }
          if (isRowSkipped(record)) {
            return (
              <ApprovalBadge
                val="Draft"
                customLabel={isEn ? "Skipped" : "Bỏ qua"}
              />
            );
          }
          const ok = isRowValid(record);
          return (
            <ApprovalBadge
              val={ok ? "Approved" : "Rejected"}
              customLabel={ok ? (isEn ? "Valid" : "Hợp lệ") : isEn ? "Error" : "Lỗi"}
            />
          );
        },
      },
      {
        title: isEn ? "Message" : "Thông báo",
        dataIndex: "ErrorMessage",
        key: "ErrorMessage",
        width: 210,
        align: "left" as const,
        ellipsis: { showTitle: false },
        render: (errMsg: string, record: StocktakeImportPreviewRow) => {
          const ok = isRowValid(record);
          const isDirty = Boolean(editedRows[Number(record.LocalId)]);
          const rawMsg = errMsg || record.Messenger || "";
          const displayMsg = isDirty
            ? isEn
              ? "Modified — click Re-validate"
              : "Đã chỉnh sửa — bấm Kiểm tra lại"
            : rawMsg || "—";
          return (
            <Tooltip title={displayMsg}>
              <Text
                ellipsis
                style={{
                  fontSize: 12.5,
                  color: isDirty ? "#b45309" : ok ? "#718894" : "#dc2626",
                  fontWeight: !ok && !isDirty ? 500 : 400,
                }}
              >
                {displayMsg}
              </Text>
            </Tooltip>
          );
        },
      },
      {
        title: t.table.action,
        key: "action",
        width: 64,
        align: "center" as const,
        render: (_: any, record: StocktakeImportPreviewRow) => {
          const isDeletingThis = deletingLocalId === Number(record.LocalId);
          return (
            <Popconfirm
              title={isEn ? "Delete this row?" : "Bạn chắc chắn muốn xóa dòng này?"}
              onConfirm={() => handleDeleteRow(record)}
              okText={t.common.delete}
              cancelText={t.common.cancel}
              okButtonProps={{ danger: true }}
              disabled={isBusy}
            >
              <ActionIconButton
                action="delete"
                tooltip={isEn ? "Delete row" : "Xóa dòng"}
                size="small"
                loading={isDeletingThis}
                disabled={isBusy && !isDeletingThis}
              />
            </Popconfirm>
          );
        },
      },
    ],
    [
      t,
      isEn,
      numLocale,
      isBusy,
      editedRows,
      deletingLocalId,
      handleCellChange,
      handleDeleteRow,
    ]
  );

  const { columns, handleResizeColumn } = usePersistedColumnWidths(
    initialColumns,
    STORAGE_KEY_STOCKTAKE_IMPORT_EXCEL
  );

  const mergedColumns = useMemo(
    () =>
      columns.map((column, index) => ({
        ...column,
        onHeaderCell: (headerColumn: any) => ({
          width: headerColumn.width,
          onResize: handleResizeColumn(index),
        }),
      })),
    [columns, handleResizeColumn]
  );

  const scrollX = useMemo(() => {
    return mergedColumns.reduce(
      (sum, col) => sum + (Number(col.width) || 100),
      0
    );
  }, [mergedColumns]);

  const hasFile = importFileList.length > 0;
  const hasPreviewRows = Boolean(previewResult) && (previewResult?.total || 0) > 0;
  const hasPendingCheck = editedCount > 0;
  const showRevalidateBtn =
    hasFile &&
    hasPreviewRows &&
    !previewing &&
    (!previewResult?.canImport || hasPendingCheck);
  const showExecuteBtn =
    hasFile &&
    hasPreviewRows &&
    !previewing &&
    Boolean(previewResult?.canImport) &&
    !hasPendingCheck;
  const canExecute = showExecuteBtn && !revalidating;

  return (
    <Modal
      title={null}
      zIndex={1100}
      open={open}
      onCancel={onClose}
      centered
      width={1340}
      style={{ maxWidth: "calc(100vw - 48px)" }}
      footer={null}
      destroyOnHidden
    >
      <style>{`
        .erp-import-num-right .ant-input-number-input {
          text-align: right !important;
          padding-right: 6px !important;
        }
        .erp-import-row-error > td {
          background-color: #fef2f2 !important;
        }
        .erp-import-row-edited > td {
          background-color: #fffbeb !important;
        }
        .stocktake-import-table .ant-table-body {
          overflow-y: scroll !important;
        }
      `}</style>

      <div style={{ padding: "6px 0 2px 0" }}>
        {/* DÒNG HƯỚNG DẪN */}
        <Text style={{ fontSize: 13.5, color: "#475569" }}>
          {isEn
            ? "Select or drag & drop an Excel file matching the template to import into Stocktake "
            : "Chọn hoặc kéo thả file Excel chứa danh sách vật tư theo biểu mẫu để nạp vào Biên bản kiểm kê "}
          <strong style={{ color: "#008f89" }}>
            {docCode || (stocktakeId ? `#${stocktakeId}` : "")}
          </strong>
          .
        </Text>

        {/* TRẠNG THÁI 1: CHƯA CÓ FILE (HIỂN THỊ KHUNG KÉO THẢ XL) */}
        {!hasFile && !previewing && (
          <div style={{ marginTop: 14 }}>
            <Dragger
              beforeUpload={(file) => {
                handleSelectFile(file);
                return false;
              }}
              showUploadList={false}
              maxCount={1}
              accept=".xlsx, .xls"
              style={{
                background: "#f7fbfa",
                border: "2px dashed #79c7bf",
                borderRadius: 10,
                padding: "24px 16px",
                transition: "all 0.2s ease",
              }}
            >
              <p style={{ margin: 0, marginBottom: 8 }}>
                <CloudUploadOutlined style={{ fontSize: 42, color: "#008f89" }} />
              </p>
              <p
                style={{
                  fontSize: 15,
                  fontWeight: 600,
                  color: "#123443",
                  margin: 0,
                  marginBottom: 4,
                }}
              >
                {isEn ? "Drag & drop Excel file here, or " : "Kéo & thả file Excel vào đây, hoặc "}
                <span style={{ color: "#008f89", textDecoration: "underline" }}>
                  {isEn ? "Click to select file" : "Bấm để chọn file"}
                </span>
              </p>
              <p style={{ fontSize: 13, color: "#718894", margin: 0 }}>
                {isEn
                  ? "Supports Excel files (.xlsx, .xls) containing stocktake material counts"
                  : "Hỗ trợ định dạng file Excel (.xlsx, .xls) chứa dữ liệu vật tư kiểm kê"}
              </p>
            </Dragger>
          </div>
        )}

        {/* TRẠNG THÁI 2: ĐANG LOAD PREVIEW HOẶC ĐÃ CÓ KẾT QUẢ PREVIEW */}
        {(hasFile || previewing || previewResult) && (
          <div style={{ marginTop: 12 }}>
            {/* SPIN LOADING KHI ĐANG UPLOAD & CHECK FILE LẦN ĐẦU */}
            {previewing && (
              <div
                style={{
                  padding: "44px 0",
                  textAlign: "center",
                  background: "#f7fbfa",
                  borderRadius: 8,
                  border: "1px dashed #b2ded9",
                }}
              >
                <Spin
                  indicator={<LoadingOutlined style={{ fontSize: 32, color: "#008f89" }} spin />}
                />
                <div style={{ marginTop: 12, fontSize: 13.5, color: "#008f89", fontWeight: 500 }}>
                  {isEn ? "Validating Excel file data..." : "Đang kiểm tra dữ liệu file Excel..."}
                </div>
              </div>
            )}

            {/* BẢNG PREVIEW DỮ LIỆU (INLINE EDIT + XÓA DÒNG) */}
            {!previewing && previewResult && (
              <Table<StocktakeImportPreviewRow>
                className="stocktake-import-table erp-detail-table"
                bordered
                size="small"
                tableLayout="fixed"
                loading={revalidating && deletingLocalId === null}
                components={{
                  header: {
                    cell: ResizableTitle,
                  },
                }}
                dataSource={filteredDisplayRows}
                columns={mergedColumns as any}
                rowKey={(rec) =>
                  rec.LocalId !== undefined && rec.LocalId !== null
                    ? String(rec.LocalId)
                    : JSON.stringify(rec)
                }
                pagination={false}
                scroll={{ x: scrollX, y: 420 }}
                rowClassName={(record) => {
                  if (editedRows[Number(record.LocalId)]) return "erp-import-row-edited";
                  return isRowValid(record) ? "" : "erp-import-row-error";
                }}
                summary={() => (
                  <Table.Summary fixed>
                    <Table.Summary.Row style={{ background: "#f7fbfa", fontWeight: 700 }}>
                      <Table.Summary.Cell index={0} colSpan={4}>
                        <span style={{ color: "#123443" }}>
                          {isEn ? "Σ Total" : "Σ Tổng cộng"}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={4} align="right">
                        <span style={{ color: "#123443" }}>
                          {totalSystemQty.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={5} align="right">
                        <span style={{ color: "#008f89" }}>
                          {totalQnty.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={6} align="right">
                        <span
                          style={{
                            color:
                              totalDiffQty > 0
                                ? "#008f89"
                                : totalDiffQty < 0
                                ? "#dc2626"
                                : "#64748b",
                          }}
                        >
                          {totalDiffQty > 0
                            ? `+${totalDiffQty.toLocaleString(numLocale, {
                                maximumFractionDigits: 2,
                              })}`
                            : totalDiffQty.toLocaleString(numLocale, {
                                maximumFractionDigits: 2,
                              })}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={7} colSpan={4} />
                    </Table.Summary.Row>
                  </Table.Summary>
                )}
              />
            )}
          </div>
        )}

        {/* CHÂN CỬA SỔ DUY NHẤT: LỌC NHANH + THỐNG KÊ & NÚT THAO TÁC (CANH PHẢI) */}
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: 10,
            marginTop: 14,
            flexWrap: "wrap",
          }}
        >
          {previewResult &&
            !previewing &&
            ((previewResult.invalidCount || 0) > 0 || filterMode === "error") && (
              <Segmented
                size="middle"
                value={filterMode}
                onChange={(val) => setFilterMode(val as "all" | "error")}
                options={[
                  {
                    label: isEn
                      ? `All (${previewResult.total || 0})`
                      : `Tất cả (${previewResult.total || 0})`,
                    value: "all",
                  },
                  {
                    label: (
                      <span style={{ color: filterMode === "error" ? "#dc2626" : undefined }}>
                        {isEn
                          ? `Errors (${previewResult.invalidCount || 0})`
                          : `Chỉ dòng lỗi (${previewResult.invalidCount || 0})`}
                      </span>
                    ),
                    value: "error",
                  },
                ]}
                style={{
                  marginRight: "auto",
                  borderRadius: 6,
                }}
              />
            )}

          {previewResult && !previewing && (
            <div
              title={previewResult.message || undefined}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                height: 34,
                padding: "0 12px",
                borderRadius: 6,
                backgroundColor: previewResult.canImport ? "#eef8f6" : "#fef2f2",
                border: `1px solid ${previewResult.canImport ? "#b2ded9" : "#fca5a5"}`,
                fontSize: 13,
                whiteSpace: "nowrap",
              }}
            >
              <InfoCircleFilled
                style={{ color: previewResult.canImport ? "#008f89" : "#dc2626" }}
              />
              <span style={{ color: "#334155" }}>
                {isEn ? "Total:" : "Tổng:"} <strong>{previewResult.total || 0}</strong>
              </span>
              <span style={{ color: "#cbd5e1" }}>|</span>
              <span style={{ color: "#15803d" }}>
                {isEn ? "Valid:" : "Hợp lệ:"} <strong>{previewResult.validCount || 0}</strong>
              </span>
              {(previewResult.skippedCount || 0) > 0 && (
                <>
                  <span style={{ color: "#cbd5e1" }}>|</span>
                  <span style={{ color: "#64748b" }}>
                    {isEn ? "Skipped:" : "Bỏ qua:"} <strong>{previewResult.skippedCount}</strong>
                  </span>
                </>
              )}
              <span style={{ color: "#cbd5e1" }}>|</span>
              <span style={{ color: "#dc2626" }}>
                {isEn ? "Error:" : "Lỗi:"} <strong>{previewResult.invalidCount || 0}</strong>
              </span>
              {editedCount > 0 && (
                <>
                  <span style={{ color: "#cbd5e1" }}>|</span>
                  <span style={{ color: "#b45309", fontWeight: 500 }}>
                    {isEn ? `Edited: ${editedCount}` : `Đã sửa: ${editedCount}`}
                  </span>
                </>
              )}
            </div>
          )}

          <Space size={8}>
            <Button
              onClick={onClose}
              disabled={importing}
              style={{ borderRadius: 6, height: 34, padding: "0 18px", borderColor: "#dce5e6" }}
            >
              {t.common.cancel}
            </Button>

            {showRevalidateBtn && (
              <Button
                type={hasPendingCheck ? "primary" : "default"}
                icon={<ReloadOutlined />}
                onClick={handleClickRevalidate}
                loading={revalidating && deletingLocalId === null}
                disabled={importing}
                style={{
                  borderRadius: 6,
                  height: 34,
                  padding: "0 16px",
                  borderColor: hasPendingCheck ? "#008f89" : "#dce5e6",
                  color: hasPendingCheck ? "#ffffff" : "#334155",
                  background: hasPendingCheck ? "#008f89" : "#ffffff",
                  fontWeight: hasPendingCheck ? 600 : 500,
                }}
              >
                {isEn ? "Re-validate" : "Kiểm tra lại"}
                {editedCount > 0 ? ` (${editedCount})` : ""}
              </Button>
            )}

            {showExecuteBtn && (
              <Button
                type="primary"
                icon={<FileExcelOutlined />}
                onClick={handleClickExecute}
                loading={importing}
                disabled={!canExecute}
                style={{
                  borderRadius: 6,
                  height: 34,
                  padding: "0 20px",
                  backgroundColor: canExecute ? "#008f89" : undefined,
                  borderColor: canExecute ? "#008f89" : undefined,
                  fontWeight: 600,
                }}
              >
                {isEn ? "Confirm Import" : "Xác nhận Import"}
              </Button>
            )}
          </Space>
        </div>
      </div>
    </Modal>
  );
}
