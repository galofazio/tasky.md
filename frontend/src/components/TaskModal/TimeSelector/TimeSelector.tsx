import { useMemo, useState } from "react";

type TimeSelectorProps = {
  value: string;
  onChange: (nextTime: string) => void;
};

function buildTimeOptions(): string[] {
  const options: string[] = [];

  for (let hour = 0; hour < 24; hour += 1) {
    for (let minute = 0; minute < 60; minute += 30) {
      options.push(`${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`);
    }
  }

  return options;
}

const timeOptions = buildTimeOptions();

export function TimeSelector({ value, onChange }: TimeSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const label = value || "--:--";
  const groupedOptions = useMemo(() => timeOptions, []);

  function toggleOpen(): void {
    setIsOpen((current) => !current);
  }

  function close(): void {
    setIsOpen(false);
  }

  function selectTime(nextTime: string): void {
    onChange(nextTime);
    close();
  }

  return (
    <div className="task-time-selector" onClick={(event) => event.stopPropagation()}>
      <button type="button" className="task-custom-selector-trigger" onClick={toggleOpen}>
        <span className="task-custom-selector-icon">{"\u23F0"}</span>
        <span>{label}</span>
      </button>
      {isOpen ? (
        <div className="task-custom-selector-popover task-time-popover">
          <button type="button" className={`task-time-option ${value ? "" : "is-selected"}`} onClick={() => selectTime("")}>
            No time
          </button>
          <div className="task-time-options-scroll">
            {groupedOptions.map((timeOption) => (
              <button
                key={timeOption}
                type="button"
                className={`task-time-option ${timeOption === value ? "is-selected" : ""}`}
                onClick={() => selectTime(timeOption)}
              >
                {timeOption}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
