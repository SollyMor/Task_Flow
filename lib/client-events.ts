export const TASKS_CHANGED_EVENT = "taskflow:tasks-changed";

export function notifyTasksChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(TASKS_CHANGED_EVENT));
}