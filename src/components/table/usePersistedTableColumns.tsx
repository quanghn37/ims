"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import type { ColumnsType, ColumnType } from "antd/es/table";
import { App } from "antd";
import ColumnSettingsPopover, { ColumnSettingItem } from "./ColumnSettingsPopover";
import { writeLocalStorageJson } from "@/lib/table-utils";

interface UsePersistedTableColumnsProps<T> {
  tableKey: string;
  columns: (ColumnType<T> & { cannotHide?: boolean })[];
  actionColumnKey?: string;
  allowPinning?: boolean;
  minColumnWidth?: number;
  defaultScrollX?: number;
}

type PersistedColumnConfig = {
  key: string;
  visible: boolean;
  fixed?: boolean | "left" | "right" | null;
};

export function usePersistedTableColumns<T extends Record<string, any>>({
  tableKey,
  columns: initialColumns,
  actionColumnKey = "action",
  allowPinning = false,
  minColumnWidth = 60,
  defaultScrollX = 1200,
}: UsePersistedTableColumnsProps<T>) {
  const { message } = App.useApp();
  const configStorageKey = `${tableKey}_columns_config_v1`;
  const widthsStorageKey = `${tableKey}_columns_widths_v1`;
  // Lưu cả vào khóa gốc không có hậu tố _vX để khi nâng phiên bản cột (vd _v2 -> _v4) độ rộng người dùng đã kéo không bị mất
  const baseTableKey = useMemo(() => tableKey.replace(/_v\d+$/, ""), [tableKey]);
  const baseWidthsStorageKey = `${baseTableKey}_columns_widths_v1`;

  // Trích xuất cấu hình mặc định ban đầu từ initialColumns (loại trừ _spacer)
  const defaultConfigs: ColumnSettingItem[] = useMemo(() => {
    return initialColumns
      .filter((col) => col.key !== "_spacer")
      .map((col, idx) => {
        const key = String(col.key ?? col.dataIndex ?? `col_${idx}`);
        let titleStr = "Cột";
        if (typeof col.title === "string" && col.title.trim() !== "") {
          titleStr = col.title;
        } else if (typeof col.title === "number") {
          titleStr = String(col.title);
        } else if (key === "stt") {
          titleStr = "STT";
        } else if (key === actionColumnKey) {
          titleStr = "Thao tác";
        }

        return {
          key,
          title: titleStr,
          visible: true,
          cannotHide: Boolean(col.cannotHide || key === actionColumnKey),
          cannotPin: key === actionColumnKey,
          fixed: col.fixed,
        };
      });
  }, [initialColumns, actionColumnKey]);

  const mergeSavedConfigs = useCallback(
    (savedConfigs: PersistedColumnConfig[], defaults: ColumnSettingItem[]) => {
      const reordered: ColumnSettingItem[] = [];

      savedConfigs.forEach((sc) => {
        const found = defaults.find((d) => d.key === sc.key);
        if (found) {
          const hasSavedPin = Object.prototype.hasOwnProperty.call(sc, "fixed");
          reordered.push({
            ...found,
            visible: found.cannotHide ? true : Boolean(sc.visible),
            fixed: hasSavedPin
              ? sc.fixed === null || sc.fixed === false
                ? undefined
                : sc.fixed
              : found.fixed,
          });
        }
      });

      // Bổ sung các cột mới nếu defaultConfigs có mà trong cache chưa có (chèn trước cột action nếu có)
      defaults.forEach((d) => {
        if (!reordered.some((r) => r.key === d.key)) {
          const actionIdx = reordered.findIndex((r) => r.key === actionColumnKey);
          if (actionIdx !== -1 && d.key !== actionColumnKey) {
            reordered.splice(actionIdx, 0, d);
          } else {
            reordered.push(d);
          }
        }
      });

      return reordered;
    },
    [actionColumnKey]
  );

  const readSavedWidths = useCallback((): Record<string, number> => {
    if (typeof window === "undefined") return {};
    try {
      const merged: Record<string, number> = {};
      // Đọc từ các phiên bản cũ (_v1.._v9) và khóa gốc để kế thừa độ rộng cột đã resize
      for (let v = 1; v <= 9; v++) {
        const legacyStr = localStorage.getItem(`${baseTableKey}_v${v}_columns_widths_v1`);
        if (legacyStr) {
          Object.assign(merged, JSON.parse(legacyStr));
        }
      }
      const baseStr = localStorage.getItem(baseWidthsStorageKey);
      if (baseStr) {
        Object.assign(merged, JSON.parse(baseStr));
      }
      const currentStr = localStorage.getItem(widthsStorageKey);
      if (currentStr) {
        Object.assign(merged, JSON.parse(currentStr));
      }
      return merged;
    } catch (e) {
      console.warn(`[${tableKey}] Lỗi đọc độ rộng cột từ localStorage:`, (e as { message?: unknown })?.message || e);
      return {};
    }
  }, [baseTableKey, baseWidthsStorageKey, widthsStorageKey, tableKey]);

  const [columnConfigs, setColumnConfigs] = useState<ColumnSettingItem[]>(() => {
    if (typeof window === "undefined") return defaultConfigs;
    try {
      const savedConfigStr = localStorage.getItem(configStorageKey);
      if (savedConfigStr) {
        const savedConfigs: PersistedColumnConfig[] = JSON.parse(savedConfigStr);
        return mergeSavedConfigs(savedConfigs, defaultConfigs);
      }
    } catch (e) {
      console.warn(`[${tableKey}] Lỗi đọc cấu hình cột khi khởi tạo:`, (e as { message?: unknown })?.message || e);
    }
    return defaultConfigs;
  });

  const [columnWidths, setColumnWidths] = useState<Record<string, number>>(() => readSavedWidths());
  const widthsRef = useRef<Record<string, number>>(columnWidths);

  useEffect(() => {
    widthsRef.current = columnWidths;
  }, [columnWidths]);

  // 1. Đồng bộ cấu hình từ localStorage khi tableKey hoặc defaultConfigs thay đổi
  useEffect(() => {
    try {
      const savedConfigStr = localStorage.getItem(configStorageKey);
      if (savedConfigStr) {
        const savedConfigs: PersistedColumnConfig[] = JSON.parse(savedConfigStr);
        setColumnConfigs(mergeSavedConfigs(savedConfigs, defaultConfigs));
      } else {
        setColumnConfigs(defaultConfigs);
      }

      const loadedWidths = readSavedWidths();
      widthsRef.current = loadedWidths;
      setColumnWidths(loadedWidths);
    } catch (e) {
      console.warn(`[${tableKey}] Lỗi đọc cấu hình cột từ localStorage:`, (e as { message?: unknown })?.message || e);
    }
  }, [configStorageKey, defaultConfigs, mergeSavedConfigs, readSavedWidths, tableKey]);

  // 2. Lưu cấu hình vào localStorage
  const saveColumnConfigs = useCallback(
    (nextConfigs: ColumnSettingItem[]) => {
      setColumnConfigs(nextConfigs);
      const toSave = allowPinning
        ? nextConfigs.map(({ key, visible, fixed }) => ({
            key,
            visible,
            fixed: fixed ?? null,
          }))
        : nextConfigs.map(({ key, visible }) => ({ key, visible }));
      writeLocalStorageJson(configStorageKey, toSave);
    },
    [allowPinning, configStorageKey]
  );

  const handleToggleColumnVisibility = useCallback(
    (key: string) => {
      const next = columnConfigs.map((c) =>
        c.key === key && !c.cannotHide ? { ...c, visible: !c.visible } : c
      );
      saveColumnConfigs(next);
    },
    [columnConfigs, saveColumnConfigs]
  );

  const handleTogglePin = useCallback(
    (key: string) => {
      if (!allowPinning) return;
      const currentIndex = columnConfigs.findIndex((column) => column.key === key);
      if (currentIndex === -1 || columnConfigs[currentIndex].cannotPin) return;

      const next = [...columnConfigs];
      const [column] = next.splice(currentIndex, 1);
      const isPinned = column.fixed === "left" || column.fixed === true;
      column.fixed = isPinned ? undefined : "left";

      const firstUnpinnedIndex = next.findIndex(
        (item) => item.key === actionColumnKey || (item.fixed !== "left" && item.fixed !== true)
      );
      next.splice(firstUnpinnedIndex === -1 ? next.length : firstUnpinnedIndex, 0, column);
      saveColumnConfigs(next);
    },
    [allowPinning, actionColumnKey, columnConfigs, saveColumnConfigs]
  );

  const handleMoveColumnUp = useCallback(
    (index: number) => {
      if (index <= 0) return;
      if (allowPinning) {
        const current = columnConfigs[index];
        const previous = columnConfigs[index - 1];
        if (
          current.key === actionColumnKey ||
          previous.key === actionColumnKey ||
          (current.fixed === "left" || current.fixed === true) !==
            (previous.fixed === "left" || previous.fixed === true)
        ) {
          return;
        }
      }
      const next = [...columnConfigs];
      const temp = next[index - 1];
      next[index - 1] = next[index];
      next[index] = temp;
      saveColumnConfigs(next);
    },
    [allowPinning, actionColumnKey, columnConfigs, saveColumnConfigs]
  );

  const handleMoveColumnDown = useCallback(
    (index: number) => {
      if (index >= columnConfigs.length - 1) return;
      if (allowPinning) {
        const current = columnConfigs[index];
        const following = columnConfigs[index + 1];
        if (
          current.key === actionColumnKey ||
          following.key === actionColumnKey ||
          (current.fixed === "left" || current.fixed === true) !==
            (following.fixed === "left" || following.fixed === true)
        ) {
          return;
        }
      }
      const next = [...columnConfigs];
      const temp = next[index + 1];
      next[index + 1] = next[index];
      next[index] = temp;
      saveColumnConfigs(next);
    },
    [allowPinning, actionColumnKey, columnConfigs, saveColumnConfigs]
  );

  const handleResetColumns = useCallback(() => {
    setColumnConfigs(defaultConfigs);
    widthsRef.current = {};
    setColumnWidths({});
    try {
      localStorage.removeItem(configStorageKey);
      localStorage.removeItem(widthsStorageKey);
      localStorage.removeItem(baseWidthsStorageKey);
      for (let v = 1; v <= 9; v++) {
        localStorage.removeItem(`${baseTableKey}_v${v}_columns_widths_v1`);
      }
      message.success("Đã khôi phục thứ tự và kích thước cột mặc định!");
    } catch (e) {
      console.warn(`[${tableKey}] Lỗi reset cột:`, (e as { message?: unknown })?.message || e);
    }
  }, [defaultConfigs, configStorageKey, widthsStorageKey, baseWidthsStorageKey, baseTableKey, tableKey, message]);

  const handleShowAllColumns = useCallback(() => {
    const next = columnConfigs.map((c) => ({ ...c, visible: true }));
    saveColumnConfigs(next);
  }, [columnConfigs, saveColumnConfigs]);

  const handleResizeColumn = useCallback(
    (columnKey: string) => (_: any, { size }: { size: { width: number } }) => {
      if (!size || typeof size.width !== "number" || isNaN(size.width)) return;
      const nextWidth = Math.round(Math.max(size.width, minColumnWidth));
      const next = { ...widthsRef.current, [columnKey]: nextWidth };
      widthsRef.current = next;
      writeLocalStorageJson(widthsStorageKey, next);
      writeLocalStorageJson(baseWidthsStorageKey, next);
      setColumnWidths(next);
    },
    [widthsStorageKey, baseWidthsStorageKey, minColumnWidth]
  );

  // 3. Tạo Map định nghĩa cột gốc để tra cứu
  const initialColumnsMap = useMemo(() => {
    const map = new Map<string, ColumnType<T>>();
    initialColumns.forEach((col, idx) => {
      const key = String(col.key ?? col.dataIndex ?? `col_${idx}`);
      map.set(key, col);
    });
    return map;
  }, [initialColumns]);

  // 4. Sinh mảng tableColumns đã xử lý thứ tự, ẩn hiện, resize và nhúng icon ⚙️ vào cột Thao tác
  const tableColumns = useMemo(() => {
    const cols = columnConfigs
      .filter((cfg) => cfg.visible)
      .map((cfg) => {
        const colDef = initialColumnsMap.get(cfg.key);
        if (!colDef) return null;

        const currentWidth = columnWidths[cfg.key] ?? colDef.width;
        const isActionCol = cfg.key === actionColumnKey;

        // Cột thao tác chỉ hiển thị icon cài đặt, không kèm nhãn.
        let finalTitle = colDef.title;
        if (isActionCol) {
          finalTitle = (
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "100%",
                userSelect: "none",
              }}
            >
              <ColumnSettingsPopover
                compact
                columnConfigs={columnConfigs}
                onToggleVisibility={handleToggleColumnVisibility}
                onTogglePin={allowPinning ? handleTogglePin : undefined}
                onMoveUp={handleMoveColumnUp}
                onMoveDown={handleMoveColumnDown}
                onReset={handleResetColumns}
                onShowAll={handleShowAllColumns}
              />
            </div>
          );
        }

        // Tự động gán ellipsis và bọc title tooltip gốc cho tất cả các cột dữ liệu (trừ action và spacer)
        const isSpacer = cfg.key === "_spacer";
        const originalRender = colDef.render;
        const enhancedRender = (isActionCol || isSpacer)
          ? originalRender
          : (text: any, record: any, idx: number) => {
              const content = originalRender ? originalRender(text, record, idx) : text;
              if (content === null || content === undefined || content === "") return "---";
              if (typeof content === "object" && React.isValidElement(content)) {
                return content;
              }
              const textStr = String(content);
              return <span title={textStr}>{textStr}</span>;
            };

        return {
          ellipsis: isActionCol || isSpacer ? colDef.ellipsis : true,
          ...colDef,
          title: finalTitle,
          width: currentWidth,
          fixed: cfg.fixed === true ? "left" : cfg.fixed || undefined,
          render: enhancedRender,
          onHeaderCell: (column: any) => ({
            width: column.width,
            onResize: handleResizeColumn(cfg.key),
          }),
        };
      })
      .filter(Boolean) as ColumnsType<T>;

    // Chèn cột đệm _spacer trước cột action (nếu có định nghĩa _spacer trong initialColumns)
    const hasSpacer = initialColumns.some((c) => c.key === "_spacer");
    if (hasSpacer) {
      const actionIndex = cols.findIndex((c) => c.key === actionColumnKey);
      const spacerCol = {
        key: "_spacer",
        title: "",
        width: undefined,
        render: () => null,
      };
      if (actionIndex !== -1) {
        cols.splice(actionIndex, 0, spacerCol as any);
      } else {
        cols.push(spacerCol as any);
      }
    }

    return cols;
  }, [
    columnConfigs,
    initialColumns,
    initialColumnsMap,
    columnWidths,
    actionColumnKey,
    allowPinning,
    handleTogglePin,
    handleToggleColumnVisibility,
    handleMoveColumnUp,
    handleMoveColumnDown,
    handleResetColumns,
    handleShowAllColumns,
    handleResizeColumn,
  ]);

  const scrollX = useMemo(() => {
    const total = tableColumns.reduce((sum, c) => {
      if (c.key === "_spacer") return sum;
      return sum + (Number(c.width) || 120);
    }, 0);
    return total > 0 ? total : defaultScrollX;
  }, [tableColumns, defaultScrollX]);

  return {
    tableColumns,
    scrollX,
    columnConfigs,
    resetColumns: handleResetColumns,
  };
}

export default usePersistedTableColumns;
