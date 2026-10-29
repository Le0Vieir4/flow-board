"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Board, Column } from "@flow/shared";
import { useBoards, useUpdateBoard } from "@/hooks/queries/boards";
import { useUsers } from "@/hooks/queries/users";
import { usePresence } from "@/lib/boards-store";
import { Button } from "@flow/ui";
import { Icons } from "@flow/ui/icons";
import { AvatarStack } from "./avatar";
import { TemplatePicker } from "./template-picker";
import { TimeAgo } from "./time-ago";

const SECTIONS: { key: Board["status"]; label: string }[] = [
  { key: "active", label: "Active" },
  { key: "on-hold", label: "On hold" },
  { key: "archived", label: "Archived" },
];

function countTasks(board: Board): number {
  return board.columns.reduce((acc, column) => acc + column.tasks.length, 0);
}

function ColumnPreview({ board }: { board: Board }) {
  const shown = board.columns.slice(0, 3);
  const remaining = board.columns.length - shown.length;

  return (
    <div className="mt-3.5 flex gap-1.5">
      {shown.map((column: Column) => (
        <div
          key={column.id}
          className="flex min-w-0 flex-1 items-center justify-between gap-1.5 rounded-tag bg-panel-2 px-2 py-1.5"
        >
          <span className="truncate text-micro text-muted-foreground">{column.name}</span>
          <span className="flex-shrink-0 text-micro font-semibold text-muted-foreground/70">
            {column.tasks.length}
          </span>
        </div>
      ))}
      {remaining > 0 && (
        <div className="flex w-8 flex-shrink-0 items-center justify-center rounded-tag bg-panel-2 text-micro font-semibold text-muted-foreground">
          +{remaining}
        </div>
      )}
    </div>
  );
}

function BoardCard({ board }: { board: Board }) {
  const presence = usePresence(board.id);
  const usersQuery = useUsers(board.members);
  const members = usersQuery.data ? board.members.map((id) => usersQuery.data[id]).filter(Boolean) : [];
  const [fresh, setFresh] = useState(false);
  const updateBoard = useUpdateBoard(board.id);
  const tasks = countTasks(board);

  useEffect(() => {
    const check = () => setFresh(Date.now() - new Date(board.updatedAt).getTime() < 60_000);
    check();
    const timer = setInterval(check, 15_000);
    return () => clearInterval(timer);
  }, [board.updatedAt]);

  function toggleFavorite() {
    updateBoard.mutate({ favorite: !board.favorite });
  }

  return (
    <div className="group relative flex min-h-[188px] flex-col rounded-lg border border-line-soft bg-panel p-4 transition-all duration-200 hover:border-line hover:bg-panel-2 motion-safe:hover:-translate-y-0.5">
      <Link
        href={`/dashboard/boards/${board.id}`}
        aria-label={`Open ${board.name}`}
        className="absolute inset-0 z-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-2"
      />

      <div className="pointer-events-none relative z-10 flex items-center gap-3">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-tag border border-line-soft bg-panel-2 text-muted-foreground transition-colors group-hover:border-primary-2/20 group-hover:text-primary-2">
          <Icons.BoardIcon size={17} />
        </span>
        <h3 className="min-w-0 flex-1 truncate text-title font-semibold text-foreground">{board.name}</h3>
        <button
          type="button"
          aria-label={board.favorite ? "Remove from favorites" : "Add to favorites"}
          aria-pressed={board.favorite}
          disabled={updateBoard.isPending}
          onClick={toggleFavorite}
          className={`pointer-events-auto flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-badge transition-colors ${
            board.favorite
              ? "text-star hover:bg-star/10"
              : "text-muted-foreground/60 hover:bg-white/6 hover:text-foreground"
          }`}
        >
          <Icons.StarIcon size={15} fill={board.favorite ? "currentColor" : "none"} />
        </button>
      </div>

      <div className="pointer-events-none relative z-10 mt-2 text-meta text-muted-foreground">
        {tasks} {tasks === 1 ? "task" : "tasks"} · {board.members.length}{" "}
        {board.members.length === 1 ? "member" : "members"}
      </div>

      <div className="pointer-events-none relative z-10">
        <ColumnPreview board={board} />
      </div>

      <div className="pointer-events-none relative z-10 mt-auto flex items-center justify-between gap-3 pt-4">
        <AvatarStack users={members} presence={presence} size={21} ringColor="#10131c" />
        <span
          className={`flex items-center gap-1.5 text-meta-small font-medium ${
            fresh ? "text-muted" : "text-muted-foreground"
          }`}
        >
          {fresh && <span className="h-1 w-1 rounded-full bg-success" aria-hidden />}
          Updated <TimeAgo iso={board.updatedAt} />
        </span>
      </div>
    </div>
  );
}

