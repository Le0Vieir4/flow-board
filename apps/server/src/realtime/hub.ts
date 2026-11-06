import type { ServerMessage } from "@flow/shared";

export interface RealtimePublisher {
  publishToBoard(boardId: string, message: ServerMessage, excludeUserId?: string): void;
  publishToUser(userId: string, message: ServerMessage): void;
  revokeBoardUser(boardId: string, userId: string): void;
}

class RealtimeHub {
  private publisher: RealtimePublisher | null = null;

  register(publisher: RealtimePublisher): void {
    this.publisher = publisher;
  }

  publishToBoard(boardId: string, message: ServerMessage, excludeUserId?: string): void {
    this.publisher?.publishToBoard(boardId, message, excludeUserId);
  }

  publishToUser(userId: string, message: ServerMessage): void {
    this.publisher?.publishToUser(userId, message);
  }

  revokeBoardUser(boardId: string, userId: string): void {
    this.publisher?.revokeBoardUser(boardId, userId);
  }
}

export const realtimeHub = new RealtimeHub();
