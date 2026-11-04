const tabs = ['Allocated Budget', 'Committed Budget', 'Available Budget', 'Exceptional Budget'] as const;
export type BudgetHolderBudgetTab = typeof tabs[number];

export function BudgetHolderBudgetTabs({ active, onSelect }: { active: BudgetHolderBudgetTab; onSelect: (tab: BudgetHolderBudgetTab) => void }) {
  return <nav className="bh-budget-tabs" aria-label="Budget sections" role="tablist">
    {tabs.map((tab) => <button key={tab} type="button" role="tab" aria-selected={active === tab} className={active === tab ? 'is-active' : ''} onClick={() => onSelect(tab)}>{tab}</button>)}
  </nav>;
}
