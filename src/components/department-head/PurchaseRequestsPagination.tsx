import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';

export function PurchaseRequestsPagination({ currentPage, pageCount, firstIndex, pageSize, total, onPageChange }: { currentPage: number; pageCount: number; firstIndex: number; pageSize: number; total: number; onPageChange: (page: number) => void }) {
  const visiblePages = Array.from({ length: Math.min(pageCount, 3) }, (_, index) => index + 1);
  return <div className="department-head-pagination">
    <span>Showing {firstIndex + 1}–{Math.min(firstIndex + pageSize, total)} of {total} requests</span>
    <div className="department-head-page-controls" aria-label="Requests table pages">
      <button type="button" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage <= 1} aria-label="Previous page"><LuChevronLeft size={15} /></button>
      {visiblePages.map((page) => <button key={page} type="button" onClick={() => onPageChange(page)} aria-current={currentPage === page ? 'page' : undefined}>{page}</button>)}
      {pageCount > visiblePages.length && <button type="button" onClick={() => onPageChange(pageCount)} aria-current={currentPage === pageCount ? 'page' : undefined}>{pageCount}</button>}
      <button type="button" onClick={() => onPageChange(currentPage + 1)} disabled={currentPage >= pageCount} aria-label="Next page"><LuChevronRight size={15} /></button>
    </div>
  </div>;
}
