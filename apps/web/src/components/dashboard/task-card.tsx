"use client";

import { memo, useMemo } from "react";
import type { Task } from "@flow/shared";
import { useUsers } from "@/hooks/queries/users";
import { useChecklist } from "@/hooks/queries/boards";
import { AvatarStack } from "@flow/ui";
import { Tag, TagLabel } from "@flow/ui";

export const TaskCard = memo(function TaskCard({
  task,
  dragging,
  onOpen,
  onDragStart,
  onDragEnd,
}: {
  task: Task;
  dragging: boolean;
  onOpen: () => void;
  onDragStart: (taskId: number) => void;
  onDragEnd: () => void;
}) {
  const usersQuery = useUsers(task.assignees);
  const assignees = useMemo(() => {
    if (!usersQuery.data) return [];
    return task.assignees.map((id) => usersQuery.data[id]).filter(Boolean);
  }, [task.assignees, usersQuery.data]);
  const checklist = useChecklist(task.id);

  const baseClasses =
    "w-full flex flex-col gap-1.5 cursor-pointer rounded-card border border-line-soft bg-card p-card shadow-card select-none transition-all duration-150 hover:border-white/14 focus-visible:outline-primary-2 focus-visible:outline-offset-2";

  const draggingClasses = "shadow-elevated opacity-90 rotate-2 z-50";

  return (
    <button
      type="button"
      aria-label={`Open ${task.title}`}
      onClick={onOpen}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", `${task.id}`);
        e.dataTransfer.effectAllowed = "move";
        onDragStart(task.id);
      }}
      onDragEnd={onDragEnd}
      className={`${baseClasses} ${dragging ? draggingClasses : ""}`}
    >
      <span className="text-micro text-muted-foreground mb-1.5">{task.label}</span>
      <span className="text-card-title text-foreground mb-2">{task.title}</span>
      <span className="mt-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          {task.tag && <Tag type={task.tag}>{TagLabel(task.tag)}</Tag>}
          {checklist.data && checklist.data.total > 0 && (
            <span
              className="flex items-center gap-1 text-tiny text-muted-foreground"
              aria-label={`Checklist ${checklist.data.done} of ${checklist.data.total}`}
            >
              <span className={checklist.data.done >= checklist.data.total ? "text-success" : "text-muted-foreground"}>
                ☑
              </span>
              {checklist.data.done} / {checklist.data.total}
            </span>
          )}
        </span>
        <span className="flex items-center gap-2">
          {assignees.length > 0 && (
            <AvatarStack users={assignees} size={19} max={3} ringColor="var(--color-card)" />
          )}
        </span>
      </span>
    </button>
  );
});
