import { ReviewerFrame } from '../../components/layout/ReviewerFrame.tsx';
import { useReviewerTopBar } from '../../components/layout/reviewerNavigation.ts';
import { HelpGuidePage } from '../help/HelpGuidePage.tsx';

export function ReviewerHelpSupportPage({ dark, toggleTheme }: {dark: boolean; toggleTheme: () => void}) {
  const topBar = useReviewerTopBar();
  return (
    <ReviewerFrame dark={dark} toggleTheme={toggleTheme} activePage="help" mainClassName="purchase-main">
      <HelpGuidePage navigate={(destination) => topBar?.openPage(destination)} />
    </ReviewerFrame>
  );
}
