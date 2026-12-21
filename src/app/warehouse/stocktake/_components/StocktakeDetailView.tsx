"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Form,
  Input,
  InputNumber,
  DatePicker,
  Button,
  Dropdown,
  Modal,
  Radio,
  Space,
  Row,
  Col,
  Table,
  Tooltip,
  Popconfirm,
  Typography,
  Empty,
  App,
} from "antd";
import type { MenuProps } from "antd";
import type { ColumnType, ColumnsType } from "antd/es/table";
import {
  IconDeviceFloppy,
  IconPaperclip,
  IconX,
  IconSearch,
  IconCircleX,
  IconRefresh,
  IconPlus,
  IconAlertTriangle,
  IconFileSpreadsheet,
  IconFileUpload,
  IconChevronDown,
  IconSend,
  IconArrowBackUp,
  IconGitBranch,
  IconFilePlus,
  IconTrash,
} from "@tabler/icons-react";
import dayjs from "dayjs";
import { ErpDetailContainer } from "@/components/layout/ErpPageContainer";
import ErpDetailCard from "@/components/common/ErpDetailCard";
import ApprovalBadge from "@/components/common/ApprovalBadge";
import ActionIconButton from "@/components/common/ActionIconButton";
import ErpAttachmentsModal, {
  AttachmentFile,
  AttachmentFolderKey,
} from "@/components/common/ErpAttachmentsModal";
import WarehouseLovModal, { WarehouseItem } from "@/components/lov/WarehouseLovModal";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import { extractApiList, extractTotalRows } from "@/lib/api-client";
import { useTranslation } from "@/locales/LanguageContext";
import { warehouseApi } from "../../api";
import { WarehouseOption } from "../../period-control/_components/types";
import StocktakeAvailableItemsModal from "./StocktakeAvailableItemsModal";
import StocktakeImportExcelModal from "./StocktakeImportExcelModal";
import StocktakeWorkflowDrawer, { StocktakeApprovalStep } from "./StocktakeWorkflowDrawer";
import {
  StocktakeItem,
  StocktakeDetailLine,
  getStocktakeStatusLabel,
} from "./types";

const { Text } = Typography;

interface StocktakeDetailViewProps {
  record: StocktakeItem | null; // null = Tạo mới biên bản kiểm kê
  warehouses: WarehouseOption[];
  loadingWarehouses: boolean;
  onClose: () => void;
  onSaved: (updated: StocktakeItem) => void;
}

interface StocktakeAdjustmentVoucher {
  key: string;
  TransactionId?: number;
  Type?: string;
  VoucherType: string;
  DocCode: string;
  VoucherDate?: string;
  Description?: string;
  ItemCount?: number;
  Status?: number | string;
  StatusName?: string;
  Amount?: number;
  CreatedDate?: string;
}

