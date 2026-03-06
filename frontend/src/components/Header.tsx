type HeaderProps = {
  activeView: "week" | "calendar";
  onChangeView: (view: "week" | "calendar") => void;
  onNewTask: () => void;
  onOpenSettings: () => void;
};

export function Header({ activeView, onChangeView, onNewTask, onOpenSettings }: HeaderProps) {
  return (
    <header className="panel header">
      <div>
        <p className="eyebrow">Local-first task manager</p>
        <h1>Tasky</h1>
      </div>
      <div className="header-actions">
        <div className="segmented-control">
          <button className={activeView === "week" ? "active" : ""} onClick={() => onChangeView("week")}>
            Next 7 Days
          </button>
          <button className={activeView === "calendar" ? "active" : ""} onClick={() => onChangeView("calendar")}>
            Calendar
          </button>
        </div>
        <button className="secondary-button" onClick={onOpenSettings}>
          Settings
        </button>
        <button className="primary-button" onClick={onNewTask}>
          New Task
        </button>
      </div>
    </header>
  );
}
