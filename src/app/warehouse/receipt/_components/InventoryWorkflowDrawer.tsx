"use client";

import { useState, useEffect, useCallback } from "react";
import { Drawer, App } from "antd";
import { IconRoute } from "@tabler/icons-react";
import InventoryWorkflowRowDetailDrawer from "./InventoryWorkflowRowDetailDrawer";
import { StockItemDetail } from "../../types";
import { warehouseApi } from "../../api";
import { extractApiList } from "@/lib/api-client";
import { useTranslation } from "@/locales/LanguageContext";
import WorkflowRaciTable from "@/components/common/WorkflowRaciTable";

interface InventoryWorkflowDrawerProps {
  open: boolean;
  onClose: () => void;
  itemDetail?: StockItemDetail | any | null;
  displayMode?: string;
  onWorkflowUpdated?: () => void;
}

export default function InventoryWorkflowDrawer({
  open,
  onClose,
  itemDetail,
  displayMode = "Receipt",
  onWorkflowUpdated,
}: InventoryWorkflowDrawerProps) {
  const { message } = App.useApp();
  const [workflowData, setWorkflowData] = useState<any[]>([]);
  const [loadingWorkflow, setLoadingWorkflow] = useState(false);

  // State cho row detail modal
  const [isRowDetailOpen, setIsRowDetailOpen] = useState(false);
  const [selectedWorkflowRow, setSelectedWorkflowRow] = useState<any>(null);
  const [processingStatusList, setProcessingStatusList] = useState<any[]>([]);
  const [loadingProcessingStatus, setLoadingProcessingStatus] = useState(false);
  const [rowDetailDecision, setRowDetailDecision] = useState<string>("");
  const [rowDetailQnty, setRowDetailQnty] = useState<number>(0);
  const [rowDetailUnitPrice, setRowDetailUnitPrice] = useState<number>(0);
  const [rowDetailRemarks, setRowDetailRemarks] = useState<string>("");
  const [savingRowDetail, setSavingRowDetail] = useState(false);

  const subId = itemDetail?.SubmissionId ?? itemDetail?.LocalId;

  const fetchWorkflowStatus = useCallback(async () => {
    if (!subId) {
      setWorkflowData([]);
      return;
    }
    setLoadingWorkflow(true);
    try {
      const data = await warehouseApi.getInventorySubmissionStatus({
        DisplayMode: displayMode,
        SubmissionId: Number(subId),
        PageNum: 1,
        PageSize: 20,
      });
      setWorkflowData(extractApiList(data));
    } catch (e: any) {
      console.warn("Lỗi tải trạng thái quy trình duyệt:", e instanceof Error ? e.message : e);
      message.error(e?.message || "Không thể tải quy trình duyệt chi tiết.");
      setWorkflowData([]);
    } finally {
      setLoadingWorkflow(false);
    }
  }, [subId, displayMode, message]);

  useEffect(() => {
    if (open && subId) {
      fetchWorkflowStatus();
    } else {
      setWorkflowData([]);
      setIsRowDetailOpen(false);
    }
  }, [open, subId, fetchWorkflowStatus]);

  const openRowDetail = async (record: any) => {
    setSelectedWorkflowRow(record);
    setRowDetailQnty(Number(record.Qnty ?? itemDetail?.Qnty ?? 0));
    setRowDetailUnitPrice(Number(record.UnitPrice ?? itemDetail?.UnitPrice ?? 0));
    setRowDetailRemarks(record.Remarks || "");
    setRowDetailDecision(record.ApprovalStatus || "");
    setIsRowDetailOpen(true);
    setLoadingProcessingStatus(true);

    try {
      const data = await warehouseApi.getProcessingStatuses({
        DisplayMode: "official_with_role",
        Language: language || "vi",
        WSId: "",
      });
      setProcessingStatusList(extractApiList(data));
    } catch {
      setProcessingStatusList([]);
    } finally {
      setLoadingProcessingStatus(false);
    }
  };

  const handleSaveRowDetail = async () => {
    if (!selectedWorkflowRow) return;
    if (!String(rowDetailDecision || "").trim()) {
      message.warning(
        language === "en"
          ? "Please select an approval decision before saving!"
          : "Vui lòng chọn quyết định phê duyệt trước khi lưu!"
      );
      return;
    }
    const workType =
      displayMode === "Request"
        ? "Inventory_request"
        : displayMode === "Issue"
        ? "Inventory_issue"
        : "Inventory_receipt";
    setSavingRowDetail(true);
    try {
      await warehouseApi.updateSubmissionReview(
        {
          SubmissionDetail: [
            {
              AssignmentId: selectedWorkflowRow.AssignmentId || selectedWorkflowRow.LocalId,
              WorkType: workType,
              ApprovalDecision: rowDetailDecision,
              Qnty: rowDetailQnty,
              UnitPrice: rowDetailUnitPrice,
              Remarks: rowDetailRemarks,
            },
          ],
        },
        "update_detail_all_work_type"
      );
      message.success("Lưu quyết định duyệt thành công!");
      setIsRowDetailOpen(false);
      fetchWorkflowStatus();
      if (onWorkflowUpdated) {
        onWorkflowUpdated();
      }
    } catch (e: any) {
      console.warn("Lỗi lưu quyết định duyệt:", e instanceof Error ? e.message : e);
      message.error(e?.message || "Lưu quyết định duyệt thất bại!");
    } finally {
      setSavingRowDetail(false);
    }
  };

  const { t, language } = useTranslation();
  const numLocale = language === "en" ? "en-US" : "vi-VN";

  const workflowTitle =
    displayMode === "Request"
      ? (language === "en" ? "Material Request" : "Yêu cầu xuất kho")
      : displayMode === "Issue"
      ? (language === "en" ? "Stock Issue" : "Xuất kho")
      : (language === "en" ? "Stock Receipt" : "Nhập kho");

  const docTypeName =
    displayMode === "Request"
      ? (language === "en" ? "Material Requisition Note" : "Phiếu yêu cầu xuất vật tư")
      : displayMode === "Issue"
      ? (language === "en" ? "Stock Issue Note" : "Phiếu xuất kho vật tư")
      : (language === "en" ? "Stock Receipt Note" : "Phiếu nhập vật tư");

  return (
    <>
      <Drawer
        title={
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                background: "#dce5e6",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <IconRoute size={20} strokeWidth={1.8} style={{ color: "#008f89" }} />
            </div>
            <div>
              <div style={{ fontSize: 18, fontWeight: 700, color: "#008f89", lineHeight: "24px" }}>
                {language === "en"
                  ? `Approval Workflow (${workflowTitle})`
                  : `Quy trình phê duyệt ${workflowTitle}`}
              </div>
              <div style={{ fontSize: 12, color: "#718894", marginTop: 2 }}>
                Submission #{subId} · {docTypeName}
              </div>
            </div>
          </div>
        }
        placement="right"
        width="54vw"
        open={open}
        onClose={onClose}
        styles={{ body: { padding: "20px 24px", background: "#ffffff" } }}
      >
        {itemDetail && (
          <div style={{ marginBottom: 20 }}>
            <div
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: "#718894",
                letterSpacing: 0.5,
                marginBottom: 8,
                textTransform: "uppercase",
              }}
            >
              {displayMode === "Request"
                ? language === "en"
                  ? "REQUISITION INFO"
                  : "THÔNG TIN ĐỀ NGHỊ"
                : displayMode === "Issue"
                ? language === "en"
                  ? "STOCK ISSUE ITEM INFO"
                  : "THÔNG TIN VẬT TƯ XUẤT KHO"
                : language === "en"
                ? "STOCK RECEIPT ITEM INFO"
                : "THÔNG TIN VẬT TƯ NHẬP KHO"}
            </div>
            <div className="erp-summary-card">
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gap: 12,
                }}
              >
                {/* Ô 1: Mã vật tư */}
                <div className="erp-summary-box">
                  <span className="erp-summary-label">
                    {t("common.materialCode") || "Mã vật tư"}
                  </span>
                  <div className="erp-summary-value mono">
                    {itemDetail.SystemCode || itemDetail.itemCode || "---"}
                  </div>
                </div>

                {/* Ô 2: Tên vật tư */}
                <div className="erp-summary-box">
                  <span className="erp-summary-label">
                    {t("common.materialName") || "Tên vật tư"}
                  </span>
                  <div
                    className="erp-summary-value"
                    title={itemDetail.Description || itemDetail.itemName}
                  >
                    {itemDetail.Description || itemDetail.itemName || "---"}
                  </div>
                </div>

                {/* Ô 3: ĐVT */}
                <div className="erp-summary-box">
                  <span className="erp-summary-label">
                    {t("common.unit") || "ĐVT"}
                  </span>
                  <div className="erp-summary-value">
                    {itemDetail.Unit || itemDetail.unit || "---"}
                  </div>
                </div>

                {/* Ô 4, 5, 6: Phân chia theo displayMode */}
                {displayMode === "Request" ? (
                  <>
                    {/* Ô 4: OrgName */}
                    <div className="erp-summary-box">
                      <span className="erp-summary-label">OrgName</span>
                      <div
                        className="erp-summary-value"
                        title={
                          itemDetail.Orgcode && itemDetail.OrgName
                            ? `${itemDetail.Orgcode} - ${itemDetail.OrgName}`
                            : itemDetail.OrgName || itemDetail.orgName || itemDetail.Orgcode || itemDetail.orgCode || ""
                        }
                      >
                        {itemDetail.OrgName || itemDetail.orgName || itemDetail.Orgcode || itemDetail.orgCode || "---"}
                      </div>
                    </div>

                    {/* Ô 5: Số lượng đề nghị */}
                    <div className="erp-summary-box">
                      <span className="erp-summary-label">
                        {language === "en" ? "Requested Qty" : "Số lượng đề nghị"}
                      </span>
                      <div className="erp-summary-value">
                        {Number(itemDetail.requestedQty ?? itemDetail.Qnty ?? itemDetail.actualQty ?? 0).toLocaleString(numLocale)}
                      </div>
                    </div>

                    {/* Ô 6: Số lượng duyệt */}
                    <div className="erp-summary-box">
                      <span className="erp-summary-label">
                        {t("workflow.approvedQty") || "Số lượng duyệt"}
                      </span>
                      <div className="erp-summary-value amount">
                        {Number(itemDetail.approvedQty ?? itemDetail.ApprovedQty ?? 0).toLocaleString(numLocale)}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Ô 4: Số lượng nhập / xuất */}
                    <div className="erp-summary-box">
                      <span className="erp-summary-label">
                        {displayMode === "Issue"
                          ? language === "en"
                            ? "Issue Qty"
                            : "Số lượng xuất"
                          : language === "en"
                          ? "Receipt Qty"
                          : "Số lượng nhập"}
                      </span>
                      <div className="erp-summary-value">
                        {Number(itemDetail.Qnty ?? itemDetail.actualQty ?? 0).toLocaleString(numLocale)}
                      </div>
                    </div>

                    {/* Ô 5: Đơn giá nhập / xuất */}
                    <div className="erp-summary-box">
                      <span className="erp-summary-label">
                        {displayMode === "Issue"
                          ? language === "en"
                            ? "Issue Unit Price"
                            : "Đơn giá xuất"
                          : language === "en"
                          ? "Receipt Unit Price"
                          : "Đơn giá nhập"}
                      </span>
                      <div className="erp-summary-value">
                        {Number(itemDetail.UnitPrice ?? itemDetail.unitPrice ?? 0).toLocaleString(numLocale)}
                      </div>
                    </div>

                    {/* Ô 6: Thành tiền nhập / xuất */}
                    <div className="erp-summary-box">
                      <span className="erp-summary-label">
                        {displayMode === "Issue"
                          ? language === "en"
                            ? "Issue Amount"
                            : "Thành tiền xuất"
                          : language === "en"
                          ? "Receipt Amount"
                          : "Thành tiền nhập"}
                      </span>
                      <div className="erp-summary-value amount">
                        {Number(itemDetail.Amount ?? itemDetail.totalPrice ?? 0).toLocaleString(numLocale)}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* BẢNG CÁC BƯỚC PHÊ DUYỆT RACI DÙNG CHUNG */}
        <WorkflowRaciTable
          dataSource={workflowData}
          loading={loadingWorkflow}
          onRefresh={fetchWorkflowStatus}
          onOpenRowDetail={openRowDetail}
        />
      </Drawer>

      <InventoryWorkflowRowDetailDrawer
        open={isRowDetailOpen}
        onClose={() => setIsRowDetailOpen(false)}
        selectedWorkflowRow={selectedWorkflowRow}
        processingStatusList={processingStatusList}
        loadingProcessingStatus={loadingProcessingStatus}
        rowDetailDecision={rowDetailDecision}
        setRowDetailDecision={setRowDetailDecision}
        rowDetailQnty={rowDetailQnty}
        setRowDetailQnty={setRowDetailQnty}
        rowDetailUnitPrice={rowDetailUnitPrice}
        setRowDetailUnitPrice={setRowDetailUnitPrice}
        rowDetailRemarks={rowDetailRemarks}
        setRowDetailRemarks={setRowDetailRemarks}
        savingRowDetail={savingRowDetail}
        onSave={handleSaveRowDetail}
        displayMode={displayMode}
      />
    </>
  );
}
