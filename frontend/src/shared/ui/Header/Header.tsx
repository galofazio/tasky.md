import { MonthNavigator } from "./MonthNavigator/MonthNavigator";
import "./Header.css";

type HeaderProps = {
  activeView: "week" | "calendar" | "assistant";
  onChangeView: (view: "week" | "calendar" | "assistant") => void;
  onOpenSettings: () => void;
  currentYear: number;
  currentMonth: number;
  onPreviousMonth: () => void;
  onNextMonth: () => void;
};

export function Header({
  activeView,
  onChangeView,
  onOpenSettings,
  currentYear,
  currentMonth,
  onPreviousMonth,
  onNextMonth
}: HeaderProps) {
  return (
    <header className="header">
      <div className="header-brand">
        <h1>tasky.md</h1>
      </div>
      <div className="header-right">
        {activeView === "calendar" ? (
          <MonthNavigator year={currentYear} month={currentMonth} onPrevious={onPreviousMonth} onNext={onNextMonth} />
        ) : null}
        <div className="header-actions">
          <div className="segmented-control">
            <button className={activeView === "week" ? "active" : ""} onClick={() => onChangeView("week")}>
              Next 7 Days
            </button>
            <button className={activeView === "calendar" ? "active" : ""} onClick={() => onChangeView("calendar")}>
              Calendar
            </button>
            <button className={activeView === "assistant" ? "active" : ""} onClick={() => onChangeView("assistant")}>
              Assistant
            </button>
          </div>
          <button className="secondary-button header-settings-button" onClick={onOpenSettings}>
            Settings
          </button>
        </div>
      </div>
    </header>
  );
}
