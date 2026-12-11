import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Checkbox } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useIsPhone } from '@/hooks/useMediaQuery';
import { useUrlParam } from '@/hooks/useUrlState';
import { cn } from '@/utils/cn';

export interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T, unknown>[];
  getRowId: (row: T) => string;
  loading?: boolean;
  empty?: ReactNode;
  pageSize?: number;
  /** Sync page number with ?page= so Back and shared links work. */
  urlPaging?: boolean;
  selectable?: boolean;
  selection?: string[];
  onSelectionChange?: (ids: string[]) => void;
  onRowClick?: (row: T) => void;
  /** Phone layout: render each row as a card. */
  mobileCard?: (row: T) => ReactNode;
  initialSort?: SortingState;
  caption: string;
}

export function DataTable<T>({
  data,
  columns,
  getRowId,
  loading,
  empty,
  pageSize = 10,
  urlPaging = true,
  selectable,
  selection,
  onSelectionChange,
  onRowClick,
  mobileCard,
  initialSort = [],
  caption,
}: DataTableProps<T>) {
  const isPhone = useIsPhone();
  const [sorting, setSorting] = useState<SortingState>(initialSort);
  const [pageParam, setPageParam] = useUrlParam('page', '1');
  const [localPage, setLocalPage] = useState(0);
  const pageIndex = urlPaging ? Math.max(0, Number(pageParam) - 1 || 0) : localPage;
  const rowSelection: RowSelectionState = useMemo(() => Object.fromEntries((selection ?? []).map((id) => [id, true])), [selection]);

  const cols = useMemo<ColumnDef<T, unknown>[]>(() => {
    if (!selectable) return columns;
    return [
      {
        id: '__select',
        enableSorting: false,
        header: ({ table }) => (
          <Checkbox
            aria-label="Select all rows on this page"
            checked={table.getIsAllPageRowsSelected() ? true : table.getIsSomePageRowsSelected() ? 'indeterminate' : false}
            onCheckedChange={(v) => table.toggleAllPageRowsSelected(v)}
          />
        ),
        cell: ({ row }) => (
          <span onClick={(e) => e.stopPropagation()}>
            <Checkbox aria-label="Select row" checked={row.getIsSelected()} onCheckedChange={(v) => row.toggleSelected(v)} />
          </span>
        ),
        size: 40,
      },
      ...columns,
    ];
  }, [columns, selectable]);

  const table = useReactTable({
    data,
    columns: cols,
    getRowId: (r) => getRowId(r),
    state: { sorting, pagination: { pageIndex, pageSize }, rowSelection },
    onSortingChange: setSorting,
    onRowSelectionChange: (updater) => {
      const next = typeof updater === 'function' ? updater(rowSelection) : updater;
      onSelectionChange?.(Object.keys(next).filter((k) => next[k]));
    },
    onPaginationChange: (updater) => {
      const next = typeof updater === 'function' ? updater({ pageIndex, pageSize }) : updater;
      if (urlPaging) setPageParam(String(next.pageIndex + 1));
      else setLocalPage(next.pageIndex);
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    enableRowSelection: !!selectable,
    autoResetPageIndex: false,
  });

  const pageCount = table.getPageCount();
  // If filters shrink the data, clamp the page.
  useEffect(() => {
    if (!loading && pageCount > 0 && pageIndex > pageCount - 1) {
      if (urlPaging) setPageParam(String(pageCount));
      else setLocalPage(pageCount - 1);
    }
  }, [loading, pageCount, pageIndex, urlPaging, setPageParam]);

  if (loading) {
    return (
      <div className="space-y-2 p-4" role="status" aria-label="Loading">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    );
  }
  if (data.length === 0) return <>{empty}</>;

  const rows = table.getRowModel().rows;
  const from = pageIndex * pageSize + 1;
  const to = Math.min(data.length, from + pageSize - 1);

  return (
    <div>
      {isPhone && mobileCard ? (
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className={cn('px-4 py-3', onRowClick && 'cursor-pointer active:bg-bg')} onClick={() => onRowClick?.(r.original)}>
              {selectable && (
                <span className="float-right" onClick={(e) => e.stopPropagation()}>
                  <Checkbox aria-label="Select row" checked={r.getIsSelected()} onCheckedChange={(v) => r.toggleSelected(v)} />
                </span>
              )}
              {mobileCard(r.original)}
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <caption className="sr-only">{caption}</caption>
            <thead>
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id} className="border-b border-line bg-[#F8FAFD]">
                  {hg.headers.map((h) => {
                    const sortable = h.column.getCanSort();
                    const dir = h.column.getIsSorted();
                    return (
                      <th
                        key={h.id}
                        scope="col"
                        aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined}
                        className="whitespace-nowrap px-4 py-3 text-[11.5px] font-semibold uppercase tracking-wide text-muted"
                        style={{ width: h.getSize() !== 150 ? h.getSize() : undefined }}
                      >
                        {h.isPlaceholder ? null : sortable ? (
                          <button
                            type="button"
                            onClick={h.column.getToggleSortingHandler()}
                            className="inline-flex items-center gap-1 uppercase hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            {flexRender(h.column.columnDef.header, h.getContext())}
                            {dir === 'asc' ? <ArrowUp className="size-3.5" /> : dir === 'desc' ? <ArrowDown className="size-3.5" /> : <ChevronsUpDown className="size-3.5 opacity-50" />}
                          </button>
                        ) : (
                          flexRender(h.column.columnDef.header, h.getContext())
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => onRowClick?.(r.original)}
                  className={cn('border-b border-line last:border-0', onRowClick && 'cursor-pointer hover:bg-[#FAFBFE]', r.getIsSelected() && 'bg-primary-soft/50')}
                >
                  {r.getVisibleCells().map((c) => (
                    <td key={c.id} className="px-4 py-3 align-middle text-ink">
                      {flexRender(c.column.columnDef.cell, c.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(pageCount > 1 || data.length > pageSize) && (
        <nav className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-[13px] text-muted" aria-label="Pagination">
          <span>
            Showing {from}–{to} of {data.length}
          </span>
          <div className="flex items-center gap-1">
            <Button size="icon-sm" variant="subtle" aria-label="Previous page" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>
              <ChevronLeft />
            </Button>
            {Array.from({ length: pageCount }, (_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Page ${i + 1}`}
                aria-current={i === pageIndex ? 'page' : undefined}
                onClick={() => table.setPageIndex(i)}
                className={cn(
                  'h-8 min-w-8 rounded-[8px] px-2 text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  i === pageIndex ? 'bg-primary text-white' : 'text-ink hover:bg-neutral-soft',
                )}
              >
                {i + 1}
              </button>
            ))}
            <Button size="icon-sm" variant="subtle" aria-label="Next page" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>
              <ChevronRight />
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}

export function FilterBar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:flex-wrap sm:items-center', className)}>{children}</div>;
}
