import cookieParser from "cookie-parser";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "./trpc/router";
import { createContext } from "./trpc/init";
import { RealtimeService } from "./realtime/realtime.service";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix("api");
  app.use(cookieParser());
  app.enableCors({
    origin: process.env.WEB_URL ?? "http://localhost:3000",
    credentials: true,
  });

  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext: ({ req, res }) => createContext({ req, res }),
      allowMethodOverride: true,
    }),
  );

  const realtimeService = app.get(RealtimeService);
  realtimeService.attachHttpServer(app.getHttpServer());

  const port = Number(process.env.PORT ?? 8000);
  console.log(`Server is running on port ${port}`);
  await app.listen(port);
}

bootstrap();
