"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useBoard, useUpdateBoard, useAddColumn, useDeleteBoard, useDuplicateBoard, useMoveTask, useAddMember } from "@/hooks/queries/boards";
import { usePresence } from "@/lib/boards-store";
import { useUsers } from "@/hooks/queries/users";
import { useAuth } from "@/hooks/useAuth";
import { useRealtime, useRealtimeStatus } from "@/hooks/useRealtime";
import { useClickOutside } from "@/hooks/useClickOutside";
import { trpcClient } from "@/lib/trpc/client";
import { pushToast } from "@/lib/toast-store";
import { BoardColumn } from "./column";
import { TaskModal } from "./task-modal";
import { TimeAgo } from "./time-ago";
import { AvatarStack } from "@flow/ui";
import { Chip } from "@flow/ui";
import { Icons } from "@flow/ui/icons";

function StatusDot({ status }: { status: "connecting" | "live" | "offline" }) {
  const colorClass = status === "live" ? "bg-success" : status === "connecting" ? "bg-warning" : "bg-muted-foreground";
  return <span className={`h-1.5 w-1.5 rounded-full ${colorClass}`} aria-hidden />;
}

export function BoardView({ boardId }: { boardId: string }) {
  const { data: board, isLoading } = useBoard(boardId);
  const presence = usePresence(boardId);
  const status = useRealtimeStatus();
  useRealtime(boardId);

  const router = useRouter();
  const { user } = useAuth();
  const updateBoard = useUpdateBoard(boardId);
  const addColumn = useAddColumn(boardId);
  const deleteBoard = useDeleteBoard();
  const duplicateBoard = useDuplicateBoard();
  const moveTask = useMoveTask();
  const addMember = useAddMember(boardId);

  const [openTaskId, setOpenTaskId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [addingColumn, setAddingColumn] = useState(false);
  const [columnDraft, setColumnDraft] = useState("");
  const [draggingTaskId, setDraggingTaskId] = useState<number | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  const [boardMenuOpen, setBoardMenuOpen] = useState(false);
  const [boardMenuAnchor, setBoardMenuAnchor] = useState<{ left: number; top: number; right: number } | null>(null);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [addMemberInput, setAddMemberInput] = useState("");
  const [shareCreating, setShareCreating] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const inviteTriggerRef = useRef<HTMLDivElement>(null);
  const invitePopoverRef = useRef<HTMLDivElement>(null);
  const [inviteAnchor, setInviteAnchor] = useState<{ left: number; top: number; right: number } | null>(null);

  useClickOutside(boardMenuOpen, () => setBoardMenuOpen(false), menuRef, triggerRef);
  useClickOutside(addMemberOpen, () => setAddMemberOpen(false), inviteTriggerRef, invitePopoverRef);

  const usersQuery = useUsers(board?.members ?? []);
  const members = useMemo(() => {
    if (!board || !usersQuery.data) return [];
    return board.members.map((id) => usersQuery.data[id]).filter(Boolean);
  }, [board, usersQuery.data]);
  const openTask = useMemo(
    () => (openTaskId != null ? board?.columns.flatMap((c: { tasks: import("@flow/shared").Task[] }) => c.tasks).find((t: import("@flow/shared").Task) => t.id === openTaskId) : undefined),
    [board, openTaskId]
  );

  if (isLoading) {
    return (
      <div className="flex min-h-[70dvh] flex-col items-center justify-center p-6 text-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 rounded-full border-3 border-primary border-t-transparent animate-spin" />
          <p className="text-[14px] text-muted-foreground">Loading board…</p>
        </div>
      </div>
    );
  }

  if (!board) {
    return (
      <div className="flex min-h-[70dvh] flex-col items-center justify-center p-6 text-center">
        <p className="text-stub-heading font-extrabold tracking-tight">Board not found</p>
        <p className="mt-2 max-w-[300px] text-body leading-relaxed text-muted">This board may have been archived or moved.</p>
        <Link
          href="/dashboard"
          className="mt-6 rounded-md border border-line bg-white/3 px-5 py-3 text-label font-semibold hover:bg-white/6"
        >
          Back to dashboard
        </Link>
      </div>
    );
  }

  const current = board;

  function dropTask(columnId: string) {
    if (draggingTaskId == null) return;
    moveTask.mutate({ boardId: current.id, taskId: draggingTaskId, toColumnId: columnId });
  }

  function commitBoardName() {
    const name = nameDraft.trim();
    if (name && name !== current.name) updateBoard.mutate({ name });
    setEditingName(false);
  }

  function commitColumn() {
    const name = columnDraft.trim();
    if (name) addColumn.mutate(name);
    setColumnDraft("");
    setAddingColumn(false);
  }

  function submitInvite() {
    const target = addMemberInput.trim();
    if (!target) return;
    addMember.mutate(target, {
      onSuccess: () => {
        setAddMemberOpen(false);
        setAddMemberInput("");
      },
      onError: (err) => {
        pushToast({ title: "Could not add member", body: err.message, time: "Just now" });
      },
    });
  }

  function toggleFavorite() {
    updateBoard.mutate({ favorite: !current.favorite });
  }

  function handleDuplicate() {
    duplicateBoard.mutate(current.id, {
      onSuccess: (dup: { id: string }) => router.push(`/dashboard/boards/${dup.id}`),
    });
  }

  function handleArchive() {
    updateBoard.mutate({ status: "archived" as const }, {
      onSuccess: () => router.push("/dashboard"),
    });
  }

  function handleDelete() {
    deleteBoard.mutate(current.id, {
      onSuccess: () => router.push("/dashboard"),
    });
  }

  async function handleShare() {
    if (shareCreating) return;
    setShareCreating(true);
    try {
      const { token } = await trpcClient.shares.create.mutate({ boardId: current.id });
      const url = `${window.location.origin}/s/${token}`;
      try {
        await navigator.clipboard.writeText(url);
        pushToast({
          title: "Share link copied",
          body: "Anyone with the link can view this board read-only.",
          time: "Just now",
        });
      } catch {
        pushToast({ title: "Share link created", body: url, time: "Just now" });
      }
    } catch (err) {
      pushToast({
        title: "Could not create share link",
        body: err instanceof Error ? err.message : "Try again.",
        time: "Just now",
      });
    } finally {
      setShareCreating(false);
      setBoardMenuOpen(false);
    }
  }

  const taskCount = board.columns.reduce((total, column) => total + column.tasks.length, 0);

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden max-[899px]:h-[calc(100dvh-var(--header-height))]">
      <div className="globe-glow-primary opacity-25" aria-hidden />

      <header className="relative z-10 flex h-board-header-height flex-shrink-0 items-center justify-between gap-3 border-b border-line-soft px-6">
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-meta font-medium">
          <Link
            href="/dashboard"
            className="flex-shrink-0 text-muted-foreground hover:text-foreground"
          >
            Dashboard
          </Link>
          <Icons.ChevronRightIcon size={13} className="flex-shrink-0 text-muted-foreground/60 hidden min-[720px]:inline" />
          <span className="truncate text-muted hidden min-[720px]:inline">{board.name}</span>
        </nav>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1 hidden min-[720px]:flex" role="group" aria-label="Board view">
            <Chip variant="active" icon={<Icons.GridIcon size={14} />} aria-label="Board view">
              Board
            </Chip>
            <Chip
              variant="ghost"
              icon={<Icons.ListIcon size={14} />}
              onClick={() => router.push(`/dashboard/boards/${board.id}/list`)}
              className="hidden min-[720px]:flex"
              aria-label="List view"
            >
              List
            </Chip>
            <Chip
              variant="ghost"
              icon={<Icons.CalendarIcon size={14} />}
              onClick={() => router.push(`/dashboard/boards/${board.id}/calendar`)}
              className="hidden min-[720px]:flex"
              aria-label="Calendar view"
            >
              Calendar
            </Chip>
          </div>

          <span className="h-5 w-px bg-line hidden min-[720px]:block" aria-hidden />

          <Chip variant="ghost" icon={<StatusDot status={status} />} className="text-meta">
            <span className="hidden min-[720px]:inline">
              {status === "live" ? "Live" : status === "connecting" ? "Connecting" : "Offline"}
            </span>
          </Chip>
          {board.ownerId === user?.id && (
            <>
              <div ref={inviteTriggerRef}>
                <Chip
                  variant="default"
                  icon={<Icons.InviteIcon size={15} />}
                  onClick={(event) => {
                    setBoardMenuOpen(false);
                    const r = (event.currentTarget as HTMLElement).getBoundingClientRect();
                    setInviteAnchor({ left: r.left, top: r.top, right: r.right });
                    setAddMemberOpen(true);
                  }}
                >
                  <span className="hidden min-[720px]:inline">Invite</span>
                </Chip>
              </div>
              {addMemberOpen && window.innerWidth < 720 && inviteAnchor && (
                <div
                  ref={invitePopoverRef}
                  className="fixed z-50 w-[220px] rounded-lg border border-line bg-panel-2 p-1.5 shadow-dropdown"
                  style={{
                    left: Math.max(8, inviteAnchor.right - 220),
                    top: Math.max(8, inviteAnchor.top + 8),
                  }}
                >
                  <input
                    autoFocus
                    value={addMemberInput}
                    onChange={(e) => setAddMemberInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        submitInvite();
                      }
                      if (e.key === "Escape") {
                        setAddMemberOpen(false);
                        setAddMemberInput("");
                      }
                    }}
                    placeholder="User ID or email"
                    aria-label="Invite member"
                    className="w-full rounded-badge border border-line bg-field px-2 py-1 text-label placeholder:text-muted-foreground focus:border-primary-2/60 focus:outline-none"
                  />
                  <div className="mt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={submitInvite}
                      disabled={!addMemberInput.trim() || addMember.isPending}
                      className="flex-1 rounded-badge bg-primary px-3 py-1.5 text-meta font-semibold text-white transition-colors duration-150 disabled:opacity-40"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddMemberOpen(false);
                        setAddMemberInput("");
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-badge text-muted-foreground hover:bg-white/6 hover:text-foreground"
                    >
                      <Icons.CloseIcon size={13} />
                    </button>
                  </div>
                </div>
              )}
              {addMemberOpen && window.innerWidth >= 720 && (
                <div className="flex items-center gap-2">
                  <input
                    autoFocus
                    value={addMemberInput}
                    onChange={(e) => setAddMemberInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        submitInvite();
                      }
                      if (e.key === "Escape") {
                        setAddMemberOpen(false);
                        setAddMemberInput("");
                      }
                    }}
                    placeholder="User ID or email"
                    aria-label="Invite member"
                    className="w-[140px] rounded-badge border border-line bg-field px-2 py-1 text-label placeholder:text-muted-foreground focus:border-primary-2/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={submitInvite}
                    disabled={!addMemberInput.trim() || addMember.isPending}
                    className="flex h-7 w-7 items-center justify-center rounded-badge text-muted-foreground hover:bg-white/6 hover:text-foreground disabled:opacity-40"
                  >
                    <Icons.PlusIcon size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddMemberOpen(false);
                      setAddMemberInput("");
                    }}
                    className="flex h-7 w-7 items-center justify-center rounded-badge text-muted-foreground hover:bg-white/6 hover:text-foreground"
                  >
                    <Icons.CloseIcon size={13} />
                  </button>
                </div>
              )}
            </>
          )}

          <AvatarStack users={members} presence={presence} size={24} />
        </div>
      </header>

      <div className="relative z-10 flex flex-shrink-0 items-center gap-2.5 px-6 pt-5 pb-4">
        {editingName ? (
          <input
            autoFocus
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={commitBoardName}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitBoardName();
              if (e.key === "Escape") setEditingName(false);
            }}
            aria-label="Board name"
            className="rounded-badge border border-line bg-field px-2 py-1 text-headline font-bold focus:border-primary-2/60 focus:outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setNameDraft(board.name);
              setEditingName(true);
            }}
            title="Rename board"
            className="max-w-[min(480px,60vw)] truncate text-left text-headline font-bold rounded-badge px-1.5 py-1 hover:bg-white/4"
          >
            {board.name}
          </button>
        )}
        <button
          type="button"
          aria-label={board.favorite ? "Remove from favorites" : "Add to favorites"}
          aria-pressed={board.favorite}
          disabled={updateBoard.isPending}
          onClick={toggleFavorite}
          className="flex h-8 w-8 items-center justify-center rounded-badge text-muted-foreground hover:bg-white/6 hover:text-foreground"
        >
          <Icons.StarIcon size={16} fill={board.favorite ? "currentColor" : "none"} className={board.favorite ? "text-star" : ""} />
        </button>
        <div className="relative" data-board-menu-trigger ref={triggerRef}>
          <button
            type="button"
            aria-label="Board options"
            aria-expanded={boardMenuOpen}
            disabled={updateBoard.isPending || deleteBoard.isPending}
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
                disabled={duplicateBoard.isPending}
                onClick={() => {
                  handleDuplicate();
                  setBoardMenuOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-badge px-2.5 py-2 text-label font-medium hover:bg-white/6"
              >
                <Icons.CopyIcon size={13} />
                Duplicate
              </button>
              <button
                type="button"
                disabled={shareCreating}
                onClick={() => {
                  void handleShare();
                }}
                className="flex w-full items-center gap-2 rounded-badge px-2.5 py-2 text-label font-medium hover:bg-white/6 disabled:opacity-50"
              >
                <Icons.CopyIcon size={13} />
                {shareCreating ? "Creating link…" : "Copy share link"}
              </button>
              <button
                type="button"
                disabled={updateBoard.isPending}
                onClick={() => {
                  handleArchive();
                  setBoardMenuOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-badge px-2.5 py-2 text-label font-medium text-error hover:bg-error/10"
              >
                <Icons.ArchiveIcon size={13} />
                Archive
              </button>
              <button
                type="button"
                disabled={deleteBoard.isPending}
                onClick={() => {
                  handleDelete();
                  setBoardMenuOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-badge bg-error/15 px-2.5 py-2 text-label font-bold text-error hover:bg-error/25"
              >
                <Icons.TrashIcon size={13} />
                Delete
              </button>
            </div>
          )}
          </div>
        <span className="ml-auto hidden flex-shrink-0 items-center gap-2 text-meta-small font-medium text-muted-foreground sm:flex">
          <span>{taskCount} {taskCount === 1 ? "task" : "tasks"}</span>
          <span aria-hidden>·</span>
          <span>{board.columns.length} {board.columns.length === 1 ? "column" : "columns"}</span>
          <span className="h-3 w-px bg-line" aria-hidden />
          <span>Updated <TimeAgo iso={board.updatedAt} /></span>
        </span>
      </div>

      <div className="relative z-10 flex min-h-0 flex-1 items-stretch gap-4 overflow-x-auto overflow-y-hidden px-6 pt-1 pb-6 snap-x snap-mandatory">
        {board.columns.map((c: import("@flow/shared").Column) => (
          <BoardColumn
            key={c.id}
            boardId={board.id}
            column={c}
            draggingTaskId={draggingTaskId}
            dragOver={dragOverColumn === c.id}
            onDragOver={() => setDragOverColumn(c.id)}
            onDragLeave={() => setDragOverColumn((cur) => (cur === c.id ? null : cur))}
            onDrop={() => {
              dropTask(c.id);
              setDragOverColumn(null);
              setDraggingTaskId(null);
            }}
            onOpenTask={(id) => setOpenTaskId(id)}
            onDragStart={(taskId) => setDraggingTaskId(taskId)}
            onDragEnd={() => {
              setDraggingTaskId(null);
              setDragOverColumn(null);
            }}
          />
        ))}

        {addingColumn ? (
          <div className="w-column flex-shrink-0 self-start rounded-lg border border-line bg-field p-2.5">
            <input
              autoFocus
              value={columnDraft}
              onChange={(e) => setColumnDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitColumn();
                if (e.key === "Escape") {
                  setAddingColumn(false);
                  setColumnDraft("");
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
            disabled={addColumn.isPending}
            onClick={() => setAddingColumn(true)}
            className="flex w-column flex-shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-dashed border-white/12 bg-white/[0.015] py-2.5 text-label font-semibold text-muted-foreground hover:border-white/22 hover:text-foreground"
          >
            <Icons.PlusIcon size={14} />
            Add column
          </button>
        )}
      </div>

      {openTask && <TaskModal board={board} task={openTask} onClose={() => setOpenTaskId(null)} />}
    </div>
  );
}
