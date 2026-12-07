import { useState, useCallback } from "react";
import { Form, message } from "antd";
import type { FormInstance } from "antd";
import dayjs from "dayjs";
import { extractApiList } from "@/lib/api-client";
import { useTranslation } from "@/locales/LanguageContext";
import { quotationsApi, QuotationImportRowPatch } from "../api";
import { ContractItem, SubmissionItem } from "@/types";
import { parseDateSafe } from "../_components/types";

export function useQuotationItemsAndWorkflow(
  selectedContract: ContractItem | null,
  editingContract: ContractItem | null,
  contractForm: FormInstance
) {
  const { language } = useTranslation();
  // --- Drawer Detail Submissions ---
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);

  // --- Drawer Add/Edit Submission Item ---
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [editingSubmissionItem, setEditingSubmissionItem] = useState<any | null>(null);
  const [itemForm] = Form.useForm();
  const [submittingItem, setSubmittingItem] = useState(false);
  const [availableItems, setAvailableItems] = useState<any[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);

  // Watch item form
  const watchedQnty = Form.useWatch("Qnty", itemForm) || 0;
  const watchedUnitPrice = Form.useWatch("UnitPrice", itemForm) || 0;
  const watchedTaxRate = Form.useWatch("TaxRate", itemForm) ?? 0.08;
  const rawItemTotal = (Number(watchedQnty) || 0) * (Number(watchedUnitPrice) || 0);
  const taxItemTotal = rawItemTotal * (Number(watchedTaxRate) || 0);
  const grandItemTotal = rawItemTotal + taxItemTotal;

  // --- Import Excel ---
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importFileList, setImportFileList] = useState<any[]>([]);
  const [previewing, setPreviewing] = useState(false);
  const [revalidating, setRevalidating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [previewResult, setPreviewResult] = useState<any>(null);

  // --- Workflow Drawer ---
  const [isWorkflowDrawerOpen, setIsWorkflowDrawerOpen] = useState(false);
  const [workflowData, setWorkflowData] = useState<any[]>([]);
  const [loadingWorkflow, setLoadingWorkflow] = useState(false);
  const [currentSubmissionId, setCurrentSubmissionId] = useState<any>(null);

  // --- Workflow Row Detail ---
  const [selectedWorkflowRow, setSelectedWorkflowRow] = useState<any>(null);
  const [isRowDetailOpen, setIsRowDetailOpen] = useState(false);
  const [processingStatusList, setProcessingStatusList] = useState<any[]>([]);
  const [loadingProcessingStatus, setLoadingProcessingStatus] = useState(false);
  const [rowDetailDecision, setRowDetailDecision] = useState<string>("");
  const [rowDetailQnty, setRowDetailQnty] = useState<number>(0);
  const [rowDetailUnitPrice, setRowDetailUnitPrice] = useState<number>(0);
  const [rowDetailRemarks, setRowDetailRemarks] = useState<string>("");
  const [savingRowDetail, setSavingRowDetail] = useState(false);

  const fetchAvailableItems = useCallback(async (keyword = "") => {
    setLoadingItems(true);
    try {
      const data = await quotationsApi.getItems({
        ContractType: "quotation",
        Stage: "plan",
        Keyword: keyword,
        PageNum: 1,
        PageSize: 100,
      });
      const list = extractApiList(data);
      const mapped = list.map((it: any) => ({
        ...it,
        MaterialId: it.MaterialId ?? it.ItemId ?? it.Id,
        ItemId: it.MaterialId ?? it.ItemId ?? it.Id,
        ItemName:
          it.ItemName ||
          it.Description ||
          it.Remarks ||
          (it.MaterialId ? `Vật tư #${it.MaterialId}` : ""),
        ItemCode:
          it.ItemCode ||
          it.SystemCode ||
          it.Code ||
          (it.MaterialId ? String(it.MaterialId) : ""),
      }));
      setAvailableItems(mapped);
    } catch (e) {
      console.error("Error fetching items:", e);
    } finally {
      setLoadingItems(false);
    }
  }, []);

  const handleSearchItem = useCallback(
    (keyword: string) => {
      fetchAvailableItems(keyword.trim());
    },
    [fetchAvailableItems]
  );

  const fetchSubmissionsForContract = useCallback(async (contractId: any) => {
    setLoadingSubmissions(true);
    try {
      const data = await quotationsApi.getSubmissions({
        ContractType: "quotation",
        ContractId: Number(contractId),
        Stage: "plan",
        FromDate: "2020-01-01",
        ToDate: "2030-12-31",
        LocalId: "",
        Keyword: "",
        PageNum: 1,
        PageSize: 100,
      });
      const list = extractApiList<SubmissionItem>(data);
      const mapped = list.map((it: any) => ({
        ...it,
        MaterialId: it.MaterialId ?? it.ItemId,
        ItemId: it.MaterialId ?? it.ItemId,
      }));
      setSubmissions(mapped);
    } catch (e: any) {
      message.error("Không thể tải chi tiết vật tư của bảng giá.");
      setSubmissions([]);
    } finally {
      setLoadingSubmissions(false);
    }
  }, []);

  // ---------------------------------------------------------------
  // Submission Item Handlers
  // ---------------------------------------------------------------
  const handleOpenAddItem = () => {
    setEditingSubmissionItem(null);
    itemForm.resetFields();
    const target = selectedContract || editingContract;
    const defaultFromDate =
      contractForm.getFieldValue("FromDate") ||
      parseDateSafe(target?.StartDate || target?.FromDate || (target as any)?.EffectiveDate) ||
      dayjs();
    const defaultToDate =
      contractForm.getFieldValue("ToDate") ||
      parseDateSafe(
        target?.EndDate || target?.ToDate || (target as any)?.ExpiredDate || (target as any)?.ExpireDate
      ) ||
      null;

    itemForm.setFieldsValue({
      MaterialId: undefined,
      ItemId: undefined,
      ItemName: "",
      ItemDate: defaultFromDate,
      FromDate: defaultFromDate,
      ToDate: defaultToDate,
      Qnty: 0,
      TaxRate: 0.08,
      UnitPrice: 0,
      Unit: "Cái",
      Remarks: "",
      StartProcessNow: false,
    });
    setIsItemModalOpen(true);
    if (availableItems.length === 0) fetchAvailableItems();
  };

  const handleOpenEditItem = (record: any) => {
    setEditingSubmissionItem(record);
    itemForm.resetFields();

    const currentMaterialId =
      record.MaterialId ?? record.ItemId ? Number(record.MaterialId ?? record.ItemId) : undefined;
    const currentItemName =
      record.Description ||
      record.Remarks ||
      record.ItemName ||
      (currentMaterialId ? `Vật tư #${currentMaterialId}` : "");

    if (currentMaterialId) {
      setAvailableItems((prev) => {
        const exists = prev.some((it) => Number(it.MaterialId ?? it.ItemId) === currentMaterialId);
        if (!exists) {
          return [
            ...prev,
            {
              MaterialId: currentMaterialId,
              ItemId: currentMaterialId,
              ItemName: currentItemName,
              Unit: record.Unit || "Cái",
            },
          ];
        }
        return prev;
      });
    }

    const target = selectedContract || editingContract;
    const parsedFromDate =
      parseDateSafe(record.FromDate || record.StartDate || record.EffectiveDate || record.ItemDate) ||
      contractForm.getFieldValue("FromDate") ||
      parseDateSafe(target?.StartDate || target?.FromDate) ||
      dayjs();
    const parsedToDate =
      parseDateSafe(
        record.Enddate || record.EndDate || record.ToDate || record.ExpiredDate || record.ExpireDate
      ) ||
      contractForm.getFieldValue("ToDate") ||
      parseDateSafe(target?.EndDate || target?.ToDate) ||
      null;

    itemForm.setFieldsValue({
      MaterialId: currentMaterialId,
      ItemId: currentMaterialId,
      ItemName: currentItemName,
      ItemDate: parseDateSafe(record.ItemDate) || parsedFromDate,
      FromDate: parsedFromDate,
      ToDate: parsedToDate,
      Unit: record.Unit || "Cái",
      Qnty: Number(record.Qnty ?? 0),
      UnitPrice: Number(record.UnitPrice || 0),
      TaxRate: Number(record.TaxRate ?? 0.08),
      Remarks: record.Remarks && record.Remarks !== record.Description ? record.Remarks : "",
      StartProcessNow: false,
    });
    setIsItemModalOpen(true);
  };

  const handleCreateSubmission = async (values: any, shouldClose = true) => {
    const targetContract = selectedContract || editingContract;
    if (!targetContract) return;
    setSubmittingItem(true);
    try {
      const materialId = Number(
        values.MaterialId ||
          values.ItemId ||
          editingSubmissionItem?.MaterialId ||
          editingSubmissionItem?.ItemId ||
          editingSubmissionItem?.LocalId ||
          0
      );

      const fromDateD = parseDateSafe(values.FromDate || values.ItemDate);
      const toDateD = parseDateSafe(values.ToDate || values.EndDate);
      if (fromDateD && toDateD && toDateD.startOf("day").isBefore(fromDateD.startOf("day"))) {
        message.error("Ngày hết hiệu lực phải lớn hơn hoặc bằng Ngày hiệu lực");
        setSubmittingItem(false);
        return;
      }

      const itemDateVal = values.FromDate || values.ItemDate;
      const itemDateFormatted = itemDateVal
        ? dayjs.isDayjs(itemDateVal)
          ? itemDateVal.format("YYYY-MM-DD")
          : String(itemDateVal)
        : dayjs().format("YYYY-MM-DD");

      const endDateVal = values.ToDate || values.EndDate;
      const endDateFormatted = endDateVal
        ? dayjs.isDayjs(endDateVal)
          ? endDateVal.format("YYYY-MM-DD")
          : String(endDateVal)
        : "";

      const payload: any = {
        ContractType: "quotation",
        ContractId: targetContract.ContractId,
        MaterialId: materialId,
        ItemDate: itemDateFormatted,
        EndDate: endDateFormatted,
        UnitPrice: Number(values.UnitPrice || 0),
        Qnty: Number(values.Qnty ?? 0),
        TaxRate: Number(values.TaxRate ?? 0.08),
        Remarks: values.Remarks || "",
        StartProcessNow: values.StartProcessNow ? "Yes" : "No",
        ApplyDefinedAssignment: "Yes",
        Stage: "plan",
      };

      if (editingSubmissionItem) {
        payload.SubmissionId = String(
          editingSubmissionItem.SubmissionId || editingSubmissionItem.LocalId
        );
        payload.UpdateMode = "update_quotationSubmission";
      }

      await quotationsApi.upsertSubmission(
        payload,
        editingSubmissionItem ? "update_quotationSubmission" : "create_quotationSubmission"
      );

      message.success(
        editingSubmissionItem
          ? "Cập nhật vật tư thành công!"
          : "Thêm vật tư vào bảng giá thành công!"
      );
      
      const target = selectedContract || editingContract;
      if (target) fetchSubmissionsForContract(target.ContractId);

      if (shouldClose) {
        setIsItemModalOpen(false);
        itemForm.resetFields();
      } else {
        // Làm mới (refresh trắng thông tin) để người dùng có thể tiếp tục chọn vật tư mới để thêm
        setEditingSubmissionItem(null);
        itemForm.resetFields();
        const defaultFromDate =
          contractForm.getFieldValue("FromDate") ||
          parseDateSafe(target?.StartDate || target?.FromDate || (target as any)?.EffectiveDate) ||
          dayjs();
        const defaultToDate =
          contractForm.getFieldValue("ToDate") ||
          parseDateSafe(
            target?.EndDate || target?.ToDate || (target as any)?.ExpiredDate || (target as any)?.ExpireDate
          ) ||
          null;

        itemForm.setFieldsValue({
          MaterialId: undefined,
          ItemId: undefined,
          ItemName: "",
          ItemDate: defaultFromDate,
          FromDate: defaultFromDate,
          ToDate: defaultToDate,
          Qnty: 0,
          TaxRate: 0.08,
          UnitPrice: 0,
          Unit: "Cái",
          Remarks: "",
          StartProcessNow: false,
        });
      }
    } catch (e: any) {
      message.error(e.message || "Không thể lưu vật tư.");
    } finally {
      setSubmittingItem(false);
    }
  };

  const handleDeleteSubmission = async (submissionId: any) => {
    try {
      await quotationsApi.upsertSubmission(
        {
          ContractType: "quotation",
          SubmissionId: String(submissionId),
          UpdateMode: "delete_quotationSubmission",
        },
        "delete_quotationSubmission"
      );

      message.success("Đã xóa vật tư khỏi bảng giá!");
      const target = selectedContract || editingContract;
      if (target) fetchSubmissionsForContract(target.ContractId);
    } catch (e: any) {
      message.error(e.message || "Xóa vật tư thất bại.");
    }
  };

  // ---------------------------------------------------------------
  // Import Excel (3-Step Workflow: Upload -> Preview -> Execute)
  // ---------------------------------------------------------------
  const handleOpenImportModal = () => {
    setImportFileList([]);
    setPreviewResult(null);
    setIsImportModalOpen(true);
  };

  const handleCloseImportModal = () => {
    setIsImportModalOpen(false);
    setImportFileList([]);
    setPreviewResult(null);
  };

  const buildPreviewState = (res: any, fallbackCacheId?: string) => {
    const rows = Array.isArray(res?.Data) ? res.Data : extractApiList(res?.Data || res);
    const validCount =
      res?.ValidCount !== undefined && res?.ValidCount !== null
        ? Number(res.ValidCount)
        : rows.filter((r: any) => r?.IsValid === true || r?.IsValid === 1).length;
    const invalidCount =
      res?.InvalidCount !== undefined && res?.InvalidCount !== null
        ? Number(res.InvalidCount)
        : rows.filter((r: any) => !(r?.IsValid === true || r?.IsValid === 1)).length;
    const total =
      res?.Total !== undefined && res?.Total !== null ? Number(res.Total) : rows.length;
    const canImport =
      res?.CanImport !== undefined && res?.CanImport !== null
        ? Boolean(res.CanImport)
        : total > 0 && invalidCount === 0;

    return {
      cacheId: res?.CacheId || res?.Cacheid || fallbackCacheId,
      canImport,
      total,
      validCount,
      invalidCount,
      message: res?.Message || "",
      data: rows,
    };
  };

  const handlePreviewExcel = async (fileParam?: any) => {
    const rawFile = fileParam || (importFileList.length > 0 ? importFileList[0] : null);
    if (!rawFile) {
      message.warning("Vui lòng chọn file Excel!");
      return;
    }
    const target = selectedContract || editingContract;
    const contractId = target?.ContractId ? Number(target.ContractId) : undefined;
    const cleanFile = rawFile.originFileObj || rawFile;
    setImportFileList([cleanFile]);
    setPreviewing(true);
    setPreviewResult(null);
    try {
      const formData = new FormData();
      formData.append("file", cleanFile);
      formData.append("WorkType", "quotation");
      formData.append("StartRow", "8");

      // 1. Upload thô vào DataTemp lấy CacheId
      const uploadRes: any = await quotationsApi.uploadImportData(formData);
      const cacheId = uploadRes?.CacheId || uploadRes?.Cacheid || uploadRes?.Result?.CacheId;

      if (!cacheId) {
        throw new Error(uploadRes?.Message || "Không thể lấy CacheId phiên làm việc.");
      }

      // 2. Validate & Lấy Preview từ Stored Procedure PRJ_ImportQuotation (luôn truyền ContractId)
      const previewRes: any = await quotationsApi.importQuotationPreview({
        CacheId: cacheId,
        ...(contractId ? { ContractId: contractId } : {}),
      });

      const nextState = buildPreviewState(previewRes, cacheId);
      setPreviewResult(nextState);

      if (nextState.canImport) {
        message.success(previewRes?.Message || "Tất cả dữ liệu hợp lệ, sẵn sàng import.");
      } else {
        message.warning(
          previewRes?.Message ||
            `Có ${nextState.invalidCount} dòng chưa hợp lệ. Bạn có thể sửa hoặc xóa trực tiếp trên lưới.`
        );
      }
    } catch (e: any) {
      console.error("Preview Excel Error:", e);
      message.error(e.message || "Tải lên và kiểm tra file Excel thất bại.");
      setPreviewResult(null);
    } finally {
      setPreviewing(false);
    }
  };

  const handleRevalidateImport = async (
    rows: QuotationImportRowPatch[],
    options?: { isDelete?: boolean }
  ): Promise<boolean> => {
    const target = selectedContract || editingContract;
    if (!previewResult?.cacheId) {
      message.warning("Thiếu dữ liệu phiên làm việc để kiểm tra lại!");
      return false;
    }
    const contractId = target?.ContractId ? Number(target.ContractId) : undefined;

    setRevalidating(true);
    try {
      const previewRes: any = await quotationsApi.importQuotationPreview({
        CacheId: previewResult.cacheId,
        ...(contractId ? { ContractId: contractId } : {}),
        Rows: rows,
      });

      const nextState = buildPreviewState(previewRes, previewResult.cacheId);
      setPreviewResult(nextState);

      if (options?.isDelete) {
        message.success(previewRes?.Message || "Đã xóa dòng khỏi danh sách import.");
      } else if (nextState.canImport) {
        message.success(previewRes?.Message || "Tất cả dữ liệu hợp lệ, sẵn sàng import.");
      } else {
        message.warning(
          previewRes?.Message || `Vẫn còn ${nextState.invalidCount} dòng lỗi cần chỉnh sửa.`
        );
      }
      return true;
    } catch (e: any) {
      console.error("Revalidate Import Error:", e);
      const errData = e?.data || e?.response?.data;
      if (errData && Array.isArray(errData.Data)) {
        setPreviewResult(buildPreviewState(errData, previewResult.cacheId));
      }
      message.error(e?.message || errData?.Message || "Kiểm tra lại dữ liệu thất bại.");
      return false;
    } finally {
      setRevalidating(false);
    }
  };

  const handleExecuteImport = async (rows: QuotationImportRowPatch[] = []): Promise<boolean> => {
    const target = selectedContract || editingContract;
    if (!target || !previewResult?.cacheId) {
      message.warning("Thiếu dữ liệu phiên làm việc để Import!");
      return false;
    }
    if (!previewResult.canImport && rows.length === 0) {
      message.error("Vẫn còn dòng lỗi trong file Excel. Vui lòng sửa lại trước khi nạp!");
      return false;
    }

    setImporting(true);
    try {
      // 3. Thực thi Import chính thức vào bảng Báo giá (gửi kèm Rows nếu có dòng vừa sửa)
      const executeRes: any = await quotationsApi.importQuotationExecute({
        CacheId: previewResult.cacheId,
        ContractId: Number(target.ContractId),
        Rows: rows,
        Language: language || "vi",
      });

      const isExplicitFailure =
        executeRes?.Success === false ||
        executeRes?.Success === "false" ||
        executeRes?.success === false;

      if (isExplicitFailure) {
        if (Array.isArray(executeRes?.Data)) {
          setPreviewResult(buildPreviewState(executeRes, previewResult.cacheId));
        }
        message.warning(
          executeRes?.Message ||
            "Import thất bại do có dòng dữ liệu lỗi. Vui lòng kiểm tra và sửa trực tiếp trên lưới."
        );
        return false;
      }

      message.success(executeRes?.Message || "Import dữ liệu vào bảng giá thành công!");
      handleCloseImportModal();
      fetchSubmissionsForContract(target.ContractId);
      return true;
    } catch (e: any) {
      console.error("Execute Import Error:", e);
      const errData = e?.data || e?.response?.data;
      if (errData && Array.isArray(errData.Data)) {
        setPreviewResult(buildPreviewState(errData, previewResult.cacheId));
        message.warning(
          errData?.Message ||
            e?.message ||
            "Import thất bại do có dòng dữ liệu lỗi. Vui lòng kiểm tra và sửa trực tiếp trên lưới."
        );
      } else {
        message.error(e?.message || "Import Excel thất bại.");
      }
      return false;
    } finally {
      setImporting(false);
    }
  };

  // ---------------------------------------------------------------
  // Workflow Handlers
  // ---------------------------------------------------------------
  const fetchWorkflowStatus = async (submissionId: any) => {
    if (!submissionId) {
      message.warning("Hạng mục này chưa có SubmissionId!");
      return;
    }
    setCurrentSubmissionId(submissionId);
    setIsWorkflowDrawerOpen(true);
    setLoadingWorkflow(true);
    try {
      const data = await quotationsApi.getSubmissionStatus({
        SubmissionId: Number(submissionId),
        PageNum: 1,
        PageSize: 20,
      });
      setWorkflowData(extractApiList(data));
    } catch (e: any) {
      message.error("Không thể tải trạng thái quy trình duyệt.");
    } finally {
      setLoadingWorkflow(false);
    }
  };

  const openRowDetail = async (record: any) => {
    setSelectedWorkflowRow(record);
    setRowDetailQnty(Number(record.Qnty || 0));
    setRowDetailUnitPrice(Number(record.UnitPrice || 0));
    setRowDetailRemarks(record.Remarks || "");
    setRowDetailDecision(record.ApprovalStatus || record.ApprovalDecision || "");
    setIsRowDetailOpen(true);
    setLoadingProcessingStatus(true);
    try {
      const data = await quotationsApi.getProcessingStatuses({
        DisplayMode: "official_with_role",
        Language: language || "vi",
        WSId: "",
      });
      setProcessingStatusList(extractApiList(data));
    } catch (e: any) {
      setProcessingStatusList([]);
    } finally {
      setLoadingProcessingStatus(false);
    }
  };

  const handleSaveRowDetail = async () => {
    if (!selectedWorkflowRow) return;
    setSavingRowDetail(true);
    try {
      await quotationsApi.updateSubmissionReview(
        {
          SubmissionDetail: [
            {
              AssignmentId: selectedWorkflowRow.AssignmentId || selectedWorkflowRow.LocalId,
              WorkType: "quotation",
              ApprovalDecision: rowDetailDecision,
              WorkCat: "contracted_quantity",
              Qnty: rowDetailQnty,
              UnitPrice: rowDetailUnitPrice,
              Remarks: rowDetailRemarks,
            },
          ],
        },
        "update_detail_all_work_type"
      );
      message.success("Lưu quyết định thành công!");
      setIsRowDetailOpen(false);
      fetchWorkflowStatus(currentSubmissionId);
    } catch (e: any) {
      message.error(e.message || "Lưu thất bại.");
    } finally {
      setSavingRowDetail(false);
    }
  };

  return {
    submissions,
    setSubmissions,
    loadingSubmissions,
    fetchSubmissionsForContract,
    isItemModalOpen,
    setIsItemModalOpen,
    editingSubmissionItem,
    itemForm,
    submittingItem,
    availableItems,
    loadingItems,
    fetchAvailableItems,
    handleSearchItem,
    watchedTaxRate,
    rawItemTotal,
    taxItemTotal,
    grandItemTotal,
    handleOpenAddItem,
    handleOpenEditItem,
    handleCreateSubmission,
    handleDeleteSubmission,
    isImportModalOpen,
    importFileList,
    setImportFileList,
    previewing,
    revalidating,
    importing,
    previewResult,
    setPreviewResult,
    handleOpenImportModal,
    handleCloseImportModal,
    handlePreviewExcel,
    handleRevalidateImport,
    handleExecuteImport,
    isWorkflowDrawerOpen,
    setIsWorkflowDrawerOpen,
    workflowData,
    loadingWorkflow,
    currentSubmissionId,
    selectedWorkflowRow,
    isRowDetailOpen,
    setIsRowDetailOpen,
    processingStatusList,
    loadingProcessingStatus,
    rowDetailDecision,
    setRowDetailDecision,
    rowDetailQnty,
    setRowDetailQnty,
    rowDetailUnitPrice,
    setRowDetailUnitPrice,
    rowDetailRemarks,
    setRowDetailRemarks,
    savingRowDetail,
    fetchWorkflowStatus,
    openRowDetail,
    handleSaveRowDetail,
  };
}
