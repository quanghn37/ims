"use client";

import { useMemo, useEffect } from "react";
import { Button } from "antd";
import { AppstoreOutlined } from "@ant-design/icons";
import BaseLovModal from "@/components/lov/BaseLovModal";
import { useTranslation } from "@/locales/LanguageContext";

interface ItemLovModalProps {
  open: boolean;
  onClose: () => void;
  itemList: any[];
  loadingItems: boolean;
  itemSearchInput: string;
  setItemSearchInput: (v: string) => void;
  onSearchItems: (keyword: string) => void;
  onSelectItem: (record: any) => void;
  zIndex?: number;
}

export default function ItemLovModal({
  open,
  onClose,
  itemList,
  loadingItems,
  itemSearchInput,
  setItemSearchInput,
  onSearchItems,
  onSelectItem,
  zIndex = 1300,
}: ItemLovModalProps) {
  const { t } = useTranslation();

  // Luôn luôn gọi API lấy danh sách vật tư khi mở popup
  useEffect(() => {
    if (open) {
      setItemSearchInput("");
      onSearchItems("");
    }
  }, [open, onSearchItems, setItemSearchInput]);

  const columns = useMemo(
    () => [
      {
        title: t.table.itemCode,
        key: "ItemCode",
        width: 155,
        render: (_: any, r: any) => {
          const code =
            r.ItemCode || r.SystemCode || r.Code || (r.MaterialId ? String(r.MaterialId) : "");
          return (
            <span
              style={{
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                fontSize: 12.5,
                color: code ? "#1e293b" : "#94A3B8",
              }}
            >
              {code || "---"}
            </span>
          );
        },
      },
      {
        title: t.lov.colItemName,
        key: "ItemName",
        render: (_: any, r: any) => {
          const name = r.ItemName || r.Description || "---";
          return (
            <div style={{ color: "#123443", fontWeight: 400, fontSize: 12.5, wordBreak: "break-word" }}>
              {name}
            </div>
          );
        },
      },
      {
        title: t.lov.colUnit,
        dataIndex: "Unit",
        key: "Unit",
        width: 90,
        align: "center" as const,
        render: (val: any) => <span style={{ color: "#123443", fontSize: 13 }}>{val || "Cái"}</span>,
      },
      {
        title: t.lov.colAction,
        key: "action",
        width: 90,
        align: "center" as const,
        render: (_: any, record: any) => (
          <Button
            type="primary"
            size="small"
            style={{
              background: "#008f89",
              borderColor: "#008f89",
              borderRadius: 6,
              fontSize: 12,
              fontWeight: 500,
            }}
            onClick={() => onSelectItem(record)}
          >
            {t.lov.select}
          </Button>
        ),
      },
    ],
    [onSelectItem, t]
  );

  return (
    <BaseLovModal
      open={open}
      onClose={onClose}
      title={t.lov.itemTitle}
      icon={<AppstoreOutlined style={{ color: "#008f89", fontSize: 18 }} />}
      searchPlaceholder={t.lov.itemSearchPlaceholder}
      searchInput={itemSearchInput}
      setSearchInput={setItemSearchInput}
      onSearch={onSearchItems}
      onSelectRow={onSelectItem}
      dataSource={itemList}
      loading={loadingItems}
      columns={columns}
      width={860}
      primaryColor="#008f89"
      zIndex={zIndex}
      rowKey={(r) => r.MaterialId ?? r.ItemId ?? r.Id ?? r.ItemCode ?? JSON.stringify(r)}
    />
  );
}