function NewBoardTile({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-h-[188px] flex-col items-start justify-between rounded-lg border border-dashed border-white/12 bg-white/[0.015] p-4 text-left transition-colors duration-200 hover:border-primary-2/40 hover:bg-primary/[0.04]"
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-tag border border-line-soft bg-panel-2 text-muted-foreground transition-colors group-hover:border-primary-2/30 group-hover:text-primary-2">
        <Icons.PlusIcon size={16} />
      </span>
      <span>
        <span className="block text-title font-semibold">New board</span>
        <span className="mt-1 block text-meta text-muted-foreground">Start from a template or blank board.</span>
      </span>
    </button>
  );
}

function Section({
  label,
  count,
  children,
}: {
  label: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section className="pt-8 first:pt-0">
      <div className="mb-3.5 flex items-center gap-2.5">
        <h2 className="text-headline">{label}</h2>
        <span className="rounded-full border border-line bg-panel-2 px-2 py-0.5 text-meta-small font-semibold text-muted-foreground">
          {count}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">{children}</div>
    </section>
  );
}

export function BoardsHome() {
  const router = useRouter();
  const { data: boards = [], isLoading, isError, refetch } = useBoards();
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);

  const bySection = useMemo(
    () =>
      SECTIONS.map((section) => ({
        ...section,
        boards: boards.filter((board) => board.status === section.key),
      })),
    [boards]
  );

  const activeBoards = boards.filter((board) => board.status === "active");
  const activeTaskCount = activeBoards.reduce((total, board) => total + countTasks(board), 0);
  const visible = bySection.filter((section) => section.boards.length > 0);

  const templatePicker = showTemplatePicker ? (
    <TemplatePicker
      onClose={() => setShowTemplatePicker(false)}
      onTemplateSelected={(boardId: string) => router.push(`/dashboard/boards/${boardId}`)}
    />
  ) : null;

  if (isLoading) {
    return (
      <div className="relative min-h-[70dvh] overflow-hidden p-6">
        <div className="globe-glow-primary" aria-hidden />
        <div className="globe-glow-secondary" aria-hidden />
        <div className="mx-auto w-full max-w-[1280px]">
          <div className="h-9 w-40 animate-pulse rounded-badge bg-panel-2" />
          <div className="mt-7 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-[188px] animate-pulse rounded-lg bg-panel-2" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="relative flex min-h-[70dvh] flex-col items-center justify-center overflow-hidden p-6 text-center">
        <div className="globe-glow-primary" aria-hidden />
        <div className="globe-glow-secondary" aria-hidden />
        <div className="relative z-10 flex max-w-[340px] flex-col items-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-panel-2 text-muted-foreground">
            <Icons.BoardIcon size={24} />
          </span>
          <h1 className="mt-5 text-stub-heading">Unable to load boards</h1>
          <p className="mt-2 text-body leading-relaxed text-muted">
            Could not fetch your boards from the server. Check your connection and try again.
          </p>
          <Button className="mt-6" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (boards.length === 0) {
    return (
      <div className="relative flex min-h-[70dvh] flex-col items-center justify-center overflow-hidden p-6">
        <div className="globe-glow-primary" aria-hidden />
        <div className="globe-glow-secondary" aria-hidden />
        <div className="relative z-10 flex max-w-[360px] flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-panel-2 text-muted-foreground">
            <Icons.BoardIcon size={24} />
          </span>
          <h1 className="mt-5 text-stub-heading">No boards yet</h1>
          <p className="mt-2 text-body leading-relaxed text-muted">
            Boards are where your team works in real time. Create one to get started.
          </p>
          <Button
            className="mt-6"
            icon={<Icons.PlusIcon size={15} />}
            iconPosition="left"
            onClick={() => setShowTemplatePicker(true)}
          >
            Create your first board
          </Button>
        </div>
        {templatePicker}
      </div>
    );
  }

  return (
    <div className="relative min-h-full overflow-hidden">
      <div className="globe-glow-primary" aria-hidden />
      <div className="globe-glow-secondary" aria-hidden />
      <div className="relative z-10 mx-auto w-full max-w-[1280px] px-6 pt-7 pb-12">
        <header className="mb-7 flex flex-col gap-4 border-b border-line-soft pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-stub-heading">Boards</h1>
            <p className="mt-1.5 text-label text-muted-foreground">
              {activeBoards.length} active {activeBoards.length === 1 ? "board" : "boards"} ·{" "}
              {activeTaskCount} {activeTaskCount === 1 ? "task" : "tasks"}
            </p>
          </div>
          <Button
            className="self-start sm:self-auto"
            icon={<Icons.PlusIcon size={15} />}
            iconPosition="left"
            onClick={() => setShowTemplatePicker(true)}
          >
            New board
          </Button>
        </header>

        {visible.map((section, index) => (
          <Section key={section.key} label={section.label} count={section.boards.length}>
            {section.boards.map((board) => (
              <BoardCard key={board.id} board={board} />
            ))}
            {index === 0 && <NewBoardTile onClick={() => setShowTemplatePicker(true)} />}
          </Section>
        ))}
      </div>
      {templatePicker}
    </div>
  );
}
