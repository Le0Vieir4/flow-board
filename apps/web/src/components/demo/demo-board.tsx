"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Board, Column, Task } from "@flow/shared";
import { Button, Tag, TagLabel, AvatarStack, Avatar, Modal } from "@flow/ui";
import { Icons } from "@flow/ui/icons";
import { shortDate } from "@/lib/time";

const RESET_MS = 5 * 60 * 1000;

const DEMO_USERS: { id: string; name: string; color: string }[] = [
  { id: "u-1", name: "Alex Rivera", color: "#4f6bff" },
  { id: "u-2", name: "Sam Chen", color: "#8b6cf5" },
  { id: "u-3", name: "Jordan Lee", color: "#34c77b" },
  { id: "u-4", name: "Taylor Kim", color: "#e2924a" },
];

function nextNumber(board: Board): number {
  let max = 0;
  for (const column of board.columns) {
    for (const task of column.tasks) {
      const m = task.label.match(/^FB-(\d+)$/);
      if (m) {
        const n = Number(m[1]);
        if (n > max) max = n;
      }
    }
  }
  return max + 1;
}

function createDemoBoard(): Board {
  const now = new Date().toISOString();
  return {
    id: "demo-board-1",
    name: "Demo Board",
    idPrefix: "FB",
    favorite: false,
    status: "active",
    ownerId: "u-demo",
    members: [],
    updatedAt: now,
    columns: [
      {
        id: "col-backlog",
        name: "Backlog",
        position: 0,
        tasks: [
          {
            id: 1,
            label: "FB-1",
            title: "Refactor auth flow",
            description: "Simplify login and registration",
            tag: "electric",
            assignees: ["u-1"],
            dueDate: undefined,
            createdAt: now,
          },
          {
            id: 2,
            label: "FB-2",
            title: "Finalize UI kit for settings",
            description: "Button, input, modal primitives",
            tag: "design",
            assignees: ["u-2"],
            dueDate: undefined,
            createdAt: now,
          },
        ],
      },
      {
        id: "col-todo",
        name: "Todo",
        position: 1,
        tasks: [
          {
            id: 3,
            label: "FB-3",
            title: "Implement notifications",
            description: "Real-time comment and move alerts",
            tag: "low",
            assignees: ["u-3"],
            dueDate: undefined,
            createdAt: now,
          },
        ],
      },
      {
        id: "col-in-progress",
        name: "In Progress",
        position: 2,
        tasks: [
          {
            id: 4,
            label: "FB-4",
            title: "Dashboard redesign",
            description: "New home and board layouts",
            tag: "medium",
            assignees: ["u-4"],
            dueDate: undefined,
            createdAt: now,
          },
        ],
      },
      {
        id: "col-done",
        name: "Done",
        position: 3,
        tasks: [],
      },
    ],
  };
}

const CLEAN_BOARD = createDemoBoard();

function DemoTaskCard({
  task,
  dragging,
  onOpen,
  onDragStart,
  onDragEnd,
}: {
  task: Task;
  dragging: boolean;
  onOpen: () => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}) {
  const assignees = task.assignees
    .map((id) => DEMO_USERS.find((u) => u.id === id))
    .filter((u): u is { id: string; name: string; color: string } => !!u);

  return (
    <button
      type="button"
      onClick={onOpen}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", `${task.id}`);
        e.dataTransfer.effectAllowed = "move";
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={`w-full cursor-pointer rounded-card border border-line-soft bg-card p-card text-left transition-all duration-150 select-none hover:border-white/14 focus-visible:outline-primary-2 ${
        dragging ? "shadow-elevated opacity-90 rotate-2 z-50" : ""
      }`}
    >
      <span className="block text-micro text-muted">{task.label}</span>
      <span className="mt-1 block text-title leading-snug font-medium text-foreground">
        {task.title}
      </span>
      <span className="mt-2.5 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          {task.tag && <Tag type={task.tag}>{TagLabel(task.tag)}</Tag>}
          {task.dueDate && (
            <span className="flex items-center gap-1.5 text-meta-small font-medium text-muted">
              <Icons.ClockIcon size={11} />
              {shortDate(task.dueDate)}
            </span>
          )}
        </span>
        <span className="flex items-center gap-2">
          {assignees.length > 0 && (
            <AvatarStack users={assignees.map((u) => ({ ...u, id: u.id }))} size={18} max={3} />
          )}
        </span>
      </span>
    </button>
  );
}

