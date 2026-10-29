import { Injectable, NotFoundException } from "@nestjs/common";
import { eq, desc } from "drizzle-orm";
import { db } from "../db";
import { requireBoardMember } from "../common/board-access";
import { comments, taskAssignees, tasks } from "../db/schema";
import { NotificationsService } from "../notifications/notifications.service";
import { realtimeHub } from "../realtime/hub";
import { getUserInfo } from "../realtime/user-info";

export interface CommentDetail {
  id: string;
  taskId: number;
  userId: string;
  body: string;
  at: string;
}

function mapComment(row: typeof comments.$inferSelect): CommentDetail {
  return {
    id: row.id,
    taskId: row.taskId,
    userId: row.userId,
    body: row.body,
    at: row.createdAt.toISOString(),
  };
}

@Injectable()
export class CommentsService {
  private async getTaskWithBoardAccess(taskId: number, userId: string) {
    const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId));
    if (!task) throw new NotFoundException("Task not found");
    await requireBoardMember(task.boardId, userId);
    return task;
  }

  async create(input: { taskId: number; userId: string; body: string }): Promise<CommentDetail> {
    const task = await this.getTaskWithBoardAccess(input.taskId, input.userId);

    const [created] = await db
      .insert(comments)
      .values({
        taskId: input.taskId,
        userId: input.userId,
        body: input.body,
      } as typeof comments.$inferInsert)
      .returning();

    const assignees = await db
      .select({ userId: taskAssignees.userId })
      .from(taskAssignees)
      .where(eq(taskAssignees.taskId, input.taskId));
    const notifications = new NotificationsService();
    for (const assignee of assignees) {
      if (assignee.userId === input.userId) continue;
      await notifications.create({
        userId: assignee.userId,
        kind: "comment",
        actorId: input.userId,
        boardId: task.boardId,
        taskId: task.id,
        taskLabel: task.label,
        taskTitle: task.title,
      });
    }

    const actor = await getUserInfo(input.userId);
    realtimeHub.publishToBoard(task.boardId, {
      type: "comment.created",
      boardId: task.boardId,
      taskId: task.id,
      commentId: created.id,
      userId: input.userId,
      userName: actor.name,
      userColor: actor.color,
      taskLabel: task.label,
      body: created.body,
      at: created.createdAt.toISOString(),
    });

    return mapComment(created);
  }

  async findAll(taskId: number, userId: string): Promise<CommentDetail[]> {
    await this.getTaskWithBoardAccess(taskId, userId);

    const rows = await db
      .select()
      .from(comments)
      .where(eq(comments.taskId, taskId))
      .orderBy(desc(comments.createdAt));

    return rows.map(mapComment);
  }
}
