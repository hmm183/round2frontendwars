import { useMemo, useRef, useState } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  type ColumnDef,
  type SortingState,
  flexRender,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ChevronUp, ChevronDown } from 'lucide-react';

interface VirtualTableProps<T> {
  data: T[];
  columns: ColumnDef<T, unknown>[];
  onRowClick?: (row: T) => void;
  selectedId?: string;
  getRowId?: (row: T) => string;
  estimatedRowSize?: number;
  className?: string;
  emptyMessage?: string;
  /** Background class for the sticky header — must be opaque or rows will show through it while scrolling. */
  headerClassName?: string;
  /** Pin the first column while scrolling horizontally. Useful on mobile where all columns don't fit. */
  stickyFirstColumn?: boolean;
}

export function VirtualTable<T>({
  data,
  columns,
  onRowClick,
  selectedId,
  getRowId,
  estimatedRowSize = 40,
  className = '',
  emptyMessage = 'No data available',
  headerClassName = 'bg-background',
  stickyFirstColumn = false,
}: VirtualTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const parentRef = useRef<HTMLDivElement>(null);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId,
  });

  const { rows } = table.getRowModel();
  const headers = table.getHeaderGroups()[0]?.headers ?? [];

  // Single source of truth for column widths, applied identically to the header row
  // and every body row via the same `grid-template-columns`. This is the actual fix:
  // a real <table> loses its column-width computation for any row that has
  // `position: absolute` (required for virtualization) — the row gets "blockified"
  // and its cells collapse to content width, independent of the header. CSS Grid has
  // no such split: every row is just a div using the exact same column tracks.
  const gridTemplateColumns = useMemo(
    () => headers.map(h => `${h.getSize()}px`).join(' '),
    [headers]
  );
  const totalWidth = useMemo(
    () => headers.reduce((sum, h) => sum + h.getSize(), 0),
    [headers]
  );

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => estimatedRowSize,
    overscan: 5,
  });

  const virtualItems = rowVirtualizer.getVirtualItems();
  const totalSize = rowVirtualizer.getTotalSize();

  const stickyColClass = (colIndex: number) =>
    stickyFirstColumn && colIndex === 0 ? 'sticky left-0 z-20' : '';

  return (
    <div className={`flex flex-col overflow-hidden ${className}`}>
      {/* Single scroll container for both axes. Sticky header pins vertically but
          travels with horizontal scroll since it's inside the same scroller as the
          body — no more header/body desync on narrow screens. */}
      <div
        ref={parentRef}
        role="table"
        aria-label="Data table"
        className="flex-1 overflow-auto overscroll-x-contain"
      >
        <div style={{ minWidth: totalWidth }}>
          {/* Header */}
          <div role="rowgroup" className="sticky top-0 z-10">
            <div
              role="row"
              className={`grid border-b border-border ${headerClassName}`}
              style={{ gridTemplateColumns }}
            >
              {headers.map((header, i) => (
                <div
                  key={header.id}
                  role="columnheader"
                  className={`px-3 py-2 text-left font-semibold text-slate-500 uppercase tracking-wider select-none ${headerClassName} ${stickyColClass(i)}`}
                >
                  {header.isPlaceholder ? null : (
                    <div
                      className={`flex items-center gap-1 ${header.column.getCanSort() ? 'cursor-pointer hover:text-slate-300' : ''}`}
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {header.column.getIsSorted() === 'asc' && <ChevronUp size={10} />}
                      {header.column.getIsSorted() === 'desc' && <ChevronDown size={10} />}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Body */}
          {rows.length === 0 ? (
            <div className="flex items-center justify-center h-32 text-sm text-slate-500">
              {emptyMessage}
            </div>
          ) : (
            <div role="rowgroup" style={{ height: totalSize, position: 'relative' }}>
              {virtualItems.map(virtualRow => {
                const row = rows[virtualRow.index];
                const rowId = getRowId ? getRowId(row.original) : String(virtualRow.index);
                const isSelected = selectedId === rowId;
                return (
                  <div
                    key={row.id}
                    role="row"
                    data-index={virtualRow.index}
                    ref={rowVirtualizer.measureElement}
                    className={`grid border-b border-border/50 transition-colors duration-100 ${
                      onRowClick ? 'cursor-pointer' : ''
                    } ${
                      isSelected
                        ? 'bg-blue-500/10 border-l-2 border-l-blue-500'
                        : 'hover:bg-surface-2'
                    }`}
                    style={{
                      gridTemplateColumns,
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      transform: `translateY(${virtualRow.start}px)`,
                      willChange: 'transform',
                    }}
                    onClick={() => onRowClick?.(row.original)}
                  >
                    {row.getVisibleCells().map((cell, i) => (
                      <div
                        key={cell.id}
                        role="cell"
                        className={`px-3 py-2 flex items-center overflow-hidden text-ellipsis whitespace-nowrap ${stickyColClass(i)} ${
                          stickyFirstColumn && i === 0
                            ? isSelected
                              ? 'bg-blue-500/10'
                              : headerClassName
                            : ''
                        }`}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
