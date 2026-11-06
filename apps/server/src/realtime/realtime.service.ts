import { HttpException, Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { WebSocketServer } from "ws";
import type { Server as HttpServer } from "http";
import type { IncomingMessage } from "http";
import { WebSocket } from "ws";
import { ClientMessage, ServerMessage } from "@flow/shared";
import { verifyAccessToken, ACCESS_COOKIE } from "../auth/utils";
import { BoardsService } from "../boards/boards.service";
import { realtimeHub, type RealtimePublisher } from "./hub";

interface ClientSession {
  userId: string;
  accessToken: string;
  boardId?: string;
}

function getCookie(req: IncomingMessage, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  const match = header.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match ? match[1] : undefined;
}

@Injectable()
export class RealtimeService implements OnModuleDestroy, RealtimePublisher {
  private readonly logger = new Logger(RealtimeService.name);
  private wss: WebSocketServer | null = null;
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;

  private clients = new Map<WebSocket, ClientSession>();
  private userClients = new Map<string, Set<WebSocket>>();
  private boardClients = new Map<string, Set<WebSocket>>();
  private presence = new Map<string, Map<string, number>>();

  constructor(private boardsService: BoardsService) {
    realtimeHub.register(this);
  }

  attachHttpServer(httpServer: HttpServer): void {
    this.wss = new WebSocketServer({ server: httpServer, path: "/ws" });
    this.logger.log("WebSocket server listening on /ws");

    this.wss.on("connection", (ws: WebSocket, req: IncomingMessage) => this.onConnection(ws, req));

    this.startHeartbeat();
  }

  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      if (!this.wss) return;
      this.wss.clients.forEach((ws) => {
        const session = this.clients.get(ws);
        if (session && !verifyAccessToken(session.accessToken)) {
          ws.close(4001, "Session expired");
          return;
        }
        if (!(ws as unknown as { isAlive?: boolean }).isAlive) {
          return ws.terminate();
        }
        (ws as unknown as { isAlive?: boolean }).isAlive = false;
        ws.ping();
      });
    }, 30_000);
    if (this.wss) {
      this.wss.on("close", () => {
        if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
      });
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
    if (this.wss) this.wss.close();
  }

  publishToBoard(boardId: string, message: ServerMessage, excludeUserId?: string): void {
    const room = this.boardClients.get(boardId);
    if (!room) return;

    const payload = JSON.stringify(message);
    for (const client of room) {
      if (client.readyState !== WebSocket.OPEN) continue;
      if (excludeUserId && this.clients.get(client)?.userId === excludeUserId) continue;
      client.send(payload);
    }
  }

  publishToUser(userId: string, message: ServerMessage): void {
    const sockets = this.userClients.get(userId);
    if (!sockets) return;

    const payload = JSON.stringify(message);
    for (const client of sockets) {
      if (client.readyState === WebSocket.OPEN) client.send(payload);
    }
  }

  revokeBoardUser(boardId: string, userId: string): void {
    for (const ws of this.boardClients.get(boardId) ?? []) {
      const session = this.clients.get(ws);
      if (session?.userId === userId) {
        this.leaveBoard(ws, session, boardId);
        ws.close(4003, "Board access revoked");
      }
    }
  }

  private onConnection(ws: WebSocket, req: IncomingMessage): void {
    (ws as unknown as { isAlive?: boolean }).isAlive = true;
    ws.on("pong", () => {
      (ws as unknown as { isAlive?: boolean }).isAlive = true;
    });

    const token = getCookie(req, ACCESS_COOKIE);
    const user = token ? verifyAccessToken(token) : null;
    if (!user) {
      this.logger.warn("WebSocket connection rejected: no valid session");
      ws.close(4001, "Authentication required");
      return;
    }

    const origin = req.headers.origin;
    const allowedOrigin = new URL(process.env.WEB_URL ?? "http://localhost:3000").origin;
    if ((process.env.NODE_ENV === "production" && !origin) || (origin && origin !== allowedOrigin)) {
      this.logger.warn(`WebSocket connection rejected: origin ${origin}`);
      ws.close(4003, "Origin not allowed");
      return;
    }

    this.clients.set(ws, { userId: user.id, accessToken: token! });
    this.addUserClient(user.id, ws);

    this.logger.log(`WebSocket client connected: user=${user.id}`);

    ws.on("message", (raw: Buffer | string) => this.onMessage(ws, raw));
    ws.on("close", () => this.onClose(ws));
    ws.on("error", (err) => {
      this.logger.error(`WebSocket error for user=${user.id}`, err);
    });
  }

  private async onMessage(ws: WebSocket, raw: Buffer | string): Promise<void> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw as string);
    } catch {
      return;
    }

    const parsedMessage = ClientMessage.safeParse(parsed);
    if (!parsedMessage.success) return;
    const message = parsedMessage.data;
    const session = this.clients.get(ws);
    if (!session) return;

    try {
      if (message.type === "subscribe") {
        await this.handleSubscribe(ws, session, message.boardId);
      } else {
        this.handleUnsubscribe(ws, session, message.boardId);
      }
    } catch (err) {
      if (!(err instanceof HttpException && (err.getStatus() === 403 || err.getStatus() === 404))) {
        this.logger.error(`WebSocket message error (${message.type}):`, err);
      }
      try {
        ws.close(err instanceof HttpException && (err.getStatus() === 403 || err.getStatus() === 404)
          ? 4003 : 4000, "Subscription denied");
      } catch {
        /* ignore */
      }
    }
  }

  private async handleSubscribe(
    ws: WebSocket,
    session: ClientSession,
    boardId: string,
  ): Promise<void> {
    await this.boardsService.assertBoardAccess(boardId, session.userId);

    if (session.boardId === boardId && this.boardClients.get(boardId)?.has(ws)) {
      return;
    }

    if (session.boardId && session.boardId !== boardId) {
      this.leaveBoard(ws, session, session.boardId);
    }

    session.boardId = boardId;

    let room = this.boardClients.get(boardId);
    if (!room) {
      room = new Set();
      this.boardClients.set(boardId, room);
    }
    room.add(ws);

    let boardPresence = this.presence.get(boardId);
    if (!boardPresence) {
      boardPresence = new Map();
      this.presence.set(boardId, boardPresence);
    }
    const count = (boardPresence.get(session.userId) ?? 0) + 1;
    boardPresence.set(session.userId, count);
    if (count === 1) {
      this.publishToBoard(boardId, {
        type: "presence",
        boardId,
        userId: session.userId,
        online: true,
      });
    }

    const online = Array.from(boardPresence.entries())
      .filter(([userId, sockets]) => sockets > 0 && userId !== session.userId)
      .map(([userId]) => ({ userId, online: true }));
    this.send(ws, { type: "presence.snapshot", boardId, users: online });

    this.logger.log(`WebSocket subscribe: user=${session.userId} board=${boardId}`);
  }

  private handleUnsubscribe(ws: WebSocket, session: ClientSession, boardId: string): void {
    if (!session.boardId || session.boardId !== boardId) return;
    this.leaveBoard(ws, session, boardId);
    this.logger.log(`WebSocket unsubscribe: user=${session.userId} board=${boardId}`);
  }

  private leaveBoard(ws: WebSocket, session: ClientSession, boardId: string): void {
    const room = this.boardClients.get(boardId);
    if (room) {
      room.delete(ws);
      if (room.size === 0) this.boardClients.delete(boardId);
    }

    const boardPresence = this.presence.get(boardId);
    if (boardPresence) {
      const next = (boardPresence.get(session.userId) ?? 1) - 1;
      if (next <= 0) {
        boardPresence.delete(session.userId);
        this.publishToBoard(boardId, {
          type: "presence",
          boardId,
          userId: session.userId,
          online: false,
        });
      } else {
        boardPresence.set(session.userId, next);
      }
      if (boardPresence.size === 0) this.presence.delete(boardId);
    }

    if (session.boardId === boardId) session.boardId = undefined;
  }

  private onClose(ws: WebSocket): void {
    const session = this.clients.get(ws);
    if (!session) return;

    if (session.boardId) {
      this.leaveBoard(ws, session, session.boardId);
    }
    this.clients.delete(ws);
    this.removeUserClient(session.userId, ws);

    this.logger.log(`WebSocket client disconnected: user=${session.userId}`);
  }

  private addUserClient(userId: string, ws: WebSocket): void {
    let sockets = this.userClients.get(userId);
    if (!sockets) {
      sockets = new Set();
      this.userClients.set(userId, sockets);
    }
    sockets.add(ws);
  }

  private removeUserClient(userId: string, ws: WebSocket): void {
    const sockets = this.userClients.get(userId);
    if (!sockets) return;
    sockets.delete(ws);
    if (sockets.size === 0) this.userClients.delete(userId);
  }

  private send(ws: WebSocket, message: ServerMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }
}