export default function StocktakeDetailView({
  record,
  warehouses,
  loadingWarehouses,
  onClose,
  onSaved,
}: StocktakeDetailViewProps) {
  const { language } = useTranslation();
  const { message, modal } = App.useApp();
  const isEn = language === "en";
  const numLocale = isEn ? "en-US" : "vi-VN";

  const [form] = Form.useForm();
  const [currentRecord, setCurrentRecord] = useState<StocktakeItem | null>(record);
  const [submitting, setSubmitting] = useState(false);

  // LOV chọn 1 kho khi tạo mới
  const [isWarehouseLovOpen, setIsWarehouseLovOpen] = useState(false);
  const [warehouseSearchInput, setWarehouseSearchInput] = useState("");
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<number | string | null>(
    record?.WarehouseId ?? null
  );
  const [selectedWarehouseDisplay, setSelectedWarehouseDisplay] = useState<string>("");

  // Tệp đính kèm dùng chung
  const [isAttachmentOpen, setIsAttachmentOpen] = useState(false);
  const [attachments, setAttachments] = useState<AttachmentFile[]>([]);

  // Modal chọn vật tư tồn kho (DisplayMode: available_items + UpdateMode: ADD_ITEM)
  const [isAvailableItemsOpen, setIsAvailableItemsOpen] = useState(false);
  // Modal Import Excel số liệu kiểm kê
  const [isImportExcelOpen, setIsImportExcelOpen] = useState(false);

  // Dữ liệu chi tiết vật tư kiểm kê (DisplayMode: stocktake_detail)
  const [detailLines, setDetailLines] = useState<StocktakeDetailLine[]>([]);
  const [hasLoadedDetails, setHasLoadedDetails] = useState(false);
  const [totalItemsUnfiltered, setTotalItemsUnfiltered] = useState<number>(0);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailKeyword, setDetailKeyword] = useState("");
  const prevStocktakeIdRef = useRef<number | null>(record?.StocktakeId ?? null);
  const [detailPagination, setDetailPagination] = useState({
    current: 1,
    pageSize: 50,
    total: 0,
  });
  const detailCurrentPage = detailPagination.current;
  const detailPageSize = detailPagination.pageSize;

  // Bản nháp nhập số liệu kiểm đếm inline theo SubmissionId (UpdateMode: SAVE_COUNTS)
  const [editedCounts, setEditedCounts] = useState<
    Record<number, { Qnty: number | null; Remarks: string }>
  >({});
  const [savingCounts, setSavingCounts] = useState(false);
  const [deletingSubmissionId, setDeletingSubmissionId] = useState<number | null>(null);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [refreshingSnapshot, setRefreshingSnapshot] = useState(false);
  const [isRefreshSnapshotModalOpen, setIsRefreshSnapshotModalOpen] = useState(false);
  const [snapshotIncludeNewItems, setSnapshotIncludeNewItems] = useState<0 | 1>(0);
  const [submittingApproval, setSubmittingApproval] = useState(false);
  const [cancellingApproval, setCancellingApproval] = useState(false);
  const [processingAdjustment, setProcessingAdjustment] = useState(false);
  const [activeStocktakeTab, setActiveStocktakeTab] = useState<"details" | "adjustments">("details");
  const [adjustmentVouchers, setAdjustmentVouchers] = useState<StocktakeAdjustmentVoucher[]>([]);
  const [loadingAdjustments, setLoadingAdjustments] = useState(false);

  // Drawer xem chu trình duyệt (DisplayMode: approval_status)
  const [isWorkflowDrawerOpen, setIsWorkflowDrawerOpen] = useState(false);
  const [workflowData, setWorkflowData] = useState<StocktakeApprovalStep[]>([]);
  const [loadingWorkflow, setLoadingWorkflow] = useState(false);

  const stocktakeId = currentRecord?.StocktakeId ?? null;

  const fetchDetailLines = useCallback(
    async (
      targetId: number | string | null,
      options?: {
        keyword?: string;
        pageNum?: number;
        pageSize?: number;
        skipCache?: boolean;
      }
    ) => {
      if (!targetId) {
        setDetailLines([]);
        setDetailPagination((p) => ({ ...p, current: 1, total: 0 }));
        return;
      }
      const kw = options?.keyword !== undefined ? options.keyword : detailKeyword;
      const pageNum = options?.pageNum ?? detailCurrentPage;
      const pageSize = options?.pageSize ?? detailPageSize;

      setLoadingDetails(true);
      try {
        const res: any = await warehouseApi.getStocktakeDetail(
          {
            StocktakeId: targetId,
            FilterDiff: "ALL",
            Keyword: kw.trim(),
            PageNum: pageNum,
            PageSize: pageSize,
          },
          options?.skipCache ? { skipCache: true } : undefined
        );
        const list = extractApiList<any>(res);
        const mapped: StocktakeDetailLine[] = list.map((it: any, idx: number) => ({
          key: String(it.SubmissionId ?? `${it.MaterialId || "mat"}_${idx}`),
          SubmissionId: Number(it.SubmissionId ?? 0),
          StocktakeId: Number(it.StocktakeId ?? targetId),
          MaterialId: Number(it.MaterialId ?? 0),
          SubmissionName: it.SubmissionName ?? null,
          SubmissionTypeId: it.SubmissionTypeId ?? null,
          ItemCode: String(it.ItemCode || "---").trim(),
          ItemName: String(it.ItemName || it.SubmissionName || "---").trim(),
          Unit: String(it.Unit || it.UomCode || "---").trim(),
          SystemQty: Number(it.SystemQty ?? 0),
          HasDrift: Boolean(it.HasDrift),
          Qnty: it.Qnty !== undefined && it.Qnty !== null && it.Qnty !== "" ? Number(it.Qnty) : null,
          DiffQty:
            it.DiffQty !== undefined && it.DiffQty !== null && it.DiffQty !== ""
              ? Number(it.DiffQty)
              : null,
          UnitPrice: Number(it.UnitPrice ?? 0),
          Amount:
            it.Amount !== undefined && it.Amount !== null && it.Amount !== ""
              ? Number(it.Amount)
              : null,
          DiffValue:
            it.DiffValue !== undefined && it.DiffValue !== null && it.DiffValue !== ""
              ? Number(it.DiffValue)
              : null,
          PostingStatus: Number(it.PostingStatus ?? 0),
          Remarks: it.Remarks ?? null,
          ModifiedDate: it.ModifiedDate ?? null,
        }));
        const totalCount = extractTotalRows(res, mapped.length);
        setDetailLines(mapped);
        setHasLoadedDetails(true);
        if (!kw.trim()) {
          setTotalItemsUnfiltered(totalCount);
        }
        setEditedCounts({});
        setDetailPagination({
          current: pageNum,
          pageSize,
          total: totalCount,
        });
      } catch (err: any) {
        console.warn("Lỗi tải chi tiết biên bản kiểm kê:", err?.message || err);
        message.error(
          err?.message ||
            (isEn
              ? "Failed to load stocktake item details."
              : "Không thể tải chi tiết vật tư kiểm kê.")
        );
      } finally {
        setLoadingDetails(false);
      }
    },
    [detailKeyword, detailCurrentPage, detailPageSize, isEn, message]
  );

  const fetchAdjustmentDocs = useCallback(
    async (targetId: number | string | null, options?: { skipCache?: boolean }) => {
      if (!targetId) {
        setAdjustmentVouchers([]);
        return;
      }
      setLoadingAdjustments(true);
      try {
        const res: any = await warehouseApi.getStocktakeAdjustmentDocs(
          { StocktakeId: targetId },
          { skipCache: options?.skipCache ?? true }
        );
        const list = extractApiList<any>(res);
        const mapped: StocktakeAdjustmentVoucher[] = list.map((it: any, idx: number) => ({
          key: String(it.TransactionId ?? it.DocCode ?? idx),
          TransactionId: it.TransactionId !== undefined ? Number(it.TransactionId) : undefined,
          Type: it.Type ?? "",
          VoucherType: it.TypeName || it.Type || "---",
          DocCode: it.DocCode || "---",
          VoucherDate: it.DocDate || "",
          Description: it.Description || "",
          ItemCount: Number(it.ItemCount ?? 0),
          Status: it.Status,
          StatusName: it.StatusName,
          Amount: Number(it.TotalAmount ?? 0),
          CreatedDate: it.CreatedDate || "",
        }));
        setAdjustmentVouchers(mapped);
      } catch (err: any) {
        console.warn("Lỗi tải danh sách phiếu điều chỉnh kiểm kê:", err?.message || err);
        message.error(
          err?.message ||
            (isEn
              ? "Failed to load adjustment vouchers."
              : "Không thể tải danh sách phiếu điều chỉnh.")
        );
      } finally {
        setLoadingAdjustments(false);
      }
    },
    [isEn, message]
  );

  useEffect(() => {
    if (activeStocktakeTab === "adjustments" && stocktakeId) {
      fetchAdjustmentDocs(stocktakeId, { skipCache: true });
    }
  }, [activeStocktakeTab, stocktakeId, fetchAdjustmentDocs]);

  useEffect(() => {
    const nextId = record?.StocktakeId ?? null;
    const isDifferentDoc = prevStocktakeIdRef.current !== nextId;
    prevStocktakeIdRef.current = nextId;

    setCurrentRecord(record);
    if (isDifferentDoc) {
      setDetailKeyword("");
      setHasLoadedDetails(false);
      setTotalItemsUnfiltered(0);
      setAdjustmentVouchers([]);
    }

    if (record) {
      setSelectedWarehouseId(record.WarehouseId);
      const code = record.WarehouseCode ? `${record.WarehouseCode} - ` : "";
      setSelectedWarehouseDisplay(`${code}${record.WarehouseName || ""}`.trim());
      form.setFieldsValue({
        WarehouseId: record.WarehouseId,
        StocktakeDate: record.StocktakeDate ? dayjs(record.StocktakeDate) : dayjs(),
        Description: record.Description || "",
      });
    } else {
      setSelectedWarehouseId(null);
      setSelectedWarehouseDisplay("");
      setDetailLines([]);
      setHasLoadedDetails(false);
      setTotalItemsUnfiltered(0);
      setDetailPagination({ current: 1, pageSize: 50, total: 0 });
      form.resetFields();
      form.setFieldsValue({
        StocktakeDate: dayjs(),
        Description: "",
      });
    }
  }, [record, form]);

  useEffect(() => {
    if (stocktakeId) {
      fetchDetailLines(stocktakeId, { keyword: "", pageNum: 1, pageSize: 50, skipCache: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stocktakeId]);

  const isEditing = Boolean(currentRecord?.StocktakeId);
  const isDraft = !isEditing || Number(currentRecord?.Status ?? 0) === 0;
  const isPendingApproval = isEditing && Number(currentRecord?.Status) === 2;
  const isApproved =
    isEditing && (Number(currentRecord?.Status) === 1 || Number(currentRecord?.Status) === 3);
  const isPosted = Number(currentRecord?.PostingStatus ?? 0) === 1;
  const isHeaderLocked = isEditing && !isDraft;

  // Theo dõi thay đổi thông tin chung Mục I để bật/tắt nút Lưu
  const watchedStocktakeDate = Form.useWatch("StocktakeDate", form);
  const watchedDescription = Form.useWatch("Description", form);

  const isHeaderDirty = useMemo(() => {
    if (!isEditing || !currentRecord) return true;
    const origDate = currentRecord.StocktakeDate
      ? dayjs(currentRecord.StocktakeDate).format("YYYY-MM-DD")
      : "";
    const curDate = watchedStocktakeDate
      ? dayjs(watchedStocktakeDate).format("YYYY-MM-DD")
      : origDate;
    const origDesc = String(currentRecord.Description ?? "").trim();
    const curDesc =
      watchedDescription !== undefined ? String(watchedDescription ?? "").trim() : origDesc;
    return curDate !== origDate || curDesc !== origDesc;
  }, [isEditing, currentRecord, watchedStocktakeDate, watchedDescription]);

  // Gộp dữ liệu server với bản nháp người dùng đang nhập inline để tính chênh lệch live
  const mergedDetailLines: (StocktakeDetailLine & { _isDirty?: boolean })[] = useMemo(() => {
    return detailLines.map((line) => {
      const draft = editedCounts[line.SubmissionId];
      if (!draft) return line;
      const qnty = draft.Qnty;
      const diffQty =
        qnty !== null && qnty !== undefined
          ? Number((qnty - Number(line.SystemQty || 0)).toFixed(4))
          : null;
      const unitPrice = Number(line.UnitPrice || 0);
      const amount =
        qnty !== null && qnty !== undefined ? Math.round(qnty * unitPrice) : null;
      const diffValue =
        diffQty !== null ? Math.round(diffQty * unitPrice) : null;
      return {
        ...line,
        Qnty: qnty,
        Remarks: draft.Remarks,
        DiffQty: diffQty,
        Amount: amount,
        DiffValue: diffValue,
        _isDirty: true,
      };
    });
  }, [detailLines, editedCounts]);

  const handleEditCountField = useCallback(
    (line: StocktakeDetailLine, patch: { Qnty?: number | null; Remarks?: string }) => {
      setEditedCounts((prev) => {
        const current = prev[line.SubmissionId] ?? {
          Qnty: line.Qnty,
          Remarks: line.Remarks ?? "",
        };
        const next = {
          Qnty: patch.Qnty !== undefined ? patch.Qnty : current.Qnty,
          Remarks: patch.Remarks !== undefined ? patch.Remarks : current.Remarks,
        };
        // Nếu quay về đúng giá trị gốc từ server thì xóa khỏi danh sách thay đổi
        const origQnty = line.Qnty;
        const origRemarks = line.Remarks ?? "";
        if (next.Qnty === origQnty && next.Remarks === origRemarks) {
          const copy = { ...prev };
          delete copy[line.SubmissionId];
          return copy;
        }
        return { ...prev, [line.SubmissionId]: next };
      });
    },
    []
  );

  const dirtyCountEntries = useMemo(() => {
    return Object.entries(editedCounts).map(([subId, val]) => ({
      SubmissionId: Number(subId),
      Qnty: val.Qnty,
      Remarks: val.Remarks,
    }));
  }, [editedCounts]);

  // Lưu hàng loạt các dòng đã nhập số liệu kiểm đếm (UpdateMode: SAVE_COUNTS)
  const handleSaveCounts = async () => {
    if (!stocktakeId || dirtyCountEntries.length === 0) return;

    const missingQty = dirtyCountEntries.find(
      (it) => it.Qnty === null || it.Qnty === undefined || isNaN(Number(it.Qnty))
    );
    if (missingQty) {
      message.warning(
        isEn
          ? "Please enter a valid Counted Qty for all modified rows before saving."
          : "Vui lòng nhập SL kiểm kê hợp lệ cho tất cả các dòng đang chỉnh sửa trước khi lưu."
      );
      return;
    }

    setSavingCounts(true);
    try {
      const res: any = await warehouseApi.saveStocktakeCounts({
        StocktakeId: stocktakeId,
        Items: dirtyCountEntries.map((it) => ({
          SubmissionId: it.SubmissionId,
          Qnty: Number(it.Qnty),
          Remarks: it.Remarks ?? "",
        })),
      });
      message.success(
        res?.Message ||
          (isEn
            ? `Saved count data for ${dirtyCountEntries.length} item(s).`
            : `Đã lưu số liệu kiểm đếm cho ${dirtyCountEntries.length} vật tư.`)
      );
      setEditedCounts({});
      await fetchDetailLines(stocktakeId, {
        keyword: detailKeyword,
        pageNum: detailCurrentPage,
        skipCache: true,
      });
      if (currentRecord) {
        onSaved(currentRecord);
      }
    } catch (err: any) {
      console.warn("Lỗi lưu số liệu kiểm đếm:", err?.message || err);
      message.error(
        err?.message ||
          (isEn ? "Failed to save stocktake counts." : "Lưu số liệu kiểm đếm thất bại.")
      );
    } finally {
      setSavingCounts(false);
    }
  };

  // Tải lịch sử / chu trình duyệt kiểm kê (GET api/get-inventory-stocktake, DisplayMode: approval_status)
  const fetchWorkflowStatus = useCallback(async () => {
    if (!stocktakeId) return;
    setLoadingWorkflow(true);
    try {
      const res: any = await warehouseApi.getStocktakeApprovalStatus(
        {
          StocktakeId: stocktakeId,
          PageNum: 1,
          PageSize: 50,
        },
        { skipCache: true }
      );
      const list = extractApiList<any>(res);
      const normalized: StocktakeApprovalStep[] = list.map((row: any, idx: number) => ({
        ...row,
        RowNum: row.RowNum ?? row.RoleLevel ?? idx + 1,
        ApprovalDecision:
          row.ApprovalStatusName || row.ApprovalDecision || row.ApprovalStatus || "",
      }));
      setWorkflowData(normalized);
    } catch (err: any) {
      console.warn("Lỗi tải chu trình duyệt kiểm kê:", err?.message || err);
      message.error(
        err?.message ||
          (isEn
            ? "Failed to load stocktake approval workflow."
            : "Không thể tải chu trình duyệt kiểm kê.")
      );
      setWorkflowData([]);
    } finally {
      setLoadingWorkflow(false);
    }
  }, [stocktakeId, isEn, message]);

  const handleOpenWorkflow = () => {
    setIsWorkflowDrawerOpen(true);
    fetchWorkflowStatus();
  };

  const hasDetailItems = totalItemsUnfiltered > 0 || detailLines.length > 0;

  // Trình duyệt biên bản kiểm kê (POST api/submit-stocktake-approval, UpdateMode: submit)
  const handleSubmitApproval = async () => {
    if (!stocktakeId || !currentRecord) return;
    if (!hasDetailItems) {
      message.warning(
        isEn
          ? "Stocktake has no material lines to submit for approval."
          : "Biên bản kiểm kê chưa có chi tiết vật tư để trình duyệt."
      );
      return;
    }
    if (dirtyCountEntries.length > 0) {
      message.warning(
        isEn
          ? "You have unsaved count edits. Please click Save before submitting for approval."
          : "Bạn đang có số liệu kiểm đếm chưa lưu. Vui lòng nhấn Lưu trước khi trình duyệt."
      );
      return;
    }

    setSubmittingApproval(true);
    try {
      const res: any = await warehouseApi.submitStocktakeApproval(
        { StocktakeId: stocktakeId },
        "submit"
      );
      message.success(
        res?.Message ||
          (isEn
            ? "Submitted stocktake for approval successfully!"
            : "Trình duyệt biên bản kiểm kê thành công!")
      );
      const nextStatus = Number(res?.Data?.Status ?? 2);
      const nextStatusName =
        res?.Data?.StatusName || (isEn ? "Pending Approval" : "Chờ duyệt");
      const updatedRecord: StocktakeItem = {
        ...currentRecord,
        Status: nextStatus,
        StatusName: nextStatusName,
      };
      setCurrentRecord(updatedRecord);
      onSaved(updatedRecord);
      await fetchDetailLines(stocktakeId, {
        keyword: detailKeyword,
        pageNum: detailCurrentPage,
        skipCache: true,
      });
    } catch (err: any) {
      console.warn("Lỗi trình duyệt biên bản kiểm kê:", err?.message || err);
      modal.error({
        title: isEn ? "Unable to submit for approval" : "Không thể trình duyệt",
        content: (
          <div
            style={{
              maxHeight: "45vh",
              overflowY: "auto",
              overflowWrap: "anywhere",
              whiteSpace: "pre-wrap",
            }}
          >
            {err?.message ||
              (isEn
                ? "Failed to submit stocktake for approval."
                : "Trình duyệt biên bản kiểm kê thất bại.")}
          </div>
        ),
        centered: true,
        width: 520,
        okText: isEn ? "Close" : "Đóng",
      });
    } finally {
      setSubmittingApproval(false);
    }
  };

  // Gỡ trình duyệt biên bản kiểm kê (POST api/submit-stocktake-approval, UpdateMode: cancel_approval)
  const handleCancelApproval = async () => {
    if (!stocktakeId || !currentRecord) return;
    setCancellingApproval(true);
    try {
      const res: any = await warehouseApi.submitStocktakeApproval(
        { StocktakeId: stocktakeId },
        "cancel_approval"
      );
      message.success(
        res?.Message ||
          (isEn
            ? "Cancelled stocktake approval submission successfully!"
            : "Đã gỡ trình duyệt biên bản kiểm kê thành công!")
      );
      const nextStatus = Number(res?.Data?.Status ?? 0);
      const nextStatusName = res?.Data?.StatusName || (isEn ? "Draft" : "Đang lập");
      const updatedRecord: StocktakeItem = {
        ...currentRecord,
        Status: nextStatus,
        StatusName: nextStatusName,
      };
      setCurrentRecord(updatedRecord);
      onSaved(updatedRecord);
      await fetchDetailLines(stocktakeId, {
        keyword: detailKeyword,
        pageNum: detailCurrentPage,
        skipCache: true,
      });
    } catch (err: any) {
      console.warn("Lỗi gỡ trình duyệt biên bản kiểm kê:", err?.message || err);
      message.error(
        err?.message ||
          (isEn
            ? "Failed to cancel stocktake approval submission."
            : "Gỡ trình duyệt biên bản kiểm kê thất bại.")
      );
    } finally {
      setCancellingApproval(false);
    }
  };

  // Tạo PN/PX điều chỉnh & ghi sổ kho (POST api/process-stocktake-adjustment, UpdateMode: create)
  const handleCreateAdjustment = () => {
    if (!stocktakeId || !currentRecord) return;
    modal.confirm({
      title: isEn
        ? "Create Stock Adjustment Receipt / Issue"
        : "Xác nhận tạo PN/PX điều chỉnh kiểm kê",
      content: isEn
        ? `Generate adjustment receipt/issue vouchers and post to inventory ledger for stocktake ${currentRecord.DocCode}?`
        : `Hệ thống sẽ tự động sinh Phiếu nhập / Phiếu xuất điều chỉnh chênh lệch và ghi sổ kho cho biên bản ${currentRecord.DocCode}. Bạn có muốn tiếp tục?`,
      okText: isEn ? "Create & Post" : "Tạo & Ghi sổ",
      cancelText: isEn ? "Cancel" : "Hủy",
      centered: true,
      okButtonProps: {
        style: { background: "#008f89", borderColor: "#008f89" },
      },
      onOk: async () => {
        setProcessingAdjustment(true);
        try {
          const res: any = await warehouseApi.processStocktakeAdjustment(
            { StocktakeId: stocktakeId },
            "create"
          );
          const data = res?.Data ?? res?.data ?? {};
          message.success(
            res?.Message ||
              (isEn
                ? "Created stock adjustment vouchers and posted successfully."
                : "Đã sinh phiếu điều chỉnh và ghi sổ kho thành công.")
          );
          const updatedRecord: StocktakeItem = {
            ...currentRecord,
            Status: Number(data.Status ?? currentRecord.Status),
            PostingStatus: Number(data.PostingStatus ?? 1),
          };
          setCurrentRecord(updatedRecord);
          onSaved(updatedRecord);
          await fetchDetailLines(stocktakeId, {
            keyword: detailKeyword,
            pageNum: detailCurrentPage,
            skipCache: true,
          });
          await fetchAdjustmentDocs(stocktakeId, { skipCache: true });
        } catch (err: any) {
          console.warn("Lỗi tạo PN/PX điều chỉnh kiểm kê:", err?.message || err);
          message.error(
            err?.message ||
              (isEn
                ? "Failed to create adjustment vouchers."
                : "Tạo PN/PX điều chỉnh thất bại.")
          );
        } finally {
          setProcessingAdjustment(false);
        }
      },
    });
  };

  // Gỡ PN/PX điều chỉnh & đảo ngược sổ kho (POST api/process-stocktake-adjustment, UpdateMode: reverse)
  const handleReverseAdjustment = () => {
    if (!stocktakeId || !currentRecord) return;
    modal.confirm({
      title: isEn
        ? "Reverse Stock Adjustment Receipt / Issue"
        : "Xác nhận gỡ PN/PX điều chỉnh kiểm kê",
      content: isEn
        ? `Reverse inventory ledger entries and delete adjustment receipt/issue vouchers for stocktake ${currentRecord.DocCode}?`
        : `Hệ thống sẽ đảo ngược sổ kho và xóa các Phiếu nhập / Phiếu xuất điều chỉnh của biên bản ${currentRecord.DocCode}, đưa trạng thái ghi sổ về Chưa ghi sổ. Bạn có chắc chắn muốn tiếp tục?`,
      okText: isEn ? "Reverse" : "Gỡ điều chỉnh",
      cancelText: isEn ? "Cancel" : "Hủy",
      centered: true,
      okButtonProps: { danger: true },
      onOk: async () => {
        setProcessingAdjustment(true);
        try {
          const res: any = await warehouseApi.processStocktakeAdjustment(
            { StocktakeId: stocktakeId },
            "reverse"
          );
          const data = res?.Data ?? res?.data ?? {};
          message.success(
            res?.Message ||
              (isEn
                ? "Reversed inventory ledger and deleted adjustment vouchers successfully."
                : "Đã đảo ngược sổ kho và xóa phiếu điều chỉnh thành công.")
          );
          const updatedRecord: StocktakeItem = {
            ...currentRecord,
            Status: Number(data.Status ?? currentRecord.Status),
            PostingStatus: Number(data.PostingStatus ?? 0),
          };
          setCurrentRecord(updatedRecord);
          onSaved(updatedRecord);
          await fetchDetailLines(stocktakeId, {
            keyword: detailKeyword,
            pageNum: detailPagination.current,
            skipCache: true,
          });
          await fetchAdjustmentDocs(stocktakeId, { skipCache: true });
        } catch (err: any) {
          console.warn("Lỗi gỡ PN/PX điều chỉnh kiểm kê:", err?.message || err);
          message.error(
            err?.message ||
              (isEn
                ? "Failed to reverse adjustment vouchers."
                : "Gỡ PN/PX điều chỉnh thất bại.")
          );
        } finally {
          setProcessingAdjustment(false);
        }
      },
    });
  };

  // Mở popup chọn phạm vi cập nhật SL tồn sổ sách (IncludeNewItems: 0 hoặc 1)
  const handleRefreshSnapshot = () => {
    if (!stocktakeId) return;
    setSnapshotIncludeNewItems(0);
    setIsRefreshSnapshotModalOpen(true);
  };

  // Thực thi API REFRESH_SNAPSHOT theo lựa chọn của người dùng
  const handleConfirmRefreshSnapshot = async () => {
    if (!stocktakeId) return;
    setRefreshingSnapshot(true);
    try {
      const res: any = await warehouseApi.refreshStocktakeSnapshot({
        StocktakeId: stocktakeId,
        IncludeNewItems: snapshotIncludeNewItems,
      });

      // Tự động điền mặc định SL kiểm kê = SL sổ sách cho các dòng đang trống (Qnty = null)
      let autoFilledCount = 0;
      try {
        const detailRes: any = await warehouseApi.getStocktakeDetail(
          {
            StocktakeId: stocktakeId,
            FilterDiff: "ALL",
            Keyword: "",
            PageNum: 1,
            PageSize: 1000,
          },
          { skipCache: true }
        );
        const allLatestLines = extractApiList<any>(detailRes);
        const emptyQtyItems = allLatestLines
          .filter(
            (it: any) =>
              it.SubmissionId &&
              (it.Qnty === null || it.Qnty === undefined || it.Qnty === "")
          )
          .map((it: any) => ({
            SubmissionId: Number(it.SubmissionId),
            Qnty: Number(it.SystemQty ?? 0),
            Remarks: it.Remarks ?? "",
          }));

        if (emptyQtyItems.length > 0) {
          await warehouseApi.saveStocktakeCounts({
            StocktakeId: stocktakeId,
            Items: emptyQtyItems,
          });
          autoFilledCount = emptyQtyItems.length;
        }
      } catch (fillErr) {
        console.warn("Lỗi tự động gán mặc định SL kiểm kê = SL sổ sách:", fillErr instanceof Error ? fillErr.message : fillErr);
      }

      const baseMsg =
        res?.Message ||
        (isEn
          ? "Refreshed book stock quantities successfully."
          : "Đã cập nhật lại tồn sổ sách thành công.");
      message.success(
        autoFilledCount > 0
          ? isEn
            ? `${baseMsg} Auto-filled Counted Qty = Book Qty for ${autoFilledCount} empty line(s).`
            : `${baseMsg} Đã tự động gán SL kiểm kê = SL sổ sách cho ${autoFilledCount} dòng trống.`
          : baseMsg
      );
      setIsRefreshSnapshotModalOpen(false);
      setEditedCounts({});
      await fetchDetailLines(stocktakeId, {
        keyword: detailKeyword,
        pageNum: 1,
        skipCache: true,
      });
      if (currentRecord) {
        onSaved(currentRecord);
      }
    } catch (err: any) {
      console.warn("Lỗi cập nhật lại SL tồn sổ sách:", err?.message || err);
      message.error(
        err?.message ||
          (isEn ? "Failed to refresh book stock." : "Cập nhật lại SL tồn sổ sách thất bại.")
      );
    } finally {
      setRefreshingSnapshot(false);
    }
  };

  // Xuất Excel danh sách chi tiết vật tư kiểm kê (6 cột chuẩn: Mã vật tư, Tên vật tư, ĐVT, SL Sổ sách, SL kiểm kê, Ghi chú)
  const handleExportExcel = async () => {
    if (!stocktakeId) return;
    setExportingExcel(true);
    try {
      let rowsToExport = mergedDetailLines;

      // Nếu danh sách có nhiều trang hơn số dòng đang hiển thị, tải toàn bộ dữ liệu để xuất đủ
      if (detailPagination.total > mergedDetailLines.length) {
        const res: any = await warehouseApi.getStocktakeDetail(
          {
            StocktakeId: stocktakeId,
            FilterDiff: "ALL",
            Keyword: detailKeyword.trim(),
            PageNum: 1,
            PageSize: Math.max(1000, detailPagination.total),
          },
          { skipCache: true }
        );
        const list = extractApiList<any>(res);
        rowsToExport = list.map((it: any, idx: number) => {
          const subId = Number(it.SubmissionId ?? 0);
          const draft = editedCounts[subId];
          const qnty =
            draft !== undefined
              ? draft.Qnty
              : it.Qnty !== undefined && it.Qnty !== null && it.Qnty !== ""
              ? Number(it.Qnty)
              : null;
          const remarks = draft !== undefined ? draft.Remarks : it.Remarks ?? "";
          return {
            key: String(subId || idx),
            SubmissionId: subId,
            StocktakeId: Number(it.StocktakeId ?? stocktakeId),
            MaterialId: Number(it.MaterialId ?? 0),
            ItemCode: String(it.ItemCode || "").trim(),
            ItemName: String(it.ItemName || it.SubmissionName || "").trim(),
            Unit: String(it.Unit || it.UomCode || "").trim(),
            SystemQty: Number(it.SystemQty ?? 0),
            HasDrift: Boolean(it.HasDrift),
            Qnty: qnty,
            DiffQty: null,
            UnitPrice: Number(it.UnitPrice ?? 0),
            Amount: null,
            DiffValue: null,
            PostingStatus: Number(it.PostingStatus ?? 0),
            Remarks: remarks,
          };
        });
      }

      if (!rowsToExport || rowsToExport.length === 0) {
        message.warning(
          isEn ? "No item lines to export!" : "Không có dữ liệu vật tư kiểm kê để xuất Excel!"
        );
        return;
      }

      const exportData = rowsToExport.map((row) => ({
        ItemCode: row.ItemCode === "---" ? "" : row.ItemCode,
        ItemName: row.ItemName === "---" ? "" : row.ItemName,
        Unit: row.Unit === "---" ? "" : row.Unit,
        SystemQty: Number(row.SystemQty ?? 0),
        Qnty: row.Qnty !== null && row.Qnty !== undefined ? Number(row.Qnty) : "",
        Remarks: row.Remarks ?? "",
      }));

      const { exportToExcel } = await import("@/lib/excel-export");
      const safeDocCode = String(currentRecord?.DocCode || `KK-${stocktakeId}`).replace(
        /[\\/:*?"<>|]/g,
        "-"
      );
      await exportToExcel({
        fileName: safeDocCode,
        sheetName: "Data",
        headerStartRow: 7,
        title: isEn ? "STOCKTAKE MATERIAL DETAILS" : "CHI TIẾT VẬT TƯ KIỂM KÊ",
        metadata: [
          {
            label: isEn ? "Stocktake No." : "Số biên bản",
            value: currentRecord?.DocCode || `#${stocktakeId}`,
          },
          {
            label: isEn ? "Warehouse" : "Kho kiểm kê",
            value: selectedWarehouseDisplay || currentRecord?.WarehouseName || "---",
          },
          {
            label: isEn ? "Stocktake Date" : "Ngày kiểm kê",
            value: currentRecord?.StocktakeDate
              ? dayjs(currentRecord.StocktakeDate).format("DD/MM/YYYY")
              : dayjs().format("DD/MM/YYYY"),
          },
        ],
        columns: [
          {
            key: "ItemCode",
            title: isEn ? "Item Code" : "Mã vật tư",
            width: 170,
            align: "left",
          },
          {
            key: "ItemName",
            title: isEn ? "Item Name" : "Tên vật tư",
            width: 280,
            align: "left",
          },
          {
            key: "Unit",
            title: isEn ? "Unit" : "ĐVT",
            width: 80,
            align: "center",
          },
          {
            key: "SystemQty",
            title: isEn ? "Book Qty" : "SL Sổ sách",
            width: 120,
            align: "right",
            dataType: "number",
            numFmt: "#,##0.##",
          },
          {
            key: "Qnty",
            title: isEn ? "Counted Qty" : "SL kiểm kê",
            width: 120,
            align: "right",
            dataType: "number",
            numFmt: "#,##0.##",
          },
          {
            key: "Remarks",
            title: isEn ? "Remarks" : "Ghi chú",
            width: 240,
            align: "left",
          },
        ],
        data: exportData,
      });

      message.success(
        isEn ? "Exported stocktake Excel file successfully!" : "Xuất file Excel kiểm kê thành công!"
      );
    } catch (err: any) {
      console.warn("Lỗi xuất Excel kiểm kê:", err?.message || err);
      message.error(
        err?.message || (isEn ? "Failed to export Excel." : "Xuất Excel thất bại!")
      );
    } finally {
      setExportingExcel(false);
    }
  };

  // Xóa 1 dòng vật tư khỏi biên bản kiểm kê (UpdateMode: DELETE_ITEM)
  const handleDeleteDetailItem = useCallback(
    async (line: StocktakeDetailLine) => {
      if (!stocktakeId || !line.SubmissionId) return;
      setDeletingSubmissionId(line.SubmissionId);
      try {
        const res: any = await warehouseApi.deleteStocktakeItem({
          StocktakeId: stocktakeId,
          SubmissionId: line.SubmissionId,
        });
        message.success(
          res?.Message ||
            (isEn
              ? "Deleted material line from stocktake."
              : "Đã xóa dòng vật tư khỏi biên bản kiểm kê.")
        );
        setEditedCounts((prev) => {
          if (!(line.SubmissionId in prev)) return prev;
          const copy = { ...prev };
          delete copy[line.SubmissionId];
          return copy;
        });
        await fetchDetailLines(stocktakeId, {
          keyword: detailKeyword,
          pageNum: detailCurrentPage,
          skipCache: true,
        });
        if (currentRecord) {
          onSaved(currentRecord);
        }
      } catch (err: any) {
        console.warn("Lỗi xóa dòng vật tư kiểm kê:", err?.message || err);
        message.error(
          err?.message ||
            (isEn ? "Failed to delete material line." : "Xóa dòng vật tư thất bại.")
        );
      } finally {
        setDeletingSubmissionId(null);
      }
    },
    [stocktakeId, detailKeyword, detailCurrentPage, currentRecord, fetchDetailLines, onSaved, isEn, message]
  );

  // Chuẩn hóa danh sách kho cho WarehouseLovModal
  const lovWarehouseList: WarehouseItem[] = useMemo(() => {
    const kw = warehouseSearchInput.trim().toLowerCase();
    const mapped = warehouses.map((w) => ({
      id: w.WarehouseId,
      Id: w.WarehouseId,
      WarehouseCode: w.WarehouseCode,
      WarehouseName: w.WarehouseName,
      Address: w.CostingMethod ? `${isEn ? "Costing" : "PP tính giá"}: ${w.CostingMethod}` : "---",
    }));
    if (!kw) return mapped;
    return mapped.filter(
      (w) =>
        String(w.WarehouseCode || "").toLowerCase().includes(kw) ||
        String(w.WarehouseName || "").toLowerCase().includes(kw)
    );
  }, [warehouses, warehouseSearchInput, isEn]);

  const handleSaveHeader = async () => {
    try {
      const values = await form.validateFields();
      const dateStr = values.StocktakeDate
        ? dayjs(values.StocktakeDate).format("YYYY-MM-DD")
        : dayjs().format("YYYY-MM-DD");
      const desc = String(values.Description || "").trim();

      if (!isEditing) {
        const whId = selectedWarehouseId ?? values.WarehouseId;
        if (!whId) {
          message.warning(
            isEn ? "Please select a warehouse." : "Vui lòng chọn kho kiểm kê."
          );
          return;
        }
        setSubmitting(true);
        const res: any = await warehouseApi.createInventoryStocktake({
          WarehouseId: Number(whId),
          StocktakeDate: dateStr,
          Description: desc,
        });
        const data = res?.Data ?? res?.data ?? {};
        const matchedWh = warehouses.find((w) => String(w.WarehouseId) === String(whId));
        const createdItem: StocktakeItem = {
          key: String(data.StocktakeId ?? Date.now()),
          StocktakeId: Number(data.StocktakeId ?? 0),
          DocCode: data.DocCode || "---",
          WarehouseId: Number(data.WarehouseId ?? whId),
          WarehouseCode: matchedWh?.WarehouseCode || "",
          WarehouseName: matchedWh?.WarehouseName || selectedWarehouseDisplay || "",
          CostingMethod: matchedWh?.CostingMethod || null,
          StocktakeDate: data.StocktakeDate || dateStr,
          Description: desc,
          Status: Number(data.Status ?? 0),
          StatusName: isEn ? "Draft" : "Đang lập",
          PostingStatus: Number(data.PostingStatus ?? 0),
          CreatedByName: null,
          CreatedDate: dayjs().format("YYYY-MM-DDTHH:mm:ss"),
          TotalCountedValue: 0,
          TotalSurplusValue: 0,
          TotalShortageValue: 0,
        };
        setCurrentRecord(createdItem);
        message.success(
          res?.Message ||
            (isEn
              ? `Created stocktake ${createdItem.DocCode} successfully.`
              : `Tạo biên bản kiểm kê ${createdItem.DocCode} thành công.`)
        );
        onSaved(createdItem);
      } else if (currentRecord) {
        setSubmitting(true);
        const res: any = await warehouseApi.updateInventoryStocktakeHeader({
          StocktakeId: currentRecord.StocktakeId,
          StocktakeDate: dateStr,
          Description: desc,
        });
        const data = res?.Data ?? res?.data ?? {};
        const updatedItem: StocktakeItem = {
          ...currentRecord,
          DocCode: data.DocCode || currentRecord.DocCode,
          StocktakeDate: dateStr,
          Description: desc,
          ModifiedDate: dayjs().format("YYYY-MM-DDTHH:mm:ss"),
        };
        setCurrentRecord(updatedItem);
        message.success(
          res?.Message ||
            (isEn
              ? "Updated stocktake header successfully."
              : "Cập nhật thông tin biên bản kiểm kê thành công.")
        );
        onSaved(updatedItem);
      }
    } catch (err: any) {
      if (err?.errorFields) {
        const firstErr = err.errorFields[0]?.errors?.[0];
        if (firstErr) message.warning(firstErr);
        return;
      }
      console.warn("Lỗi lưu thông tin biên bản kiểm kê:", err?.message || err);
      message.error(
        err?.message ||
          (isEn ? "Failed to save stocktake header." : "Lưu thông tin biên bản kiểm kê thất bại.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Cấu hình cột Mục II khớp API DisplayMode = stocktake_detail
  const rawDetailColumns: ColumnsType<StocktakeDetailLine> = useMemo(
    () => [
      {
        title: "STT",
        key: "stt",
        width: 48,
        align: "center",
        render: (_v, _r, idx) => (
          <span style={{ color: "#718894", fontSize: 12.5 }}>
            {(detailCurrentPage - 1) * detailPageSize + idx + 1}
          </span>
        ),
      },
      {
        title: isEn ? "Item Code" : "Mã VT",
        dataIndex: "ItemCode",
        key: "ItemCode",
        width: 155,
        align: "left",
        render: (v) => (
          <span
            style={{
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
              color: "#1e293b",
              fontSize: 12.5,
            }}
          >
            {v || "---"}
          </span>
        ),
      },
      {
        title: isEn ? "Item Name" : "Tên vật tư",
        dataIndex: "ItemName",
        key: "ItemName",
        width: 245,
        align: "left",
        render: (v) => (
          <span style={{ color: "#123443", fontSize: 12.5, wordBreak: "break-word" }}>
            {v || "---"}
          </span>
        ),
      },
      {
        title: isEn ? "Unit" : "ĐVT",
        dataIndex: "Unit",
        key: "Unit",
        width: 68,
        align: "center",
        render: (v) => <span style={{ color: "#123443", fontSize: 12.5 }}>{v || "---"}</span>,
      },
      {
        title: isEn ? "System Qty" : "SL sổ sách",
        dataIndex: "SystemQty",
        key: "SystemQty",
        width: 110,
        align: "right",
        render: (v, r) => (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "flex-end",
              gap: 4,
              color: "#123443",
              fontSize: 12.5,
            }}
          >
            {r.HasDrift && (
              <Tooltip
                title={
                  isEn
                    ? "Inventory balance has changed compared to the snapshot book quantity."
                    : "Tồn kho đã thay đổi so với SL sổ sách tại thời điểm chốt kiểm kê."
                }
              >
                <IconAlertTriangle size={14} style={{ color: "#d97706", flexShrink: 0 }} />
              </Tooltip>
            )}
            {Number(v || 0).toLocaleString(numLocale, { maximumFractionDigits: 2 })}
          </span>
        ),
      },
      {
        title: isEn ? "Counted Qty" : "SL kiểm kê",
        dataIndex: "Qnty",
        key: "Qnty",
        width: 120,
        align: "right",
        render: (v, record: StocktakeDetailLine & { _isDirty?: boolean }) => {
          if (isDraft) {
            return (
              <InputNumber
                size="small"
                min={0}
                value={v}
                placeholder={isEn ? "Enter qty" : "Nhập SL"}
                onChange={(val) =>
                  handleEditCountField(record, {
                    Qnty: val !== null && val !== undefined ? Number(val) : null,
                  })
                }
                formatter={(val) =>
                  val !== undefined && val !== null && String(val) !== ""
                    ? String(val).replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                    : ""
                }
                parser={(val) => Number(String(val || "").replace(/,/g, "")) as any}
                style={{
                  width: "100%",
                  borderRadius: 4,
                  borderColor: record._isDirty ? "#008f89" : undefined,
                  background: record._isDirty ? "#f0fdfa" : "#ffffff",
                }}
              />
            );
          }
          return v === null || v === undefined ? (
            <span style={{ color: "#94A3B8", fontSize: 12.5 }}>---</span>
          ) : (
            <span style={{ color: "#008f89", fontWeight: 500, fontSize: 12.5 }}>
              {Number(v).toLocaleString(numLocale, { maximumFractionDigits: 2 })}
            </span>
          );
        },
      },
      {
        title: isEn ? "Variance Qty" : "Chênh lệch",
        dataIndex: "DiffQty",
        key: "DiffQty",
        width: 95,
        align: "right",
        render: (v) => {
          if (v === null || v === undefined) {
            return <span style={{ color: "#94A3B8", fontSize: 12.5 }}>---</span>;
          }
          const n = Number(v);
          return (
            <span
              style={{
                color: n > 0 ? "#008f89" : n < 0 ? "#dc2626" : "#64748b",
                fontWeight: n !== 0 ? 500 : 400,
                fontSize: 12.5,
              }}
            >
              {n > 0 ? `+${n.toLocaleString(numLocale, { maximumFractionDigits: 2 })}` : n.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
            </span>
          );
        },
      },
      {
        title: isEn ? "Unit Price" : "Đơn giá",
        dataIndex: "UnitPrice",
        key: "UnitPrice",
        width: 115,
        align: "right",
        render: (v) => (
          <span style={{ color: "#123443", fontSize: 12.5 }}>
            {Number(v || 0).toLocaleString(numLocale)}
          </span>
        ),
      },
      {
        title: isEn ? "Counted Value" : "Giá trị kiểm kê",
        dataIndex: "Amount",
        key: "Amount",
        width: 125,
        align: "right",
        render: (v) =>
          v === null || v === undefined ? (
            <span style={{ color: "#94A3B8", fontSize: 12.5 }}>---</span>
          ) : (
            <span style={{ color: "#123443", fontSize: 12.5 }}>
              {Number(v).toLocaleString(numLocale)}
            </span>
          ),
      },
      {
        title: isEn ? "Variance Value" : "Giá trị chênh lệch",
        dataIndex: "DiffValue",
        key: "DiffValue",
        width: 130,
        align: "right",
        render: (v) => {
          if (v === null || v === undefined) {
            return <span style={{ color: "#94A3B8", fontSize: 12.5 }}>---</span>;
          }
          const n = Number(v);
          return (
            <span
              style={{
                color: n > 0 ? "#008f89" : n < 0 ? "#dc2626" : "#64748b",
                fontWeight: n !== 0 ? 500 : 400,
                fontSize: 12.5,
              }}
            >
              {n > 0 ? `+${n.toLocaleString(numLocale)}` : n.toLocaleString(numLocale)}
            </span>
          );
        },
      },
      {
        title: isEn ? "Remarks" : "Ghi chú",
        dataIndex: "Remarks",
        key: "Remarks",
        width: 190,
        align: "left",
        render: (v, record: StocktakeDetailLine & { _isDirty?: boolean }) => {
          if (isDraft) {
            return (
              <Input
                size="small"
                value={v ?? ""}
                placeholder={isEn ? "Enter remarks..." : "Nhập ghi chú..."}
                onChange={(e) => handleEditCountField(record, { Remarks: e.target.value })}
                style={{
                  borderRadius: 4,
                  fontSize: 12.5,
                  borderColor: record._isDirty ? "#008f89" : undefined,
                  background: record._isDirty ? "#f0fdfa" : "#ffffff",
                }}
              />
            );
          }
          return (
            <span style={{ color: v ? "#123443" : "#94A3B8", fontSize: 12.5 }}>{v || "---"}</span>
          );
        },
      },
      ...(isDraft
        ? [
            {
              title: "",
              key: "action",
              width: 52,
              align: "center" as const,
              cannotHide: true,
              render: (_v: any, record: StocktakeDetailLine) => (
                <Popconfirm
                  title={
                    isEn
                      ? "Delete this material from the stocktake?"
                      : "Xác nhận xóa dòng vật tư này khỏi biên bản kiểm kê?"
                  }
                  onConfirm={() => handleDeleteDetailItem(record)}
                  okText={isEn ? "Delete" : "Xóa"}
                  cancelText={isEn ? "Cancel" : "Hủy"}
                  okButtonProps={{
                    danger: true,
                    loading: deletingSubmissionId === record.SubmissionId,
                  }}
                >
                  <span>
                    <ActionIconButton
                      action="delete"
                      size="small"
                      loading={deletingSubmissionId === record.SubmissionId}
                    />
                  </span>
                </Popconfirm>
              ),
            },
          ]
        : []),
    ],
    [
      isEn,
      isDraft,
      numLocale,
      detailCurrentPage,
      detailPageSize,
      handleEditCountField,
      handleDeleteDetailItem,
      deletingSubmissionId,
    ]
  );

  const { tableColumns: detailColumns, scrollX: detailScrollX } =
    usePersistedTableColumns<StocktakeDetailLine>({
      tableKey: isDraft ? "WAREHOUSE_STOCKTAKE_DETAIL_v5" : "WAREHOUSE_STOCKTAKE_DETAIL_RO_v5",
      columns: rawDetailColumns,
      actionColumnKey: isDraft ? "action" : undefined,
      defaultScrollX: isDraft ? 1420 : 1360,
    });

  const rawAdjustmentColumns = useMemo<ColumnType<StocktakeAdjustmentVoucher>[]>(
    () => [
      {
        title: isEn ? "Voucher Type" : "Loại phiếu",
        dataIndex: "VoucherType",
        key: "VoucherType",
        width: 180,
        align: "left",
      },
      {
        title: isEn ? "Voucher No." : "Số phiếu",
        dataIndex: "DocCode",
        key: "DocCode",
        width: 200,
        align: "left",
        render: (value: string) => (
          <span style={{ fontFamily: "monospace", color: "#1e293b" }}>{value || "---"}</span>
        ),
      },
      {
        title: isEn ? "Date" : "Ngày phiếu",
        dataIndex: "VoucherDate",
        key: "VoucherDate",
        width: 120,
        align: "center",
        render: (value: string) => (value ? dayjs(value).format("DD/MM/YYYY") : "---"),
      },
      {
        title: isEn ? "Description" : "Diễn giải",
        dataIndex: "Description",
        key: "Description",
        width: 300,
        align: "left",
        ellipsis: true,
        render: (value: string) => value || "---",
      },
      {
        title: isEn ? "Items" : "SL mặt hàng",
        dataIndex: "ItemCount",
        key: "ItemCount",
        width: 110,
        align: "right",
        render: (value: number) =>
          Number(value || 0).toLocaleString(numLocale, { maximumFractionDigits: 2 }),
      },
      {
        title: isEn ? "Status" : "Trạng thái",
        dataIndex: "Status",
        key: "Status",
        width: 140,
        align: "left",
        render: (value: number | string, row: StocktakeAdjustmentVoucher) => (
          <ApprovalBadge val={value} record={row} customLabel={row.StatusName} />
        ),
      },
      {
        title: isEn ? "Amount" : "Giá trị",
        dataIndex: "Amount",
        key: "Amount",
        width: 150,
        align: "right",
        render: (value: number) =>
          Number(value || 0).toLocaleString(numLocale, { maximumFractionDigits: 2 }),
      },
    ],
    [isEn, numLocale]
  );
  const { tableColumns: adjustmentColumns, scrollX: adjustmentScrollX } =
    usePersistedTableColumns<StocktakeAdjustmentVoucher>({
      tableKey: "WAREHOUSE_STOCKTAKE_ADJUSTMENT_V2",
      columns: rawAdjustmentColumns,
      defaultScrollX: 1100,
    });

  const detailSummaryTotals = useMemo(() => {
    return mergedDetailLines.reduce(
      (acc, r) => {
        const diffVal = r.DiffValue !== null ? Number(r.DiffValue) : 0;
        return {
          systemQty: acc.systemQty + Number(r.SystemQty || 0),
          countedQty: acc.countedQty + (r.Qnty !== null ? Number(r.Qnty) : 0),
          hasCounted: acc.hasCounted || r.Qnty !== null,
          diffQty: acc.diffQty + (r.DiffQty !== null ? Number(r.DiffQty) : 0),
          hasDiffQty: acc.hasDiffQty || r.DiffQty !== null,
          amount: acc.amount + (r.Amount !== null ? Number(r.Amount) : 0),
          hasAmount: acc.hasAmount || r.Amount !== null,
          diffValue: acc.diffValue + diffVal,
          hasDiffValue: acc.hasDiffValue || r.DiffValue !== null,
          surplusValue: acc.surplusValue + (diffVal > 0 ? diffVal : 0),
          shortageValue: acc.shortageValue + (diffVal < 0 ? Math.abs(diffVal) : 0),
        };
      },
      {
        systemQty: 0,
        countedQty: 0,
        hasCounted: false,
        diffQty: 0,
        hasDiffQty: false,
        amount: 0,
        hasAmount: false,
        diffValue: 0,
        hasDiffValue: false,
        surplusValue: 0,
        shortageValue: 0,
      }
    );
  }, [mergedDetailLines]);

  const handleUploadAttachment = (options: any, folder: AttachmentFolderKey = "project_docs") => {
    const file = options?.file;
    if (!file) return;
    const newDoc: AttachmentFile = {
      id: `att_${Date.now()}_${Math.random()}`,
      fileName: file.name,
      fileUrl: "",
      uploadedBy: "User",
      uploadingDate: dayjs().format("DD/MM/YYYY HH:mm"),
      folder,
      hasSign: false,
    };
    setAttachments((prev) => [newDoc, ...prev]);
    options.onSuccess?.("ok");
  };

  const statusLabel = getStocktakeStatusLabel(
    currentRecord?.Status ?? 0,
    currentRecord?.StatusName,
    isEn
  );

  return (
    <ErpDetailContainer padding="16px 24px">
      {/* HEADER SECTION I */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 10,
          paddingBottom: 8,
          borderBottom: "1px solid #dce5e6",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Text
            strong
            style={{
              fontSize: 13,
              color: "#008f89",
              fontWeight: 700,
              textTransform: "uppercase",
            }}
          >
            {isEn ? "I. GENERAL INFORMATION" : "I. THÔNG TIN CHUNG"}
          </Text>
        </div>

        <Space size={8}>
          {/* Nút Quy trình duyệt: hiển thị khi biên bản đã trình duyệt / đang duyệt / đã duyệt (Status !== 0) */}
          {isEditing && stocktakeId && !isDraft && (
            <Button
              icon={<IconGitBranch size={15} strokeWidth={1.8} style={{ color: "#008f89" }} />}
              onClick={handleOpenWorkflow}
              style={{
                display: "inline-flex",
                alignItems: "center",
                fontSize: 13,
                fontWeight: 500,
                height: 32,
                borderRadius: 6,
                borderColor: "#dce5e6",
                background: "#FFFFFF",
                color: "#334155",
              }}
            >
              {isEn ? "Approval Workflow" : "Quy trình duyệt"}
            </Button>
          )}

          {/* Nút Trình duyệt: chỉ hiển thị khi đã tạo phiếu, có chi tiết vật tư và Status = 0 (Đang lập) */}
          {isEditing && stocktakeId && hasDetailItems && isDraft && (
            <Popconfirm
              title={
                isEn
                  ? "Submit this stocktake for approval?"
                  : "Xác nhận trình duyệt biên bản kiểm kê này?"
              }
              description={
                isEn
                  ? "After submission, the stocktake will move to Pending Approval."
                  : "Sau khi trình duyệt, biên bản kiểm kê sẽ chuyển sang trạng thái Chờ duyệt."
              }
              onConfirm={handleSubmitApproval}
              okText={isEn ? "Submit" : "Trình duyệt"}
              cancelText={isEn ? "Cancel" : "Hủy"}
              okButtonProps={{ loading: submittingApproval }}
            >
              <Button
                type="primary"
                icon={<IconSend size={15} strokeWidth={1.8} />}
                loading={submittingApproval}
                style={{
                  background: "#008f89",
                  borderColor: "#008f89",
                  height: 32,
                  fontSize: 13,
                  fontWeight: 500,
                  borderRadius: 6,
                  color: "#FFFFFF",
                  boxShadow: "0 2px 4px rgba(0, 143, 137, 0.2)",
                  display: "inline-flex",
                  alignItems: "center",
                }}
              >
                {isEn ? "Submit for Approval" : "Trình duyệt"}
              </Button>
            </Popconfirm>
          )}

          {/* Nút Gỡ Trình duyệt: chỉ hiển thị khi Status = 2 (Chờ duyệt) */}
          {isEditing && stocktakeId && isPendingApproval && (
            <Popconfirm
              title={
                isEn
                  ? "Cancel approval submission for this stocktake?"
                  : "Xác nhận gỡ trình duyệt biên bản kiểm kê này?"
              }
              description={
                isEn
                  ? "After cancellation, the stocktake will return to Draft."
                  : "Sau khi gỡ trình duyệt, biên bản kiểm kê sẽ quay về trạng thái Đang lập."
              }
              onConfirm={handleCancelApproval}
              okText={isEn ? "Confirm" : "Xác nhận"}
              cancelText={isEn ? "Cancel" : "Hủy"}
              okButtonProps={{ loading: cancellingApproval }}
            >
              <Button
                icon={<IconArrowBackUp size={15} strokeWidth={1.8} style={{ color: "#d97706" }} />}
                loading={cancellingApproval}
                style={{
                  height: 32,
                  fontSize: 13,
                  fontWeight: 500,
                  borderRadius: 6,
                  borderColor: "#dce5e6",
                  background: "#FFFFFF",
                  color: "#334155",
                  display: "inline-flex",
                  alignItems: "center",
                }}
              >
                {isEn ? "Cancel Approval" : "Gỡ Trình duyệt"}
              </Button>
            </Popconfirm>
          )}

          {isEditing && (
            <Button
              icon={<IconPaperclip size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />}
              onClick={() => setIsAttachmentOpen(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                fontSize: 13,
                fontWeight: 500,
                height: 32,
                borderRadius: 6,
                borderColor: "#dce5e6",
                background: "#FFFFFF",
                color: "#334155",
              }}
            >
              {isEn ? "Attachments" : "Tệp đính kèm"}
              {attachments.length > 0 ? (
                <span
                  style={{
                    background: "#dce5e6",
                    color: "#008f89",
                    borderRadius: 10,
                    padding: "1px 7px",
                    fontSize: 11,
                    fontWeight: 600,
                    marginLeft: 5,
                  }}
                >
                  {attachments.length}
                </span>
              ) : null}
            </Button>
          )}

          {!isHeaderLocked && (() => {
            const hasSubmitCta = Boolean(
              isEditing && stocktakeId && hasDetailItems && isDraft
            );
            const isDisabled = isEditing && !isHeaderDirty;
            return (
              <Button
                type={hasSubmitCta || isDisabled ? "default" : "primary"}
                icon={<IconDeviceFloppy size={16} strokeWidth={2} />}
                loading={submitting}
                disabled={isDisabled}
                onClick={handleSaveHeader}
                style={
                  isDisabled
                    ? {
                        height: 32,
                        fontSize: 13,
                        fontWeight: 500,
                        borderRadius: 6,
                        display: "inline-flex",
                        alignItems: "center",
                      }
                    : hasSubmitCta
                    ? {
                        background: "#FFFFFF",
                        borderColor: "#008f89",
                        color: "#008f89",
                        height: 32,
                        fontSize: 13,
                        fontWeight: 500,
                        borderRadius: 6,
                        display: "inline-flex",
                        alignItems: "center",
                      }
                    : {
                        background: "#008f89",
                        borderColor: "#008f89",
                        height: 32,
                        fontSize: 13,
                        fontWeight: 500,
                        borderRadius: 6,
                        color: "#FFFFFF",
                        boxShadow: "0 2px 4px rgba(0, 143, 137, 0.2)",
                        display: "inline-flex",
                        alignItems: "center",
                      }
                }
              >
                {isEditing
                  ? isEn
                    ? "Save"
                    : "Lưu"
                  : isEn
                  ? "Create Stocktake"
                  : "Tạo biên bản"}
              </Button>
            );
          })()}

          {isEditing && isDraft && (
            <Button
              danger
              disabled
              title={isEn ? "Delete API is not connected yet" : "Chưa tích hợp API xóa"}
              icon={<IconTrash size={15} strokeWidth={1.8} />}
              style={{
                height: 32,
                padding: "0 14px",
                borderRadius: 6,
                fontSize: 13,
                fontWeight: 500,
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              {isEn ? "Delete" : "Xóa"}
            </Button>
          )}

          <Button
            icon={<IconX size={15} strokeWidth={1.8} style={{ color: "#718894" }} />}
            onClick={onClose}
            style={{
              height: 32,
              fontSize: 13,
              fontWeight: 500,
              borderRadius: 6,
              borderColor: "#dce5e6",
              background: "#FFFFFF",
              color: "#334155",
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            {isEn ? "Close" : "Đóng"}
          </Button>
        </Space>
      </div>

      {/* THẺ THÔNG TIN CHUNG MỤC I */}
      <div style={{ width: "100%", marginBottom: 12 }}>
        <Form form={form} layout="vertical" disabled={isHeaderLocked}>
          <Form.Item
            name="WarehouseId"
            style={{ display: "none" }}
            rules={[
              {
                required: !isEditing,
                message: isEn ? "Please select a warehouse." : "Vui lòng chọn kho kiểm kê.",
              },
            ]}
          >
            <Input />
          </Form.Item>

          <div className="erp-general-info-card">
            {/* Hàng 1: 4 Cột */}
            <Row gutter={[0, 0]} align="middle">
              {/* Cột 1: Kho kiểm kê * */}
              <Col span={9} className="erp-info-cell">
                <span className="erp-info-label">
                  {isEn ? "Warehouse" : "Kho kiểm kê"}{" "}
                  {!isEditing && <span style={{ color: "#ff4d4f" }}>*</span>}
                </span>
                <div
                  onClick={() => !isEditing && setIsWarehouseLovOpen(true)}
                  className="erp-info-value"
                  style={{
                    cursor: isEditing ? "default" : "pointer",
                    color: selectedWarehouseDisplay ? "#1e293b" : "#94A3B8",
                    justifyContent: "space-between",
                  }}
                  title={selectedWarehouseDisplay}
                >
                  <span
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {selectedWarehouseDisplay ||
                      (isEn ? "Select warehouse..." : "Chọn kho kiểm kê...")}
                  </span>
                  {!isEditing &&
                    (selectedWarehouseDisplay ? (
                      <IconCircleX
                        size={14}
                        strokeWidth={1.8}
                        style={{ color: "#94A3B8", cursor: "pointer", marginLeft: 4, flexShrink: 0 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedWarehouseId(null);
                          setSelectedWarehouseDisplay("");
                          form.setFieldValue("WarehouseId", undefined);
                        }}
                      />
                    ) : (
                      <IconSearch
                        size={13}
                        strokeWidth={1.8}
                        style={{ color: "#008f89", marginLeft: 4, flexShrink: 0 }}
                      />
                    ))}
                </div>
              </Col>

              {/* Cột 2: Số biên bản */}
              <Col span={5} className="erp-info-cell">
                <span className="erp-info-label">
                  {isEn ? "Stocktake No." : "Số biên bản"}
                </span>
                <div
                  className="erp-info-value mono"
                  style={{
                    color: currentRecord?.DocCode ? "#008f89" : "#94A3B8",
                    fontWeight: currentRecord?.DocCode ? 600 : 400,
                  }}
                >
                  {currentRecord?.DocCode || (isEn ? "Auto-generated" : "Tự động sinh")}
                </div>
              </Col>

              {/* Cột 3: Ngày kiểm kê * */}
              <Col span={5} className="erp-info-cell">
                <span className="erp-info-label">
                  {isEn ? "Stocktake Date" : "Ngày kiểm kê"}{" "}
                  <span style={{ color: "#ff4d4f" }}>*</span>
                </span>
                <Form.Item
                  name="StocktakeDate"
                  style={{ margin: 0 }}
                  rules={[
                    {
                      required: true,
                      message: isEn ? "Please select stocktake date." : "Vui lòng chọn ngày kiểm kê.",
                    },
                  ]}
                >
                  <DatePicker
                    variant="borderless"
                    format="DD/MM/YYYY"
                    allowClear={false}
                    placeholder={isEn ? "Select date" : "Chọn ngày"}
                    style={{
                      padding: 0,
                      width: "100%",
                      fontWeight: 400,
                      fontSize: 12.5,
                      color: "#1e293b",
                    }}
                  />
                </Form.Item>
              </Col>

              {/* Cột 4: Trạng thái */}
              <Col span={5} className="erp-info-cell" style={{ borderRight: "none" }}>
                <span className="erp-info-label">
                  {isEn ? "Status" : "Trạng thái"}
                </span>
                <div style={{ display: "flex", alignItems: "center", height: 22 }}>
                  <ApprovalBadge
                    val={currentRecord?.StatusName ?? currentRecord?.Status ?? 0}
                    customLabel={statusLabel}
                  />
                </div>
              </Col>
            </Row>

            <div className="erp-info-divider" />

            {/* Hàng 2: 2 Cột (Diễn giải + Giá trị kiểm kê) */}
            <Row gutter={[0, 0]} align="middle">
              {/* Cột 1: Diễn giải * */}
              <Col span={14} className="erp-info-cell">
                <span className="erp-info-label">
                  {isEn ? "Description" : "Diễn giải"}{" "}
                  <span style={{ color: "#ff4d4f" }}>*</span>
                </span>
                <Form.Item
                  name="Description"
                  style={{ margin: 0 }}
                  rules={[
                    {
                      required: true,
                      message: isEn
                        ? "Please enter a description."
                        : "Vui lòng nhập diễn giải kiểm kê.",
                    },
                  ]}
                >
                  <Input
                    variant="borderless"
                    placeholder={
                      isEn
                        ? "Enter stocktake description..."
                        : "Nhập diễn giải biên bản kiểm kê..."
                    }
                    style={{
                      padding: 0,
                      fontWeight: 400,
                      fontSize: 12.5,
                      lineHeight: "16px",
                      color: "#1e293b",
                    }}
                  />
                </Form.Item>
              </Col>

              {/* Cột 2: Giá trị kiểm kê */}
              <Col span={10} className="erp-info-cell" style={{ borderRight: "none" }}>
                <span className="erp-info-label">
                  {isEn ? "Counted / Surplus / Shortage" : "Giá trị kiểm kê (Thừa / Thiếu)"}
                </span>
                <div className="erp-info-value" style={{ gap: 6 }}>
                  <span style={{ fontWeight: 700, color: "#008f89" }}>
                    {(hasLoadedDetails && !detailKeyword.trim()
                      ? detailSummaryTotals.amount
                      : detailSummaryTotals.hasAmount
                      ? detailSummaryTotals.amount
                      : Number(currentRecord?.TotalCountedValue || 0)
                    ).toLocaleString(numLocale)}
                  </span>
                  <span style={{ fontSize: 11.5, color: "#64748b" }}>
                    (
                    <span style={{ color: "#008f89" }}>
                      +
                      {(hasLoadedDetails && !detailKeyword.trim()
                        ? detailSummaryTotals.surplusValue
                        : detailSummaryTotals.hasDiffValue
                        ? detailSummaryTotals.surplusValue
                        : Number(currentRecord?.TotalSurplusValue || 0)
                      ).toLocaleString(numLocale)}
                    </span>
                    {" / "}
                    <span style={{ color: "#dc2626" }}>
                      -
                      {(hasLoadedDetails && !detailKeyword.trim()
                        ? detailSummaryTotals.shortageValue
                        : detailSummaryTotals.hasDiffValue
                        ? detailSummaryTotals.shortageValue
                        : Number(currentRecord?.TotalShortageValue || 0)
                      ).toLocaleString(numLocale)}
                    </span>
                    )
                  </span>
                </div>
              </Col>
            </Row>
          </div>
        </Form>
      </div>

      {/* MỤC II: CHI TIẾT VẬT TƯ KIỂM KÊ */}
      {!isEditing ? (
        <div
          style={{
            marginTop: 12,
            padding: "28px 16px",
            textAlign: "center",
            background: "#fafafa",
            borderRadius: 6,
            border: "1px dashed #d9d9d9",
            color: "#64748b",
            fontSize: 13,
          }}
        >
          {isEn
            ? "Please save Section I (General Information) to create the stocktake document before managing item count lines."
            : "Vui lòng lưu Mục I (Thông tin chung) để tạo biên bản kiểm kê trước khi lấy danh sách vật tư kiểm kê."}
        </div>
      ) : (
        <ErpDetailCard
          title={
            <div role="tablist" style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <button
                type="button"
                role="tab"
                aria-selected={activeStocktakeTab === "details"}
                onClick={(event) => {
                  event.stopPropagation();
                  setActiveStocktakeTab("details");
                }}
                style={{
                  padding: "0 0 7px",
                  border: "none",
                  borderBottom:
                    activeStocktakeTab === "details" ? "2px solid #008f89" : "2px solid transparent",
                  background: "transparent",
                  color: activeStocktakeTab === "details" ? "#008f89" : "#64748b",
                  fontSize: 13,
                  fontWeight: 700,
                  lineHeight: "18px",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {isEn ? "II. STOCKTAKE DETAILS" : "II. THÔNG TIN CHI TIẾT"}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeStocktakeTab === "adjustments"}
                onClick={(event) => {
                  event.stopPropagation();
                  setActiveStocktakeTab("adjustments");
                }}
                style={{
                  padding: "0 0 7px",
                  border: "none",
                  borderBottom:
                    activeStocktakeTab === "adjustments"
                      ? "2px solid #008f89"
                      : "2px solid transparent",
                  background: "transparent",
                  color: activeStocktakeTab === "adjustments" ? "#008f89" : "#64748b",
                  fontSize: 13,
                  fontWeight: 700,
                  lineHeight: "18px",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {isEn ? "ADJUSTMENT VOUCHERS" : "PHIẾU ĐIỀU CHỈNH"}
              </button>
            </div>
          }
          actions={
            activeStocktakeTab === "details" ? (
            <Space size={8}>
              <Input
                allowClear
                value={detailKeyword}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  setDetailKeyword(nextVal);
                  if (nextVal === "" && stocktakeId) {
                    fetchDetailLines(stocktakeId, {
                      keyword: "",
                      pageNum: 1,
                      skipCache: true,
                    });
                  }
                }}
                onPressEnter={() =>
                  fetchDetailLines(stocktakeId, {
                    keyword: detailKeyword,
                    pageNum: 1,
                    skipCache: true,
                  })
                }
                placeholder={isEn ? "Search code, item name..." : "Tìm mã VT, tên vật tư..."}
                prefix={<IconSearch size={14} strokeWidth={1.8} style={{ color: "#94A3B8" }} />}
                style={{ width: 220, height: 32, borderRadius: 6 }}
              />
              {isDraft && (
                <Button
                  type="primary"
                  icon={<IconDeviceFloppy size={16} strokeWidth={2} />}
                  loading={savingCounts}
                  disabled={dirtyCountEntries.length === 0}
                  onClick={handleSaveCounts}
                  style={{
                    ...(dirtyCountEntries.length > 0
                      ? {
                          background: "#008f89",
                          borderColor: "#008f89",
                          boxShadow: "0 2px 4px rgba(0, 143, 137, 0.2)",
                        }
                      : {}),
                    height: 32,
                    borderRadius: 6,
                    fontSize: 13,
                    fontWeight: 500,
                    display: "inline-flex",
                    alignItems: "center",
                  }}
                >
                  {isEn ? "Save" : "Lưu"}
                  {dirtyCountEntries.length > 0 ? ` (${dirtyCountEntries.length})` : ""}
                </Button>
              )}
              <Dropdown
                trigger={["click"]}
                placement="bottomRight"
                menu={{
                  items: [
                    ...(isDraft
                      ? [
                          {
                            key: "add_items",
                            icon: <IconPlus size={15} strokeWidth={2} style={{ color: "#008f89" }} />,
                            label: isEn ? "Add Inventory Items" : "Lấy danh sách vật tư",
                            onClick: () => setIsAvailableItemsOpen(true),
                          },
                          {
                            key: "refresh_snapshot",
                            icon: (
                              <IconRefresh
                                size={15}
                                strokeWidth={1.8}
                                style={{ color: "#008f89" }}
                              />
                            ),
                            label: isEn ? "Update Stock Qty" : "Cập nhật SL tồn",
                            disabled: refreshingSnapshot,
                            onClick: handleRefreshSnapshot,
                          },
                        ]
                      : []),
                    ...(isApproved && !isPosted
                      ? [
                          {
                            key: "create_adjustment",
                            icon: (
                              <IconFilePlus
                                size={15}
                                strokeWidth={1.8}
                                style={{ color: "#008f89" }}
                              />
                            ),
                            label: isEn
                              ? "Create Adjustment Receipt/Issue"
                              : "Tạo PN/PX điều chỉnh",
                            disabled: processingAdjustment,
                            onClick: handleCreateAdjustment,
                          },
                        ]
                      : []),
                    ...(isApproved && isPosted
                      ? [
                          {
                            key: "reverse_adjustment",
                            icon: (
                              <IconArrowBackUp
                                size={15}
                                strokeWidth={1.8}
                                style={{ color: "#d97706" }}
                              />
                            ),
                            label: isEn
                              ? "Reverse Adjustment Receipt/Issue"
                              : "Gỡ PN/PX điều chỉnh",
                            disabled: processingAdjustment,
                            onClick: handleReverseAdjustment,
                          },
                        ]
                      : []),
                    {
                      key: "export_excel",
                      icon: (
                        <IconFileSpreadsheet
                          size={15}
                          strokeWidth={1.8}
                          style={{ color: "#16a34a" }}
                        />
                      ),
                      label: isEn ? "Export Excel" : "Xuất Excel",
                      disabled: mergedDetailLines.length === 0 || exportingExcel,
                      onClick: handleExportExcel,
                    },
                    ...(isDraft
                      ? [
                          {
                            key: "import_excel",
                            icon: (
                              <IconFileUpload
                                size={15}
                                strokeWidth={1.8}
                                style={{ color: "#008f89" }}
                              />
                            ),
                            label: isEn ? "Import Excel" : "Import Excel",
                            onClick: () => setIsImportExcelOpen(true),
                          },
                        ]
                      : []),
                  ] as MenuProps["items"],
                }}
              >
                <Button
                  loading={exportingExcel || refreshingSnapshot || processingAdjustment}
                  style={{
                    borderColor: "#b2ded9",
                    background: "#eef8f6",
                    color: "#008f89",
                    height: 32,
                    borderRadius: 6,
                    fontSize: 13,
                    fontWeight: 500,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <span>{isEn ? "Actions" : "Thao tác"}</span>
                  <IconChevronDown size={15} strokeWidth={2} />
                </Button>
              </Dropdown>
              <Button
                icon={<IconRefresh size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />}
                loading={loadingDetails}
                onClick={() =>
                  fetchDetailLines(stocktakeId, {
                    keyword: detailKeyword,
                    pageNum: detailPagination.current,
                    skipCache: true,
                  })
                }
                style={{
                  borderColor: "#dce5e6",
                  background: "#FFFFFF",
                  color: "#334155",
                  fontSize: 13,
                  fontWeight: 500,
                  height: 32,
                  borderRadius: 6,
                  display: "inline-flex",
                  alignItems: "center",
                }}
              >
                {isEn ? "Refresh" : "Làm mới"}
              </Button>
            </Space>
            ) : (
              <Button
                icon={<IconRefresh size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />}
                loading={loadingAdjustments}
                onClick={() => fetchAdjustmentDocs(stocktakeId, { skipCache: true })}
                style={{
                  borderColor: "#dce5e6",
                  background: "#FFFFFF",
                  color: "#334155",
                  fontSize: 13,
                  fontWeight: 500,
                  height: 32,
                  borderRadius: 6,
                  display: "inline-flex",
                  alignItems: "center",
                }}
              >
                {isEn ? "Refresh" : "Làm mới"}
              </Button>
            )
          }
        >
          {activeStocktakeTab === "details" ? (
          <Table
            className="erp-detail-table"
            tableLayout="fixed"
            bordered
            size="small"
            rowKey="key"
            loading={loadingDetails}
            components={{ header: { cell: ResizableTitle } }}
            columns={detailColumns}
            dataSource={mergedDetailLines}
            scroll={{ x: detailScrollX, y: 420 }}
            pagination={
              detailPagination.total > detailPagination.pageSize
                ? {
                    current: detailPagination.current,
                    pageSize: detailPagination.pageSize,
                    total: detailPagination.total,
                    showSizeChanger: true,
                    pageSizeOptions: ["20", "50", "100"],
                    onChange: (page, pageSize) =>
                      fetchDetailLines(stocktakeId, { pageNum: page, pageSize, skipCache: true }),
                    showTotal: (total, range) =>
                      `${range[0]}–${range[1]} / ${total} ${isEn ? "items" : "vật tư"}`,
                  }
                : false
            }
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    <span style={{ color: "#64748b", fontSize: 13 }}>
                      {isEn
                        ? "No stocktake item lines yet. Choose 'Actions → Add Inventory Items' to select materials."
                        : "Chưa có vật tư nào trong biên bản kiểm kê. Chọn 'Thao tác → Lấy danh sách vật tư' để chọn vật tư tồn kho."}
                    </span>
                  }
                />
              ),
            }}
            summary={() => {
              if (detailLines.length === 0) return null;
              const summaryKeys = new Set([
                "SystemQty",
                "Qnty",
                "DiffQty",
                "Amount",
                "DiffValue",
              ]);
              const firstIdx = detailColumns.findIndex((c: any) =>
                summaryKeys.has(String(c.key ?? c.dataIndex ?? ""))
              );
              const leadingSpan = firstIdx > 0 ? firstIdx : 1;
              const remaining = detailColumns.slice(leadingSpan);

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
                      if (key === "SystemQty") {
                        return (
                          <Table.Summary.Cell key={key} index={index} align="right">
                            <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                              {detailSummaryTotals.systemQty.toLocaleString(numLocale, {
                                maximumFractionDigits: 2,
                              })}
                            </Text>
                          </Table.Summary.Cell>
                        );
                      }
                      if (key === "Qnty") {
                        return (
                          <Table.Summary.Cell key={key} index={index} align="right">
                            <Text strong style={{ color: "#008f89", fontSize: 12.5 }}>
                              {detailSummaryTotals.hasCounted
                                ? detailSummaryTotals.countedQty.toLocaleString(numLocale, {
                                    maximumFractionDigits: 2,
                                  })
                                : "---"}
                            </Text>
                          </Table.Summary.Cell>
                        );
                      }
                      if (key === "DiffQty") {
                        return (
                          <Table.Summary.Cell key={key} index={index} align="right">
                            <Text
                              strong
                              style={{
                                color:
                                  detailSummaryTotals.diffQty > 0
                                    ? "#008f89"
                                    : detailSummaryTotals.diffQty < 0
                                    ? "#dc2626"
                                    : "#64748b",
                                fontSize: 12.5,
                              }}
                            >
                              {detailSummaryTotals.hasDiffQty
                                ? detailSummaryTotals.diffQty.toLocaleString(numLocale, {
                                    maximumFractionDigits: 2,
                                  })
                                : "---"}
                            </Text>
                          </Table.Summary.Cell>
                        );
                      }
                      if (key === "Amount") {
                        return (
                          <Table.Summary.Cell key={key} index={index} align="right">
                            <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                              {detailSummaryTotals.hasAmount
                                ? detailSummaryTotals.amount.toLocaleString(numLocale)
                                : "---"}
                            </Text>
                          </Table.Summary.Cell>
                        );
                      }
                      if (key === "DiffValue") {
                        return (
                          <Table.Summary.Cell key={key} index={index} align="right">
                            <Text
                              strong
                              style={{
                                color:
                                  detailSummaryTotals.diffValue > 0
                                    ? "#008f89"
                                    : detailSummaryTotals.diffValue < 0
                                    ? "#dc2626"
                                    : "#64748b",
                                fontSize: 12.5,
                              }}
                            >
                              {detailSummaryTotals.hasDiffValue
                                ? detailSummaryTotals.diffValue.toLocaleString(numLocale)
                                : "---"}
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
          ) : (
            <Table
              className="erp-detail-table"
              tableLayout="fixed"
              bordered
              size="small"
              rowKey="key"
              loading={loadingAdjustments}
              components={{ header: { cell: ResizableTitle } }}
              columns={adjustmentColumns}
              dataSource={adjustmentVouchers}
              scroll={{ x: adjustmentScrollX, y: 380 }}
              pagination={false}
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={
                      <span style={{ color: "#64748b", fontSize: 13 }}>
                        {isEn
                          ? "No adjustment vouchers found for this stocktake."
                          : "Chưa có phiếu điều chỉnh nào cho biên bản kiểm kê này."}
                      </span>
                    }
                  />
                ),
              }}
              summary={() => (
                <Table.Summary fixed>
                  <Table.Summary.Row style={{ background: "#f7fbfa", fontWeight: 700 }}>
                    {adjustmentColumns.map((column: any, index: number) => {
                      const key = String(column.key ?? column.dataIndex ?? index);
                      if (index === 0) {
                        return (
                          <Table.Summary.Cell key={key} index={index} align="left">
                            <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                              {isEn ? "Σ Total" : "Σ Tổng cộng"}
                            </Text>
                          </Table.Summary.Cell>
                        );
                      }
                      if (key === "ItemCount") {
                        return (
                          <Table.Summary.Cell key={key} index={index} align="right">
                            <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                              {adjustmentVouchers
                                .reduce((sum, voucher) => sum + Number(voucher.ItemCount || 0), 0)
                                .toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                            </Text>
                          </Table.Summary.Cell>
                        );
                      }
                      if (key === "Amount") {
                        return (
                          <Table.Summary.Cell key={key} index={index} align="right">
                            <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                              {adjustmentVouchers
                                .reduce((sum, voucher) => sum + Number(voucher.Amount || 0), 0)
                                .toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                            </Text>
                          </Table.Summary.Cell>
                        );
                      }
                      return <Table.Summary.Cell key={key} index={index} />;
                    })}
                  </Table.Summary.Row>
                </Table.Summary>
              )}
            />
          )}
        </ErpDetailCard>
      )}

      {/* Popup LOV Chọn Kho khi Tạo mới */}
      <WarehouseLovModal
        open={isWarehouseLovOpen}
        onClose={() => setIsWarehouseLovOpen(false)}
        warehouseList={lovWarehouseList}
        loadingWarehouses={loadingWarehouses}
        warehouseSearchInput={warehouseSearchInput}
        setWarehouseSearchInput={setWarehouseSearchInput}
        onSearchWarehouses={(kw) => setWarehouseSearchInput(kw)}
        onSelectWarehouse={(wh) => {
          const whId = wh.Id ?? wh.id ?? null;
          setSelectedWarehouseId(whId);
          const code = wh.WarehouseCode ? `${wh.WarehouseCode} - ` : "";
          setSelectedWarehouseDisplay(`${code}${wh.WarehouseName || ""}`.trim());
          form.setFieldValue("WarehouseId", whId);
          setIsWarehouseLovOpen(false);
        }}
      />

      {/* Popup chọn vật tư tồn kho để đưa vào kiểm kê (available_items + ADD_ITEM) */}
      <StocktakeAvailableItemsModal
        open={isAvailableItemsOpen}
        stocktakeId={stocktakeId}
        docCode={currentRecord?.DocCode}
        isEn={isEn}
        onClose={() => setIsAvailableItemsOpen(false)}
        onAdded={() => {
          fetchDetailLines(stocktakeId, { pageNum: 1, skipCache: true });
          if (currentRecord) {
            onSaved(currentRecord);
          }
        }}
      />

      {/* Popup Import Excel số liệu kiểm kê (api/import-data -> stocktake/import-preview -> stocktake/import-execute) */}
      <StocktakeImportExcelModal
        open={isImportExcelOpen}
        onClose={() => setIsImportExcelOpen(false)}
        stocktakeId={stocktakeId}
        docCode={currentRecord?.DocCode}
        onImported={() => {
          fetchDetailLines(stocktakeId, { pageNum: 1, skipCache: true });
          if (currentRecord) {
            onSaved(currentRecord);
          }
        }}
      />

      {/* Drawer xem chu trình phê duyệt RACI (DisplayMode: approval_status) */}
      <StocktakeWorkflowDrawer
        open={isWorkflowDrawerOpen}
        onClose={() => setIsWorkflowDrawerOpen(false)}
        stocktake={currentRecord}
        countedValue={
          detailSummaryTotals.hasAmount
            ? detailSummaryTotals.amount
            : Number(currentRecord?.TotalCountedValue || 0)
        }
        workflowData={workflowData}
        loading={loadingWorkflow}
        onRefresh={fetchWorkflowStatus}
      />

      {/* Popup chọn phạm vi Cập nhật SL tồn (IncludeNewItems: 0 hoặc 1) */}
      <Modal
        open={isRefreshSnapshotModalOpen}
        onCancel={() => !refreshingSnapshot && setIsRefreshSnapshotModalOpen(false)}
        centered
        width={520}
        title={
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <IconRefresh size={18} strokeWidth={2} style={{ color: "#008f89" }} />
            <span style={{ color: "#123443", fontWeight: 700, fontSize: 15 }}>
              {isEn ? "Update Book Stock Quantities" : "Cập nhật SL tồn sổ sách"}
            </span>
          </div>
        }
        footer={
          <Space size={8}>
            <Button
              disabled={refreshingSnapshot}
              onClick={() => setIsRefreshSnapshotModalOpen(false)}
              style={{
                height: 32,
                borderRadius: 6,
                borderColor: "#dce5e6",
                color: "#334155",
              }}
            >
              {isEn ? "Cancel" : "Hủy"}
            </Button>
            <Button
              type="primary"
              loading={refreshingSnapshot}
              onClick={handleConfirmRefreshSnapshot}
              style={{
                background: "#008f89",
                borderColor: "#008f89",
                height: 32,
                borderRadius: 6,
                fontWeight: 500,
              }}
            >
              {isEn ? "Update" : "Cập nhật"}
            </Button>
          </Space>
        }
      >
        <div style={{ padding: "6px 0 4px 0" }}>
          <div style={{ fontSize: 13, color: "#475569", marginBottom: 12 }}>
            {isEn
              ? "Choose how you want to refresh book quantities for this stocktake:"
              : "Chọn phạm vi cập nhật lại SL tồn sổ sách cho biên bản kiểm kê:"}
          </div>
          <Radio.Group
            value={snapshotIncludeNewItems}
            onChange={(e) => setSnapshotIncludeNewItems(e.target.value)}
            style={{ width: "100%" }}
          >
            <Space direction="vertical" size={10} style={{ width: "100%" }}>
              <div
                onClick={() => setSnapshotIncludeNewItems(0)}
                style={{
                  padding: "10px 12px",
                  borderRadius: 8,
                  border:
                    snapshotIncludeNewItems === 0
                      ? "1.5px solid #008f89"
                      : "1px solid #dce5e6",
                  background: snapshotIncludeNewItems === 0 ? "#eef8f6" : "#ffffff",
                  cursor: "pointer",
                }}
              >
                <Radio value={0} style={{ fontWeight: 600, color: "#123443", fontSize: 13 }}>
                  {isEn
                    ? "Only update items currently in stocktake"
                    : "Chỉ cập nhật SL vật tư trong BBKK"}
                </Radio>
                <div style={{ fontSize: 12, color: "#64748b", marginLeft: 24, marginTop: 2 }}>
                  {isEn
                    ? "Refresh book quantities only for materials already added to this stocktake."
                    : "Chỉ đồng bộ lại SL sổ sách cho các vật tư đã có sẵn trong biên bản kiểm kê, không thêm mới vật tư."}
                </div>
              </div>

              <div
                onClick={() => setSnapshotIncludeNewItems(1)}
                style={{
                  padding: "10px 12px",
                  borderRadius: 8,
                  border:
                    snapshotIncludeNewItems === 1
                      ? "1.5px solid #008f89"
                      : "1px solid #dce5e6",
                  background: snapshotIncludeNewItems === 1 ? "#eef8f6" : "#ffffff",
                  cursor: "pointer",
                }}
              >
                <Radio value={1} style={{ fontWeight: 600, color: "#123443", fontSize: 13 }}>
                  {isEn
                    ? "Update all inventory items in warehouse"
                    : "Cập nhật SL vật tư tồn kho"}
                </Radio>
                <div style={{ fontSize: 12, color: "#64748b", marginLeft: 24, marginTop: 2 }}>
                  {isEn
                    ? "Refresh book quantities and automatically add all newly available stock items in the warehouse."
                    : "Đồng bộ lại SL sổ sách và tự động bổ sung toàn bộ vật tư đang còn tồn trong kho vào biên bản kiểm kê."}
                </div>
              </div>
            </Space>
          </Radio.Group>
        </div>
      </Modal>

      {/* Modal Tệp đính kèm dùng chung */}
      <ErpAttachmentsModal
        open={isAttachmentOpen}
        onCancel={() => setIsAttachmentOpen(false)}
        readOnly={isHeaderLocked}
        attachments={attachments}
        onUploadAttachment={handleUploadAttachment}
        onDeleteAttachment={(id: string) =>
          setAttachments((prev) => prev.filter((f) => f.id !== id))
        }
      />
    </ErpDetailContainer>
  );
}
