import "dotenv/config";
import http from "node:http";
import path from "node:path";
import fs from "node:fs";
import express from "express";
import cors from "cors";
import { Server } from "socket.io";
import { connectDb } from "./db.js";
import { Semantics } from "./game/semantics.js";
import { registerRooms } from "./game/rooms.js";
import { apiRouter } from "./routes.js";

const PORT = Number(process.env.PORT || 4000);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";

await connectDb();
const semantics = await new Semantics().init();

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json({ limit: "20kb" }));
app.use("/api", apiRouter(semantics));

// In production the built React app is served by the same Express server.
const dist = path.resolve("../client/dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api|socket\.io).*/, (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong." });
});

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: CLIENT_ORIGIN } });
registerRooms(io, semantics);

server.listen(PORT, () => console.log(`[server] listening on http://localhost:${PORT}`));
