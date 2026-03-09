import { formatMonthLabel } from "../../../utils";
import "./MonthNavigator.css";

type MonthNavigatorProps = {
  year: number;
  month: number;
  onPrevious: () => void;
  onNext: () => void;
};

export function MonthNavigator({ year, month, onPrevious, onNext }: MonthNavigatorProps) {
  return (
    <div className="month-navigator">
      <button className="secondary-button" onClick={onPrevious} aria-label="Previous month">
        {"<"}
      </button>
      <h2>{formatMonthLabel(year, month)}</h2>
      <button className="secondary-button" onClick={onNext} aria-label="Next month">
        {">"}
      </button>
    </div>
  );
}
