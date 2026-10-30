// Backward-compatible name for pages that historically used a requests-specific header.
import { DepartmentHeadHeader, type DepartmentHeadHeaderProps } from '../layout/DepartmentHeadHeader.tsx';

export function PurchaseRequestsHeader(props: DepartmentHeadHeaderProps) {
  return <DepartmentHeadHeader {...props} showSearch={Boolean(props.onSearch)} />;
}
