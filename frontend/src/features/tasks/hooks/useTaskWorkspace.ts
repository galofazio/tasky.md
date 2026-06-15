import { useState } from "react";
import { useMonthNavigation } from "./useMonthNavigation";
import { useTaskActions } from "./useTaskActions";
import { useTaskData } from "./useTaskData";
import { useTaskSelection } from "./useTaskSelection";

export function useTaskWorkspace() {
  const [inlineCreateDate, setInlineCreateDate] = useState<string | null>(null);
  const navigation = useMonthNavigation();
  const data = useTaskData(navigation.currentYear, navigation.currentMonth, navigation.monthDates);
  const selection = useTaskSelection();
  const actions = useTaskActions({
    selectedTask: selection.selectedTask,
    setSelectedTask: selection.setSelectedTask,
    setInlineCreateDate,
    closeTaskModal: selection.closeTaskModal,
    refreshAfterTaskMutation: data.refreshAfterTaskMutation
  });

  return {
    ...navigation,
    ...data,
    ...selection,
    ...actions,
    inlineCreateDate,
    setInlineCreateDate
  };
}
