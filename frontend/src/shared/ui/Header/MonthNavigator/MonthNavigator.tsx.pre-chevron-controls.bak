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
      <button className="secondary-button" onClick={onPrevious} aria-label="Previous month">
        {"<"}
      </button>
      <h2 key={`${year}-${month}`}>{formatMonthLabel(year, month)}</h2>
      <button className="secondary-button" onClick={onNext} aria-label="Next month">
        {">"}
      </button>
    </div>
  );
}

export const MonthNavigator = memo(MonthNavigatorComponent);
