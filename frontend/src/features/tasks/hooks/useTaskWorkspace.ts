import { useState } from "react";
import { useMonthNavigation } from "./useMonthNavigation";
import { useTaskActions } from "./useTaskActions";
import { useTaskData } from "./useTaskData";
import { useTaskSelection } from "./useTaskSelection";
import type { Notify } from "../../../shared/ui/Toast/toast.types";

export function useTaskWorkspace(notify: Notify) {
  const [inlineCreateDate, setInlineCreateDate] = useState<string | null>(null);
  const navigation = useMonthNavigation();
  const data = useTaskData(navigation.currentYear, navigation.currentMonth);
  const selection = useTaskSelection();
  const actions = useTaskActions({
    selectedTask: selection.selectedTask,
    setSelectedTask: selection.setSelectedTask,
    setInlineCreateDate,
    closeTaskModal: selection.closeTaskModal,
    refreshAfterTaskMutation: data.refreshAfterTaskMutation,
    notify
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
