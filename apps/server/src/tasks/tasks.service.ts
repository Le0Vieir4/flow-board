import { Injectable, NotFoundException } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { nextPosition, requireBoardMember } from "../common/board-access";
import { boardColumns, tasks, taskAssignees } from "../db/schema";
import { NotificationsService } from "../notifications/notifications.service";
import { realtimeHub } from "../realtime/hub";
import { getUserInfo } from "../realtime/user-info";

export interface TaskDetail {
  id: number;
  boardId: string;
  columnId: string;
  number: number;
  label: string;
  title: string;
  description: string | null;
  tag: string | null;
  assignees: string[];
  dueDate: string | null;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

function mapTask(row: typeof tasks.$inferSelect, assignees: string[]): TaskDetail {
  return {
    id: row.id,
    boardId: row.boardId,
    columnId: row.columnId,
    number: row.number,
    label: row.label,
    title: row.title,
    description: row.description ?? null,
    tag: row.tag ?? null,
    assignees,
    dueDate: row.dueDate ?? null,
    position: row.position,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

@Injectable()
export class TasksService {
  private async getTaskWithBoardAccess(taskId: number, userId: string) {
    const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId));
    if (!task) throw new NotFoundException("Task not found");
    await requireBoardMember(task.boardId, userId);
    return task;
  }

  private async getAssignees(taskId: number): Promise<string[]> {
    const rows = await db
      .select({ userId: taskAssignees.userId })
      .from(taskAssignees)
      .where(eq(taskAssignees.taskId, taskId));
    return rows.map((row) => row.userId);
  }

  private async setAssignees(taskId: number, assignees: string[] | undefined) {
    await db.delete(taskAssignees).where(eq(taskAssignees.taskId, taskId));
    if (assignees && assignees.length > 0) {
      const unique = [...new Set(assignees)];
      await db.insert(taskAssignees).values(
        unique.map((userId) => ({ taskId, userId } as typeof taskAssignees.$inferInsert)),
      );
    }
  }

  private async notifyAssignees(input: {
    actorId: string;
    boardId: string;
    task: { id: number; label: string; title: string };
    assignees: string[];
    kind: "assigned" | "created";
  }): Promise<void> {
    const notifications = new NotificationsService();
    for (const userId of input.assignees) {
      if (userId === input.actorId) continue;
      await notifications.create({
        userId,
        kind: input.kind,
        actorId: input.actorId,
        boardId: input.boardId,
        taskId: input.task.id,
        taskLabel: input.task.label,
        taskTitle: input.task.title,
      });
    }
  }

  async create(columnId: string, userId: string, input: { title: string; description?: string | null; tag?: string | null; assignees?: string[]; dueDate?: string | null; position?: number }): Promise<TaskDetail> {
    const [column] = await db.select().from(boardColumns).where(eq(boardColumns.id, columnId));
    if (!column) throw new NotFoundException("Column not found");
    const board = await requireBoardMember(column.boardId, userId);

    const numberRows = await db.select({ number: tasks.number }).from(tasks).where(eq(tasks.boardId, board.id));
    const number = numberRows.reduce((max, r) => Math.max(max, r.number), 0) + 1;
    const label = `${board.idPrefix}-${number}`;

    const columnTasks = await db.select({ position: tasks.position }).from(tasks).where(eq(tasks.columnId, columnId));
    const position = input.position ?? nextPosition(columnTasks);

    const [created] = await db
      .insert(tasks)
      .values({
        boardId: board.id,
        columnId,
        number,
        label,
        title: input.title,
        description: input.description ?? null,
        tag: input.tag ?? null,
        dueDate: input.dueDate ?? null,
        position,
      } as typeof tasks.$inferInsert)
      .returning();

    await this.setAssignees(created.id, input.assignees);
    const assignees = await this.getAssignees(created.id);

    realtimeHub.publishToBoard(board.id, {
      type: "board.changed",
      boardId: board.id,
      reason: "task.created",
      actorId: userId,
    });

    await this.notifyAssignees({
      actorId: userId,
      boardId: board.id,
      task: created,
      assignees,
      kind: "assigned",
    });

    return mapTask(created, assignees);
  }

  async update(taskId: number, userId: string, input: { title?: string; description?: string | null; tag?: string | null; assignees?: string[]; dueDate?: string | null; position?: number }): Promise<TaskDetail> {
    const task = await this.getTaskWithBoardAccess(taskId, userId);
    const previousAssignees = input.assignees !== undefined ? await this.getAssignees(taskId) : [];

    if (input.assignees !== undefined) await this.setAssignees(taskId, input.assignees);

    const values: Record<string, unknown> = { updatedAt: new Date() };
    if (input.title !== undefined) values.title = input.title;
    if (input.description !== undefined) values.description = input.description;
    if (input.tag !== undefined) values.tag = input.tag;
    if (input.dueDate !== undefined) values.dueDate = input.dueDate;
    if (input.position !== undefined) values.position = input.position;

    const [updated] = await db.update(tasks).set(values).where(eq(tasks.id, taskId)).returning();
    if (!updated) throw new NotFoundException("Task not found");

    const assignees = await this.getAssignees(taskId);
    const addedAssignees =
      input.assignees !== undefined ? assignees.filter((id) => !previousAssignees.includes(id)) : [];

    realtimeHub.publishToBoard(task.boardId, {
      type: "board.changed",
      boardId: task.boardId,
      reason: "task.updated",
      actorId: userId,
    });

    await this.notifyAssignees({
      actorId: userId,
      boardId: task.boardId,
      task: updated,
      assignees: addedAssignees,
      kind: "assigned",
    });

    return mapTask(updated, assignees);
  }

  async remove(taskId: number, userId: string): Promise<void> {
    const task = await this.getTaskWithBoardAccess(taskId, userId);
    await db.delete(tasks).where(eq(tasks.id, taskId));

    realtimeHub.publishToBoard(task.boardId, {
      type: "board.changed",
      boardId: task.boardId,
      reason: "task.deleted",
      actorId: userId,
    });
  }

  async move(boardId: string, taskId: number, toColumnId: string, userId: string): Promise<{ from: string; to: string }> {
    await requireBoardMember(boardId, userId);

    const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId));
    if (!task || task.boardId !== boardId) throw new NotFoundException("Task not found");

