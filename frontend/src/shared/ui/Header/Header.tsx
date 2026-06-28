import { MonthNavigator } from "./MonthNavigator/MonthNavigator";
import "./Header.css";

type HeaderProps = {
  activeView: "week" | "calendar" | "browse" | "assistant";
  onChangeView: (view: "week" | "calendar" | "browse" | "assistant") => void;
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
        <span className="header-brand-mark" aria-hidden="true">
          <span>&gt;_</span>
        </span>
        <h1>tasky.md</h1>
      </div>
      <nav className="header-navigation" aria-label="Main navigation">
        <button className={activeView === "week" ? "active" : ""} onClick={() => onChangeView("week")}>
          Next 7 Days
        </button>
        <button className={activeView === "calendar" ? "active" : ""} onClick={() => onChangeView("calendar")}>
          Calendar
        </button>
        <button className={activeView === "browse" ? "active" : ""} onClick={() => onChangeView("browse")}>
          Browse
        </button>
        <button className={activeView === "assistant" ? "active" : ""} onClick={() => onChangeView("assistant")}>
          Assistant
        </button>
      </nav>
      <div className="header-context">
        {activeView === "calendar" ? (
          <MonthNavigator year={currentYear} month={currentMonth} onPrevious={onPreviousMonth} onNext={onNextMonth} />
        ) : null}
        <button className="header-settings-button" onClick={onOpenSettings}>
          <span className="header-settings-icon" aria-hidden="true">&#9881;</span>
          Settings
        </button>
      </div>
    </header>
  );
}
