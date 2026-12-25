import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { Button, EmptyState, Skeleton, cx } from './ui';

export const PAGE_SIZES = [10, 25, 50, 100];

/** Page numbers around the current page: 1 … 4 5 [6] 7 8 … 20 */
function pageNumbers(page, lastPage) {
  const pages = new Set([1, lastPage, page - 2, page - 1, page, page + 1, page + 2]);
  const list = [...pages].filter((n) => n >= 1 && n <= lastPage).sort((a, b) => a - b);

  return list.flatMap((n, index) => (index > 0 && n - list[index - 1] > 1 ? ['gap-' + n, n] : [n]));
}

/**
 * A table for long lists, with page size, numbered pages and a row count.
 * The server does the paging, so the table only shows one page at a time.
 *
 * columns: [{ key, header, render(row, index), className, headClassName }]
 */
export default function DataTable({
  columns,
  rows,
  loading,
  rowKey = 'id',
  onRowClick,
  page = 1,
  lastPage = 1,
  total = 0,
  perPage = 25,
  onPageChange,
  onPerPageChange,
  emptyIcon,
  emptyTitle = 'Nothing found',
  emptyText = 'Try changing the search or filters.',
}) {
  const from = total === 0 ? 0 : (page - 1) * perPage + 1;
  const to = Math.min(page * perPage, total);

  return (
    <div>
      <div className="max-h-[70vh] overflow-auto">
        <table className="w-full min-w-[720px] border-separate border-spacing-0">
          <thead>
            <tr>
              <th className="table-head sticky top-0 z-10 w-14 border-b border-ink-100 bg-ink-50">#</th>
              {columns.map((column) => (
                <th key={column.key} className={cx('table-head sticky top-0 z-10 border-b border-ink-100 bg-ink-50 whitespace-nowrap', column.headClassName)}>
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              [0, 1, 2, 3, 4, 5].map((key) => (
                <tr key={key}>
                  <td colSpan={columns.length + 1} className="border-b border-ink-50 px-5 py-3">
                    <Skeleton className="h-8" />
                  </td>
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1}>
                  <EmptyState icon={emptyIcon} title={emptyTitle} text={emptyText} />
                </td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr
                  key={row[rowKey] ?? index}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cx('transition odd:bg-white even:bg-ink-50/40', onRowClick && 'cursor-pointer hover:bg-brand-50/60')}
                >
                  <td className="table-cell border-b border-ink-50 py-3 text-ink-400">{from + index}</td>
                  {columns.map((column) => (
                    <td key={column.key} className={cx('table-cell border-b border-ink-50 py-3', column.className)}>
                      {column.render ? column.render(row, index) : (row[column.key] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-4 border-t border-ink-50 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3 text-sm text-ink-500">
          <span>
            Showing <b className="text-ink-800">{from}</b>–<b className="text-ink-800">{to}</b> of <b className="text-ink-800">{total}</b>
          </span>
          {onPerPageChange && (
            <label className="flex items-center gap-2">
              <span>Rows per page</span>
              <select
                value={perPage}
                onChange={(event) => onPerPageChange(Number(event.target.value))}
                className="h-11 rounded-xl border border-ink-100 bg-white px-3 font-semibold text-ink-800 focus:border-brand-400 focus:outline-none"
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {lastPage > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Button variant="secondary" size="icon" disabled={page <= 1} onClick={() => onPageChange(1)} aria-label="First page">
              <ChevronsLeft className="h-5 w-5" />
            </Button>
            <Button variant="secondary" size="icon" disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page">
              <ChevronLeft className="h-5 w-5" />
            </Button>
            {pageNumbers(page, lastPage).map((n) =>
              typeof n === 'string' ? (
                <span key={n} className="px-1 text-ink-300">
                  …
                </span>
              ) : (
                <button
                  key={n}
                  type="button"
                  onClick={() => onPageChange(n)}
                  className={cx(
                    'h-11 min-w-11 rounded-xl px-3 text-sm font-bold transition',
                    n === page ? 'bg-brand-600 text-white shadow-sm' : 'bg-white text-ink-600 ring-1 ring-ink-100 hover:ring-brand-200'
                  )}
                >
                  {n}
                </button>
              )
            )}
            <Button variant="secondary" size="icon" disabled={page >= lastPage} onClick={() => onPageChange(page + 1)} aria-label="Next page">
              <ChevronRight className="h-5 w-5" />
            </Button>
            <Button variant="secondary" size="icon" disabled={page >= lastPage} onClick={() => onPageChange(lastPage)} aria-label="Last page">
              <ChevronsRight className="h-5 w-5" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
