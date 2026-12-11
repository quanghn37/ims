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
import { QuotationImportRowPatch } from "../api";

const STORAGE_KEY_IMPORT_EXCEL = "table_cols_quotation_import_excel_v2";

const { Text } = Typography;
const { Dragger } = Upload;

export interface ImportPreviewRow {
  LocalId: number;
  CacheID?: string;
  IsValid: boolean | number;
  Messenger?: string | null;
  ItemCode?: string | null;
  ItemName?: string | null;
  Unit?: string | null;
  Qnty?: number | string | null;
  UnitPrice?: number | string | null;
  Workcategory?: string | null;
  Remarks?: string | null;
  TaxRate?: number | string | null;
}

export interface PreviewResult {
  cacheId?: string;
  canImport?: boolean;
  total?: number;
  validCount?: number;
  invalidCount?: number;
  message?: string;
  data?: ImportPreviewRow[];
}

interface ImportExcelModalProps {
  open: boolean;
  onClose: () => void;
  selectedContractId?: any;
  importFileList: any[];
  setImportFileList: (list: any[]) => void;
  previewing: boolean;
  revalidating: boolean;
  importing: boolean;
  onPreview: (file?: any) => void;
  onRevalidate: (
    rows: QuotationImportRowPatch[],
    options?: { isDelete?: boolean }
  ) => Promise<boolean>;
  onExecuteImport: (rows: QuotationImportRowPatch[]) => Promise<boolean>;
  previewResult: PreviewResult | null;
  onResetPreview: () => void;
}

function parseNumericValue(val: unknown): number {
  if (val === undefined || val === null || val === "") return 0;
  const num = Number(String(val).replace(/,/g, "").trim());
  return Number.isFinite(num) ? num : 0;
}

function parseNullableTaxRate(val: unknown): number | null {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).replace(/,/g, "").trim();
  if (trimmed === "") return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

