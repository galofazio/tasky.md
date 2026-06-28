import { useCallback, useState } from "react";
import { useMonthNavigation } from "./useMonthNavigation";
import { useTaskActions } from "./useTaskActions";
import { useTaskData } from "./useTaskData";
import { useTaskSelection } from "./useTaskSelection";
import { useTaskBrowser } from "./useTaskBrowser";
import type { Notify } from "../../../shared/ui/Toast/toast.types";

export function useTaskWorkspace(notify: Notify) {
  const [inlineCreateDate, setInlineCreateDate] = useState<string | null>(null);
  const navigation = useMonthNavigation();
  const data = useTaskData(navigation.currentYear, navigation.currentMonth);
  const browser = useTaskBrowser();
  const selection = useTaskSelection();
  const refreshAfterTaskMutation = useCallback(async (previousDate: string, nextDate?: string) => {
    await Promise.all([data.refreshAfterTaskMutation(previousDate, nextDate), browser.refresh()]);
  }, [browser.refresh, data.refreshAfterTaskMutation]);
  const refreshAfterAssistantTaskMutation = useCallback(async () => {
    await Promise.all([data.refreshAfterAssistantTaskMutation(), browser.refresh()]);
  }, [browser.refresh, data.refreshAfterAssistantTaskMutation]);
  const actions = useTaskActions({
    selectedTask: selection.selectedTask,
    setSelectedTask: selection.setSelectedTask,
    setInlineCreateDate,
    closeTaskModal: selection.closeTaskModal,
    refreshAfterTaskMutation,
    notify
  });

  return {
    ...navigation,
    ...data,
    ...selection,
    ...actions,
    browser,
    refreshAfterAssistantTaskMutation,
    inlineCreateDate,
    setInlineCreateDate
  };
}
