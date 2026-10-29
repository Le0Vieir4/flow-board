import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { Board, CreateTask, TagType, Task, UpdateBoard } from "@flow/shared";
import { trpcClient } from "@/lib/trpc/client";

export const BOARDS_KEY = ["boards"];
export function boardKey(id: string) {
  return ["board", id];
}

export type UpdateTaskPatch = {
  title?: string;
  description?: string | null;
  tag?: TagType | null;
  assignees?: string[];
  dueDate?: string | null;
  position?: number;
};

function invalidateBoard(qc: QueryClient, boardId: string) {
  void qc.invalidateQueries({ queryKey: boardKey(boardId) });
  void qc.invalidateQueries({ queryKey: BOARDS_KEY });
}

function patchBoardCaches(qc: QueryClient, boardId: string, update: (board: Board) => Board) {
  qc.setQueryData<Board>(boardKey(boardId), (old) => (old ? update(old) : old));
  qc.setQueryData<Board[]>(BOARDS_KEY, (old) =>
    old?.map((board) => (board.id === boardId ? update(board) : board)),
  );
}

function removeTaskFromBoard(board: Board, taskId: number): Board {
  return {
    ...board,
    columns: board.columns.map((column) => ({
      ...column,
      tasks: column.tasks.filter((task) => task.id !== taskId),
    })),
  };
}

export function useBoards() {
  return useQuery<Board[]>({
    queryKey: BOARDS_KEY,
    queryFn: () => trpcClient.boards.getAll.query() as Promise<Board[]>,
  });
}

export function useBoard(id: string | undefined) {
  return useQuery<Board>({
    queryKey: boardKey(id ?? ""),
    queryFn: () => trpcClient.boards.getById.query({ id: id! }) as Promise<Board>,
    enabled: !!id,
  });
}

export function useCreateBoard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => trpcClient.boards.create.mutate({ name }),
    onSuccess: () => qc.invalidateQueries({ queryKey: BOARDS_KEY }),
  });
}

export function useUpdateBoard(boardId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: UpdateBoard) =>
      trpcClient.boards.update.mutate({ id: boardId, ...patch }),
    onSuccess: () => invalidateBoard(qc, boardId),
  });
}

export function useDeleteBoard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => trpcClient.boards.remove.mutate({ id }),
    onSuccess: (_data, boardId) => {
      qc.removeQueries({ queryKey: boardKey(boardId) });
      void qc.invalidateQueries({ queryKey: BOARDS_KEY });
    },
  });
}

export function useDuplicateBoard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => trpcClient.boards.duplicate.mutate({ id }),
    onSuccess: (dup) => {
      qc.invalidateQueries({ queryKey: BOARDS_KEY });
      return dup;
    },
  });
}

export function useAddColumn(boardId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => trpcClient.columns.create.mutate({ boardId, name }),
    onSuccess: () => invalidateBoard(qc, boardId),
  });
}

export function useUpdateColumn(boardId: string, columnId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => trpcClient.columns.update.mutate({ id: columnId, name }),
    onSuccess: () => invalidateBoard(qc, boardId),
  });
}

export function useDeleteColumn(boardId: string, columnId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => trpcClient.columns.remove.mutate({ id: columnId }),
    onSuccess: () => invalidateBoard(qc, boardId),
  });
}

export function useAddTask(boardId: string, columnId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Omit<CreateTask, "columnId">) =>
      trpcClient.tasks.create.mutate({ columnId, ...input }),
    onSuccess: () => invalidateBoard(qc, boardId),
  });
}

export function useUpdateTask(boardId: string, taskId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateTaskPatch) => trpcClient.tasks.update.mutate({ id: taskId, ...input }),
    onMutate: async (input) => {
      await Promise.all([
        qc.cancelQueries({ queryKey: boardKey(boardId) }),
        qc.cancelQueries({ queryKey: BOARDS_KEY }),
      ]);
      const previousBoard = qc.getQueryData<Board>(boardKey(boardId));
      const previousBoards = qc.getQueryData<Board[]>(BOARDS_KEY);
      patchBoardCaches(qc, boardId, (board) => ({
        ...board,
        columns: board.columns.map((column) => ({
          ...column,
          tasks: column.tasks.map((task) => (task.id === taskId ? { ...task, ...input } : task)),
        })),
      }));
      return { previousBoard, previousBoards };
    },
    onError: (_err, _vars, context) => {
      qc.setQueryData(boardKey(boardId), context?.previousBoard);
      qc.setQueryData(BOARDS_KEY, context?.previousBoards);
    },
    onSuccess: () => invalidateBoard(qc, boardId),
  });
}