    const [fromColumn] = await db.select().from(boardColumns).where(eq(boardColumns.id, task.columnId));
    const [toColumn] = await db.select().from(boardColumns).where(eq(boardColumns.id, toColumnId));
    if (!toColumn || toColumn.boardId !== boardId) throw new NotFoundException("Target column not found");
    if (fromColumn.id === toColumnId) return { from: fromColumn.name, to: toColumn.name };

    const toTasks = await db.select({ position: tasks.position }).from(tasks).where(eq(tasks.columnId, toColumnId));
    const position = nextPosition(toTasks);

    await db.update(tasks).set({ columnId: toColumnId, position, updatedAt: new Date() }).where(eq(tasks.id, taskId));

    const assignees = await this.getAssignees(taskId);
    const notifications = new NotificationsService();
    for (const assignee of assignees) {
      if (assignee === userId) continue;
      await notifications.create({
        userId: assignee,
        kind: "moved",
        actorId: userId,
        boardId,
        taskId,
        taskLabel: task.label,
        taskTitle: task.title,
        columnName: toColumn.name,
      });
    }

    const actor = await getUserInfo(userId);
    realtimeHub.publishToBoard(boardId, {
      type: "task.moved",
      boardId,
      taskId,
      toColumnId,
      toColumnName: toColumn.name,
      userId,
      userName: actor.name,
      taskLabel: task.label,
      at: new Date().toISOString(),
    });

    return { from: fromColumn.name, to: toColumn.name };
  }
}