export default function ImportExcelModal({
  open,
  onClose,
  selectedContractId,
  importFileList,
  setImportFileList,
  previewing,
  revalidating,
  importing,
  onPreview,
  onRevalidate,
  onExecuteImport,
  previewResult,
  onResetPreview,
}: ImportExcelModalProps) {
  const { t, language } = useTranslation();
  const isEn = language === "en";

  const [editedRows, setEditedRows] = useState<Record<number, QuotationImportRowPatch>>({});
  const [deletingLocalId, setDeletingLocalId] = useState<number | null>(null);
  const [filterMode, setFilterMode] = useState<"all" | "error">("all");

  useEffect(() => {
    if (!open) {
      setImportFileList([]);
      setEditedRows({});
      setDeletingLocalId(null);
      setFilterMode("all");
      onResetPreview();
    }
  }, [open, onResetPreview, setImportFileList]);

  // Clear dirty map when CacheId changes (user uploaded a different file)
  useEffect(() => {
    setEditedRows({});
    setFilterMode("all");
  }, [previewResult?.cacheId]);

  useEffect(() => {
    if ((previewResult?.invalidCount || 0) === 0 && Object.keys(editedRows).length === 0) {
      setFilterMode("all");
    }
  }, [previewResult?.invalidCount, editedRows]);

  const handleSelectFile = (file: any) => {
    setEditedRows({});
    setImportFileList([file]);
    onPreview(file);
  };

  const handleCellChange = useCallback(
    (
      row: ImportPreviewRow,
      field: "ItemCode" | "Qnty" | "UnitPrice" | "TaxRate" | "Remarks" | "Workcategory",
      value: string | number | null
    ) => {
      const localId = Number(row.LocalId);
      setEditedRows((prev) => {
        const existing = prev[localId];
        const nextPatch: QuotationImportRowPatch = {
          LocalId: localId,
          ItemCode: existing?.ItemCode !== undefined ? existing.ItemCode : String(row.ItemCode ?? ""),
          Qnty: existing?.Qnty !== undefined ? existing.Qnty : parseNumericValue(row.Qnty),
          UnitPrice:
            existing?.UnitPrice !== undefined
              ? existing.UnitPrice
              : parseNumericValue(row.UnitPrice),
          TaxRate:
            existing && "TaxRate" in existing
              ? existing.TaxRate
              : parseNullableTaxRate(row.TaxRate),
          Remarks: existing?.Remarks !== undefined ? existing.Remarks : String(row.Remarks ?? ""),
          ...(existing && "Workcategory" in existing
            ? { Workcategory: existing.Workcategory }
            : row.Workcategory !== undefined && row.Workcategory !== null
            ? { Workcategory: String(row.Workcategory) }
            : {}),
        };

        if (field === "ItemCode") {
          nextPatch.ItemCode = String(value ?? "");
        } else if (field === "Qnty") {
          nextPatch.Qnty = value === null || value === "" ? 0 : Math.max(0, Number(value) || 0);
        } else if (field === "UnitPrice") {
          nextPatch.UnitPrice = value === null || value === "" ? 0 : Math.max(0, Number(value) || 0);
        } else if (field === "TaxRate") {
          if (value === null || value === undefined || value === "") {
            nextPatch.TaxRate = null;
          } else {
            const num = Number(value);
            nextPatch.TaxRate = Number.isFinite(num) ? Math.min(100, Math.max(0, num)) : null;
          }
        } else if (field === "Remarks") {
          nextPatch.Remarks = String(value ?? "");
        } else if (field === "Workcategory") {
          const strVal = String(value ?? "").trim();
          nextPatch.Workcategory = strVal === "" ? null : strVal;
        }

        return {
          ...prev,
          [localId]: nextPatch,
        };
      });
    },
    []
  );

  const handleDeleteRow = useCallback(
    async (row: ImportPreviewRow) => {
      const localId = Number(row.LocalId);
      if (!Number.isFinite(localId)) return;
      setDeletingLocalId(localId);
      try {
        const otherPatches = Object.values(editedRows).filter(
          (p) => Number(p.LocalId) !== localId
        );
        const payloadRows: QuotationImportRowPatch[] = [
          ...otherPatches,
          { LocalId: localId, IsDeleted: true },
        ];
        const ok = await onRevalidate(payloadRows, { isDelete: true });
        if (ok) {
          setEditedRows({});
        }
      } finally {
        setDeletingLocalId(null);
      }
    },
    [editedRows, onRevalidate]
  );

  const handleClickRevalidate = useCallback(async () => {
    const patches = Object.values(editedRows);
    const ok = await onRevalidate(patches);
    if (ok) {
      setEditedRows({});
    }
  }, [editedRows, onRevalidate]);

  const handleClickExecute = useCallback(async () => {
    const patches = Object.values(editedRows);
    await onExecuteImport(patches);
    // BE saves & revalidates submitted patches even if rollback returns updated Data
    setEditedRows({});
  }, [editedRows, onExecuteImport]);

  const editedCount = Object.keys(editedRows).length;
  const previewRows = useMemo(() => previewResult?.data || [], [previewResult?.data]);

  const hasWorkcategory = useMemo(
    () =>
      previewRows.some(
        (r) => r.Workcategory !== undefined && r.Workcategory !== null && String(r.Workcategory).trim() !== ""
      ),
    [previewRows]
  );

  const displayRows = useMemo(() => {
    return previewRows.map((row) => {
      const localId = Number(row.LocalId);
      const patch = editedRows[localId];
      if (!patch) return row;
      return {
        ...row,
        ItemCode: patch.ItemCode !== undefined ? patch.ItemCode : row.ItemCode,
        Qnty: patch.Qnty !== undefined ? patch.Qnty : row.Qnty,
        UnitPrice: patch.UnitPrice !== undefined ? patch.UnitPrice : row.UnitPrice,
        TaxRate: "TaxRate" in patch ? patch.TaxRate : row.TaxRate,
        Remarks: patch.Remarks !== undefined ? patch.Remarks : row.Remarks,
        Workcategory: "Workcategory" in patch ? patch.Workcategory : row.Workcategory,
      };
    });
  }, [previewRows, editedRows]);

  const filteredDisplayRows = useMemo(() => {
    if (filterMode === "error") {
      return displayRows.filter((row) => {
        const isOk = row.IsValid === true || row.IsValid === 1;
        const isEdited = Boolean(editedRows[Number(row.LocalId)]);
        return !isOk || isEdited;
      });
    }
    return displayRows;
  }, [displayRows, filterMode, editedRows]);

  const totalQnty = useMemo(
    () => filteredDisplayRows.reduce((sum, r) => sum + parseNumericValue(r.Qnty), 0),
    [filteredDisplayRows]
  );

  const isBusy = previewing || revalidating || importing;

  const initialColumns = useMemo(
    () => [
      {
        title: t.table.stt,
        dataIndex: "LocalId",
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
        width: 195,
        align: "left" as const,
        render: (val: any, record: ImportPreviewRow) => {
          const ok = record.IsValid === true || record.IsValid === 1;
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
        width: 230,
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
        width: 72,
        align: "center" as const,
        render: (val: string) => (
          <Text style={{ fontSize: 12.5, color: val ? "#123443" : "#94a3b8" }}>
            {val || "—"}
          </Text>
        ),
      },
      {
        title: t.table.qty,
        dataIndex: "Qnty",
        key: "Qnty",
        width: 105,
        align: "right" as const,
        render: (val: any, record: ImportPreviewRow) => {
          const numVal = parseNumericValue(val);
          return (
            <InputNumber
              size="small"
              min={0}
              disabled={isBusy}
              value={numVal}
              controls={false}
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
        title: t.table.unitPrice,
        dataIndex: "UnitPrice",
        key: "UnitPrice",
        width: 130,
        align: "right" as const,
        render: (val: any, record: ImportPreviewRow) => {
          const numVal = parseNumericValue(val);
          return (
            <InputNumber
              size="small"
              min={0}
              disabled={isBusy}
              value={numVal}
              status={numVal <= 0 ? "error" : undefined}
              controls={false}
              formatter={(v) =>
                v !== undefined && v !== null && String(v) !== ""
                  ? String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                  : ""
              }
              parser={(v) => Number((v || "0").replace(/,/g, "")) as any}
              onChange={(nextVal) => handleCellChange(record, "UnitPrice", nextVal)}
              style={{ width: "100%", fontSize: 12.5 }}
              className="erp-import-num-right"
            />
          );
        },
      },
      {
        title: "VAT (%)",
        dataIndex: "TaxRate",
        key: "TaxRate",
        width: 88,
        align: "right" as const,
        render: (val: any, record: ImportPreviewRow) => {
          const parsed = parseNullableTaxRate(val);
          return (
            <InputNumber
              size="small"
              min={0}
              max={100}
              disabled={isBusy}
              value={parsed}
              controls={false}
              placeholder="—"
              onChange={(nextVal) => handleCellChange(record, "TaxRate", nextVal)}
              style={{ width: "100%", fontSize: 12.5 }}
              className="erp-import-num-right"
            />
          );
        },
      },
      ...(hasWorkcategory
        ? [
            {
              title: isEn ? "Work Category" : "Hạng mục",
              dataIndex: "Workcategory",
              key: "Workcategory",
              width: 145,
              align: "left" as const,
              render: (val: any, record: ImportPreviewRow) => (
                <Input
                  size="small"
                  disabled={isBusy}
                  value={String(val ?? "")}
                  placeholder={isEn ? "Work category..." : "Hạng mục..."}
                  onChange={(e) => handleCellChange(record, "Workcategory", e.target.value)}
                  style={{ fontSize: 12.5, color: "#123443" }}
                />
              ),
            },
          ]
        : []),
      {
        title: t.table.remarks,
        dataIndex: "Remarks",
        key: "Remarks",
        width: 175,
        align: "left" as const,
        render: (val: any, record: ImportPreviewRow) => (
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
        render: (isValid: boolean | number, record: ImportPreviewRow) => {
          const isDirty = Boolean(editedRows[Number(record.LocalId)]);
          if (isDirty) {
            return (
              <ApprovalBadge
                val="In-Progress"
                customLabel={isEn ? "Edited" : "Đã sửa"}
              />
            );
          }
          const ok = isValid === true || isValid === 1;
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
        dataIndex: "Messenger",
        key: "Messenger",
        width: 215,
        align: "left" as const,
        ellipsis: { showTitle: false },
        render: (msg: string, record: ImportPreviewRow) => {
          const ok = record.IsValid === true || record.IsValid === 1;
          const isDirty = Boolean(editedRows[Number(record.LocalId)]);
          const displayMsg = isDirty
            ? isEn
              ? "Modified — click Re-validate"
              : "Đã chỉnh sửa — bấm Kiểm tra lại"
            : msg || "—";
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
        fixed: "right" as const,
        render: (_: any, record: ImportPreviewRow) => {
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
      isBusy,
      hasWorkcategory,
      editedRows,
      deletingLocalId,
      handleCellChange,
      handleDeleteRow,
    ]
  );

  const { columns, handleResizeColumn } = usePersistedColumnWidths(
    initialColumns,
    STORAGE_KEY_IMPORT_EXCEL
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
      destroyOnClose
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
      `}</style>

      <div style={{ padding: "6px 0 2px 0" }}>
        {/* DÒNG HƯỚNG DẪN */}
        <Text style={{ fontSize: 13.5, color: "#475569" }}>
          {isEn
            ? "Select or drag & drop an Excel file matching the template to import into Price List #"
            : "Chọn hoặc kéo thả file Excel chứa danh sách vật tư theo biểu mẫu để nạp vào Bảng giá #"}
          <strong style={{ color: "#008f89" }}>{selectedContractId}</strong>.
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
              <p style={{ fontSize: 15, fontWeight: 600, color: "#123443", margin: 0, marginBottom: 4 }}>
                {isEn ? "Drag & drop Excel file here, or " : "Kéo & thả file Excel vào đây, hoặc "}
                <span style={{ color: "#008f89", textDecoration: "underline" }}>
                  {isEn ? "Click to select file" : "Bấm để chọn file"}
                </span>
              </p>
              <p style={{ fontSize: 13, color: "#718894", margin: 0 }}>
                {isEn
                  ? "Supports Excel files (.xlsx, .xls) containing item data"
                  : "Hỗ trợ định dạng file Excel (.xlsx, .xls) chứa dữ liệu vật tư"}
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
                <Spin indicator={<LoadingOutlined style={{ fontSize: 32, color: "#008f89" }} spin />} />
                <div style={{ marginTop: 12, fontSize: 13.5, color: "#008f89", fontWeight: 500 }}>
                  {isEn ? "Validating Excel file data..." : "Đang kiểm tra dữ liệu file Excel..."}
                </div>
              </div>
            )}

            {/* BẢNG PREVIEW DỮ LIỆU (INLINE EDIT + XÓA DÒNG) */}
            {!previewing && previewResult && (
              <Table<ImportPreviewRow>
                className="erp-detail-table"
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
                  const ok = record.IsValid === true || record.IsValid === 1;
                  return ok ? "" : "erp-import-row-error";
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
                          {totalQnty.toLocaleString(isEn ? "en-US" : "vi-VN")}
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={5} colSpan={hasWorkcategory ? 7 : 6} />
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