export function useDeleteTask(boardId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => trpcClient.tasks.remove.mutate({ id }),
    onSuccess: (_data, taskId) => {
      patchBoardCaches(qc, boardId, (board) => removeTaskFromBoard(board, taskId));
      invalidateBoard(qc, boardId);
    },
  });
}

export function useMoveTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (variables: { boardId: string; taskId: number; toColumnId: string }) =>
      trpcClient.tasks.move.mutate(variables),
    onMutate: async (variables) => {
      await Promise.all([
        qc.cancelQueries({ queryKey: boardKey(variables.boardId) }),
        qc.cancelQueries({ queryKey: BOARDS_KEY }),
      ]);
      const previousBoard = qc.getQueryData<Board>(boardKey(variables.boardId));
      const previousBoards = qc.getQueryData<Board[]>(BOARDS_KEY);
      patchBoardCaches(qc, variables.boardId, (board) => {
        let moved: Task | undefined;
        const columns = board.columns.map((column) => {
          const found = column.tasks.find((task) => task.id === variables.taskId);
          if (found) {
            moved = found;
            return {
              ...column,
              tasks: column.tasks.filter((task) => task.id !== variables.taskId),
            };
          }
          return column;
        });
        if (!moved) return board;
        return {
          ...board,
          columns: columns.map((column) =>
            column.id === variables.toColumnId
              ? { ...column, tasks: [...column.tasks, moved as Task] }
              : column,
          ),
        };
      });
      return { previousBoard, previousBoards };
    },
    onError: (_err, variables, context) => {
      qc.setQueryData(boardKey(variables.boardId), context?.previousBoard);
      qc.setQueryData(BOARDS_KEY, context?.previousBoards);
    },
    onSettled: (_data, _error, variables) => {
      invalidateBoard(qc, variables.boardId);
    },
  });
}

export const COMMENTS_KEY = (taskId: number) => ["comments", taskId];

export function useComments(taskId: number) {
  return useQuery({
    queryKey: COMMENTS_KEY(taskId),
    queryFn: () => trpcClient.comments.getAll.query({ taskId }),
    enabled: !!taskId,
  });
}

export function useAddComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { taskId: number; body: string }) =>
      trpcClient.comments.create.mutate(input),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: COMMENTS_KEY(input.taskId) });
      const previous = qc.getQueryData(COMMENTS_KEY(input.taskId));
      return { previous };
    },
    onError: (_err, _vars, context) => {
      qc.setQueryData(COMMENTS_KEY(_vars.taskId), context?.previous);
    },
    onSettled: (_data, _error, input) => {
      qc.invalidateQueries({ queryKey: COMMENTS_KEY(input.taskId) });
    },
  });
}

export const CHECKLIST_KEY = (taskId: number) => ["checklist", taskId];

export function useChecklist(taskId: number) {
  return useQuery({
    queryKey: CHECKLIST_KEY(taskId),
    queryFn: () => trpcClient.checklists.get.query({ taskId }),
    enabled: !!taskId,
  });
}

export function useSetChecklist() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { taskId: number; done: number; total: number }) =>
      trpcClient.checklists.set.mutate(input),
    onSuccess: (_data, input) => {
      qc.invalidateQueries({ queryKey: CHECKLIST_KEY(input.taskId) });
    },
  });
}

export const MEMBERS_KEY = (boardId: string) => ["members", boardId];

export function useMembers(boardId: string) {
  return useQuery({
    queryKey: MEMBERS_KEY(boardId),
    queryFn: () => trpcClient.members.getAll.query({ boardId }),
    enabled: !!boardId,
  });
}

export function useAddMember(boardId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => trpcClient.members.add.mutate({ boardId, userId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: MEMBERS_KEY(boardId) });
      qc.invalidateQueries({ queryKey: ["board", boardId] });
    },
  });
}

export function useRemoveMember(boardId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => trpcClient.members.remove.mutate({ boardId, userId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: MEMBERS_KEY(boardId) });
      qc.invalidateQueries({ queryKey: ["board", boardId] });
    },
  });
}