function DemoTaskModal({ task, onClose, updateTask }: { task: Task; onClose: () => void; updateTask: (taskId: number, patch: Partial<Task>) => void }) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [tag, setTag] = useState<string | null>(task.tag ?? null);
  const [dueDate, setDueDate] = useState<string | null>(task.dueDate ?? null);
  const [assignees, setAssignees] = useState([...task.assignees]);

  const TAG_OPTIONS = [
    { value: "electric", label: "Electric" },
    { value: "design", label: "Design" },
    { value: "high", label: "High" },
    { value: "medium", label: "Medium" },
    { value: "low", label: "Low" },
  ];

  function toggleAssignee(userId: string) {
    setAssignees((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  }

  function save() {
    updateTask(task.id, {
      title: title.trim(),
      description: description.trim() || undefined,
      tag: tag as Task["tag"] | undefined,
      dueDate: dueDate || undefined,
      assignees,
    });
    onClose();
  }

  return (
    <Modal open onClose={onClose} size="md">
      <div className="overflow-y-auto p-6 pb-5">
        <span className="text-micro text-muted-foreground">{task.label}</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
          }}
          aria-label="Task title"
          className="mt-1 w-full rounded-badge bg-transparent px-1.5 -mx-1.5 text-headline font-bold focus:bg-field focus:outline-none"
        />
        <div className="mt-5 grid grid-cols-2 gap-3 max-[480px]:grid-cols-1">
          <div>
            <div className="mb-1.5 text-meta-small font-semibold text-muted-foreground">Tag</div>
            <select
              value={tag ?? ""}
              onChange={(e) => setTag(e.target.value || null)}
              className="w-full rounded-button border border-line bg-field px-3 py-2 text-label font-medium focus:border-primary-2/60 focus:outline-none"
            >
              <option value="">No tag</option>
              {TAG_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div>
            <div className="mb-1.5 text-meta-small font-semibold text-muted-foreground">Due date</div>
            <input
              type="date"
              value={dueDate ?? ""}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-button border border-line bg-field px-3 py-2 text-label font-medium focus:border-primary-2/60 focus:outline-none [color-scheme:dark]"
              aria-label="Due date"
            />
          </div>
        </div>
        <div className="mt-5">
          <div className="mb-1.5 text-meta-small font-semibold text-muted-foreground">Description</div>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={save}
            placeholder="Add a description…"
            aria-label="Task description"
            className="min-h-[88px] w-full resize-y rounded-button border border-line bg-field px-3.5 py-2.5 text-label leading-relaxed placeholder:text-muted-foreground focus:border-primary-2/60 focus:outline-none"
          />
        </div>
        <div className="mt-5">
          <div className="mb-1.5 text-meta-small font-semibold text-muted-foreground">Assignees</div>
          <div className="flex flex-wrap gap-2">
            {DEMO_USERS.map((u) => {
              const on = assignees.includes(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  role="option"
                  aria-pressed={on}
                  onClick={() => toggleAssignee(u.id)}
                  className={`flex items-center gap-2 rounded-badge px-2.5 py-2 text-label font-medium transition-colors duration-150 ${
                    on ? "bg-primary text-white" : "border border-line bg-white/3 text-foreground hover:bg-white/6"
                  }`}
                >
                  <Avatar user={u} size={22} />
                  <span className="min-w-0 truncate text-left">{u.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="border-t border-line px-6 py-3.5 flex items-center justify-between">
        <Button
          type="button"
          variant="destructive"
          icon={<Icons.TrashIcon size={13} />}
          onClick={() => {
            onClose();
          }}
        >
          Cancel
        </Button>
        <Button type="button" variant="primary" onClick={save}>
          Save changes
        </Button>
      </div>
    </Modal>
  );
}

function DemoColumn({
  column,
  draggingTaskId,
  dragOver,
  onDragOver,
  onDragLeave,
  onDrop,
  onOpenTask,
  onDragStart,
  onDragEnd,
  addTask,
}: {
  column: Column;
  draggingTaskId: number | null;
  dragOver: boolean;
  onDragOver: () => void;
  onDragLeave: () => void;
  onDrop: () => void;
  onOpenTask: (taskId: number) => void;
  onDragStart: (taskId: number) => void;
  onDragEnd: () => void;
  addTask: (columnId: string, title: string) => void;
}) {
  const [addingTask, setAddingTask] = useState(false);
  const [taskDraft, setTaskDraft] = useState("");

  function commitTask() {
    if (!taskDraft.trim()) return;
    addTask(column.id, taskDraft.trim());
    setTaskDraft("");
    setAddingTask(false);
  }

  return (
    <div className="w-[272px] flex-shrink-0">
      <div className="flex items-center justify-between text-[13px] font-semibold text-[#e4e6ee] mb-[10px]">
        {column.name}
        <span className="font-normal text-muted-foreground text-[11.5px] ml-1">{column.tasks.length} tasks</span>
      </div>
      <div className="flex flex-col gap-[10px] min-h-[44px]">
        {column.tasks.map((task) => (
          <DemoTaskCard
            key={task.id}
            task={task}
            dragging={draggingTaskId === task.id}
            onOpen={() => onOpenTask(task.id)}
            onDragStart={() => onDragStart(task.id)}
            onDragEnd={onDragEnd}
          />
        ))}
        <div className="h-4 flex items-center justify-center rounded-[6px] border border-dashed border-white/10 bg-white/5" aria-label="Drop cards here" />
      </div>
      {addingTask ? (
        <div className="mt-2 flex items-center gap-2">
          <input
            autoFocus
            value={taskDraft}
            onChange={(e) => setTaskDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                commitTask();
              }
              if (e.key === "Escape") {
                setTaskDraft("");
                setAddingTask(false);
              }
            }}
            onBlur={() => {
              if (!taskDraft.trim()) setAddingTask(false);
            }}
            placeholder="New card…"
            aria-label="New card title"
            className="flex-1 rounded-badge border border-line bg-field px-2.5 py-1.5 text-label font-medium placeholder:text-muted-foreground focus:outline-none focus:border-primary-2/60"
          />
          <button
            type="button"
            onClick={commitTask}
            disabled={!taskDraft.trim()}
            className="flex h-7 w-7 items-center justify-center rounded-badge text-muted-foreground hover:bg-white/6 disabled:opacity-40"
          >
            <Icons.SendIcon size={12} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAddingTask(true)}
          className="flex items-center gap-2 rounded-badge border border-transparent bg-transparent px-2 py-1 text-meta-small font-medium text-muted-foreground hover:bg-white/6 hover:text-foreground"
        >
          <Icons.PlusIcon size={12} />
          Add a card
        </button>
      )}
    </div>
  );
}

export function DemoBoard() {
  const [board, setBoard] = useState<Board>(resetBoard());
  const [openTaskId, setOpenTaskId] = useState<number | null>(null);
  const [draggingTaskId, setDraggingTaskId] = useState<number | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  const [addingColumn, setAddingColumn] = useState(false);
  const [columnDraft, setColumnDraft] = useState("");
  const [boardMenuOpen, setBoardMenuOpen] = useState(false);
  const [boardMenuAnchor, setBoardMenuAnchor] = useState<{ left: number; top: number; right: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setInterval(() => setBoard(resetBoard()), RESET_MS);
    return () => clearInterval(timer);
  }, []);

  const openTask = useMemo(
    () =>
      openTaskId != null
        ? board.columns.flatMap((c) => c.tasks).find((t) => t.id === openTaskId)
        : undefined,
    [board, openTaskId],
  );

  function moveTask(taskId: number, toColumnId: string) {
    setBoard((prev) => {
      const source = board.columns.find((c) => c.tasks.some((t) => t.id === taskId));
      const target = prev.columns.find((c) => c.id === toColumnId);
      if (!source || !target || source.id === target.id) return prev;

      const taskIndex = source.tasks.findIndex((t) => t.id === taskId);
      if (taskIndex === -1) return prev;
      const [task] = source.tasks.splice(taskIndex, 1);
      target.tasks.push(task);
      return {
        ...prev,
        columns: prev.columns.map((c) =>
          c.id === source.id ? source : c.id === target.id ? target : c
        ),
        updatedAt: new Date().toISOString(),
      };
    });
  }

  function updateTask(taskId: number, patch: Partial<Task>) {
    setBoard((prev) => ({
      ...prev,
      columns: prev.columns.map((c) => ({
        ...c,
        tasks: c.tasks.map((t) =>
          t.id === taskId ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t
        ),
      })),
      updatedAt: new Date().toISOString(),
    }));
  }

  function deleteTask(taskId: number) {
    setBoard((prev) => ({
      ...prev,
      columns: prev.columns.map((c) => ({
        ...c,
        tasks: c.tasks.filter((t) => t.id !== taskId),
      })),
      updatedAt: new Date().toISOString(),
    }));
  }

  function addTask(columnId: string, title: string) {
    setBoard((prev) => {
      const column = prev.columns.find((c) => c.id === columnId);
      if (!column) return prev;
      const number = nextNumber(prev);
      const label = `${prev.idPrefix}-${number}`;
      const newTask: Task = {
        id: number,
        label,
        title: title.trim(),
        description: undefined,
        tag: undefined,
        assignees: [],
        dueDate: undefined,
        createdAt: new Date().toISOString(),
      };
      column.tasks.push(newTask);
      return {
        ...prev,
        columns: prev.columns.map((c) => (c.id === columnId ? column : c)),
        updatedAt: new Date().toISOString(),
      };
    });
  }

  function addColumn(name: string) {
    setBoard((prev) => {
      const newColumn: Column = {
        id: `col-${Date.now()}`,
        name,
        position: prev.columns.length,
        tasks: [],
      };
      return {
        ...prev,
        columns: [...prev.columns, newColumn],
        updatedAt: new Date().toISOString(),
      };
    });
  }

  function deleteColumn(columnId: string) {
    setBoard((prev) => {
      if (prev.columns.length <= 1) return prev;
      return {
        ...prev,
        columns: prev.columns.filter((c) => c.id !== columnId),
        updatedAt: new Date().toISOString(),
      };
    });
  }

  function resetBoardAction() {
    setBoard(resetBoard());
  }

  const current = board;

  return (
    <div className="flex h-dvh flex-col max-[899px]:h-[calc(100dvh-var(--header-height))]">
      <header className="flex h-board-header-height flex-shrink-0 items-center justify-between gap-3 border-b border-line-soft px-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="flex h-8 w-8 items-center justify-center rounded-badge text-muted-foreground hover:bg-white/6 hover:text-foreground"
            aria-label="Board name"
          >
            {current.name}
          </button>
          <button
            type="button"
            aria-label={current.favorite ? "Remove from favorites" : "Add to favorites"}
            aria-pressed={current.favorite}
            className="flex h-8 w-8 items-center justify-center rounded-badge text-muted-foreground hover:bg-white/6 hover:text-foreground"
          >
            <Icons.StarIcon size={16} fill={current.favorite ? "currentColor" : "none"} className={current.favorite ? "text-star" : ""} />
          </button>
          <div className="relative">
            <button
              type="button"
              aria-label="Board options"
              aria-expanded={boardMenuOpen}
              onClick={(event) => {
                const r = (event.currentTarget as HTMLElement).getBoundingClientRect();
                setBoardMenuAnchor({ left: r.left, top: r.top, right: r.right });
                setBoardMenuOpen((v) => !v);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-badge text-muted-foreground hover:bg-white/6 hover:text-foreground"
            >
              <Icons.MoreIcon size={16} />
            </button>
            {boardMenuOpen && boardMenuAnchor && (
              <div
                ref={menuRef}
                data-board-menu
                className="fixed z-50 w-[200px] rounded-lg border border-line bg-panel-2 p-1 shadow-dropdown"
                style={{
                  left: Math.max(8, boardMenuAnchor.right - 200),
                  top: Math.max(8, boardMenuAnchor.top - 8),
                  transform: "translateY(-100%)",
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    resetBoardAction();
                    setBoardMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-badge px-2.5 py-2 text-label font-medium hover:bg-white/6"
                >
                  <Icons.CopyIcon size={13} />
                  Reset board
                </button>
                <button
                  type="button"
                  onClick={() => setBoardMenuOpen(false)}
                  className="flex w-full items-center gap-2 rounded-badge px-2.5 py-2 text-label font-medium hover:bg-white/6"
                >
                  <Icons.SettingsIcon size={13} />
                  Settings
                </button>
              </div>
            )}
          </div>
          <AvatarStack users={DEMO_USERS.slice(0, 3)} size={20} />
        </div>
        <div className="ml-auto flex-shrink-0 text-meta font-medium text-muted-foreground">
          Updated{" "}
          <span className="text-foreground">
            {new Date(current.updatedAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 items-start gap-4 overflow-x-auto px-6 pt-3 pb-8 snap-x snap-mandatory">
        {current.columns.map((column) => (
          <DemoColumn
            key={column.id}
            column={column}
            draggingTaskId={draggingTaskId}
            dragOver={dragOverColumn === column.id}
            onDragOver={() => setDragOverColumn(column.id)}
            onDragLeave={() => setDragOverColumn((cur) => (cur === column.id ? null : cur))}
            onDrop={() => {
              if (draggingTaskId == null) return;
              if (dragOverColumn === column.id) return;
              moveTask(draggingTaskId, column.id);
              setDragOverColumn(null);
              setDraggingTaskId(null);
            }}
            onOpenTask={(id) => setOpenTaskId(id)}
            onDragStart={(taskId) => setDraggingTaskId(taskId)}
            onDragEnd={() => {
              setDraggingTaskId(null);
              setDragOverColumn(null);
            }}
            addTask={addTask}
          />
        ))}

        {addingColumn ? (
          <div className="w-column flex-shrink-0 rounded-lg border border-line bg-field p-2.5">
            <input
              autoFocus
              value={columnDraft}
              onChange={(e) => setColumnDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  if (columnDraft.trim()) addColumn(columnDraft.trim());
                  setColumnDraft("");
                  setAddingColumn(false);
                }
                if (e.key === "Escape") {
                  setColumnDraft("");
                  setAddingColumn(false);
                }
              }}
              onBlur={() => {
                if (!columnDraft.trim()) setAddingColumn(false);
              }}
              placeholder="Column name"
              aria-label="New column name"
              className="w-full rounded-badge bg-transparent px-1.5 py-1 text-label font-bold placeholder:text-muted-foreground focus:outline-none"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAddingColumn(true)}
            className="flex w-column flex-shrink-0 items-center justify-center gap-2 rounded-lg border border-dashed border-white/12 py-2 text-label font-semibold text-muted-foreground hover:border-white/22 hover:text-foreground"
          >
            <Icons.PlusIcon size={14} />
            Add column
          </button>
        )}
      </div>
    </div>
  );
}

function resetBoard(): Board {
  return JSON.parse(JSON.stringify(CLEAN_BOARD));
}
