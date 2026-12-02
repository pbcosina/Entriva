import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useId, useState } from 'react';
import { SelectControl } from './Pickers.jsx';

const pageSizes = [10, 25, 50].map((size) => ({ id: String(size), label: String(size) }));

export function usePagination(total, initialSize = 10) {
  const [requestedPage, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialSize);
  const page = Math.min(requestedPage, Math.max(1, Math.ceil(total / pageSize)));
  return {
    page, pageSize, total, setPage,
    changeSize(size) {
      setPageSize(size);
      setPage(1);
    },
  };
}

export function pageRows(rows, { page, pageSize }) {
  return rows.slice((page - 1) * pageSize, page * pageSize);
}

export function Pagination({ page, pageSize, total, setPage, changeSize, label, loading = false }) {
  const sizeId = useId();
  if (!total) return null;
  const last = Math.ceil(total / pageSize);
  const numbers = [...new Set([1, page - 1, page, page + 1, last])]
    .filter((number) => number >= 1 && number <= last).sort((a, b) => a - b);
  return (
    <nav className="pagination" aria-label={label + ' pagination'}>
      <p className="text-sm text-muted tabular-nums" role="status">
        {loading ? 'Loading results…' : 'Showing ' + ((page - 1) * pageSize + 1) + '–' + Math.min(page * pageSize, total) + ' of ' + total + ' results'}
      </p>
      {changeSize && <div className="pagination-size">
        <label id={sizeId + '-label'} htmlFor={sizeId}>Rows per page</label>
        <SelectControl control={{ id: sizeId }} options={pageSizes} value={String(pageSize)} onChange={(value) => changeSize(Number(value))} />
      </div>}
      <div className="pagination-pages">
        <button type="button" className="button button-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
          <ChevronLeft size={16} aria-hidden="true" /> Previous
        </button>
        <span className="text-sm tabular-nums sm:hidden">Page {page} of {last}</span>
        <div className="pagination-numbers">
          {numbers.map((number, index) => (
            <span className="contents" key={number}>
              {index > 0 && number - numbers[index - 1] > 1 && <span aria-hidden="true">…</span>}
              <button type="button" className="button button-secondary" aria-label={'Page ' + number}
                aria-current={page === number ? 'page' : undefined} onClick={() => setPage(number)}>{number}</button>
            </span>
          ))}
        </div>
        <button type="button" className="button button-secondary" disabled={page === last} onClick={() => setPage(page + 1)}>
          Next <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
