import { memo } from "react";
import { formatMonthLabel } from "../../../utils/dateLabels";
import "./MonthNavigator.css";

type MonthNavigatorProps = {
  year: number;
  month: number;
  onPrevious: () => void;
  onNext: () => void;
};

function MonthNavigatorComponent({ year, month, onPrevious, onNext }: MonthNavigatorProps) {
  return (
    <div className="header-month-navigator">
      <button className="header-month-button" onClick={onPrevious} aria-label="Previous month">
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="m12.5 4.5-5 5.5 5 5.5" />
        </svg>
      </button>
      <h2 key={`${year}-${month}`}>{formatMonthLabel(year, month)}</h2>
      <button className="header-month-button" onClick={onNext} aria-label="Next month">
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="m7.5 4.5 5 5.5-5 5.5" />
        </svg>
      </button>
    </div>
  );
}

export const MonthNavigator = memo(MonthNavigatorComponent);
