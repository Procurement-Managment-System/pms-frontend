// Backward-compatible name for pages that historically used a requests-specific header.
import { ReviewerHeader, type ReviewerHeaderProps } from '../layout/ReviewerHeader.tsx';

export function PurchaseRequestsHeader(props: ReviewerHeaderProps) {
  return <ReviewerHeader {...props} showSearch={Boolean(props.onSearch)} />;
}
