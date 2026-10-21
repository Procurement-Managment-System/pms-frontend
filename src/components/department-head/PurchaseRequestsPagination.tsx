export function PurchaseRequestsPagination({ currentPage, pageCount, firstIndex, pageSize, total, onPageChange }: { currentPage: number; pageCount: number; firstIndex: number; pageSize: number; total: number; onPageChange: (page: number) => void }) {
  return <div className="department-head-pagination">
    <span>Showing {firstIndex + 1}–{Math.min(firstIndex + pageSize, total)} of {total} requests</span>
    <div className="department-head-page-controls" aria-label="Requests table pages">
      <button type="button" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage <= 1}>Previous</button>
      <b aria-current="page">{currentPage} / {pageCount}</b>
      <button type="button" onClick={() => onPageChange(currentPage + 1)} disabled={currentPage >= pageCount}>Next</button>
    </div>
  </div>;
}
