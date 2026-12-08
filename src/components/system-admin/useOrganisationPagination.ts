import { useState } from 'react';

const pageSize = 10;

export function useOrganisationPagination<Row>(records: Row[]) {
  const [requestedPage, onPageChange] = useState(1);
  const pageCount = Math.max(1, Math.ceil(records.length / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const start = (page - 1) * pageSize;

  return {
    rows: records.slice(start, start + pageSize),
    pagination: { page, pageCount, onPageChange },
  };
}
