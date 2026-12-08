import express from "express";
import http from "node:http";
import cors from "cors";
import { randomInt } from "node:crypto";
import { Server } from "socket.io";

const app = express();
const httpServer = http.createServer(app);

app.use(cors());
app.use(express.json());

const RECOVERY_MS = 120000;
const ROOM_EMPTY_TTL_MS = RECOVERY_MS + 10000;
const CLEANUP_INTERVAL_MS = 30000;

const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  },
  maxHttpBufferSize: 1e6,

  connectionStateRecovery: {
    maxDisconnectionDuration: RECOVERY_MS,
    skipMiddlewares: true
  }
});

const roomTimers = new Map();

app.get("/", (req, res) => {
  res.json({
    app: "FileYar",
    status: "online",
    database: false,
    version: "1.1.0",
    recovery: true
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    server: "online",
    database: "not_required",
    recovery: true,
    time: new Date().toISOString()
  });
});

function createCode() {
  let code;

  do {
    code = String(randomInt(100000, 1000000));
  } while (io.sockets.adapter.rooms.has(code));

  return code;
}

function clearRoomTimer(code) {
  const timer = roomTimers.get(code);

  if (timer) {
    clearTimeout(timer);
    roomTimers.delete(code);
  }
}

function scheduleRoomCleanup(code, disconnectedSocketId = null) {
  clearRoomTimer(code);

  const timer = setTimeout(() => {
    const room = io.sockets.adapter.rooms.get(code);

    if (room) {
      for (const id of [...room]) {
        if (id === disconnectedSocketId) continue;

        const peer = io.sockets.sockets.get(id);

        if (peer) {
          peer.emit("peer-left");
          delete peer.data.roomCode;
          delete peer.data.role;
          peer.leave(code);
        }
      }

      console.log("[ROOM EXPIRED]", code);
    }

    roomTimers.delete(code);
  }, ROOM_EMPTY_TTL_MS);

  timer.unref?.();
  roomTimers.set(code, timer);
}
io.on("connection", (socket) => {
  console.log(
    socket.recovered
      ? "[RECOVERED]"
      : "[CONNECTED]",
    socket.id
  );

  if (socket.recovered && socket.data.roomCode) {
    const code = socket.data.roomCode;

    clearRoomTimer(code);

    console.log("[SESSION RESTORED]", code);

    socket.emit("session-restored", {
      code,
      role: socket.data.role ?? null
    });

    socket.to(code).emit("peer-returned", {
      role: socket.data.role ?? null
    });

    console.log("[PEER RETURNED]", code);
  }

  socket.on("create-room", () => {
    if (socket.data.roomCode) return;

    const code = createCode();

    socket.data.roomCode = code;
    socket.data.role = "receiver";

    socket.join(code);
    clearRoomTimer(code);

    socket.emit("room-created", { code });

    console.log("[ROOM CREATED]", code);
  });

  socket.on("join-room", (code) => {
    if (
      typeof code !== "string" ||
      !/^[0-9]{6}$/.test(code)
    ) {
      socket.emit("room-error", "Invalid room code");
      return;
    }

    if (socket.data.roomCode) return;

    const room = io.sockets.adapter.rooms.get(code);
    const count = room?.size ?? 0;

    if (count === 0) {
      socket.emit("room-error", "Room not found");
      return;
    }

    if (count >= 2) {
      socket.emit("room-error", "Room is full");
      return;
    }

    clearRoomTimer(code);

    socket.data.roomCode = code;
    socket.data.role = "sender";

    socket.join(code);

    socket.emit("room-joined", {
      code,
      initiator: false
    });

    socket.to(code).emit("peer-joined");

    console.log("[ROOM JOINED]", code);
  });

  socket.on("signal", (signal) => {
    const code = socket.data.roomCode;

    if (!code || !signal || typeof signal !== "object") {
      return;
    }

    if (!["offer", "answer", "ice-candidate"].includes(signal.type)) {
      return;
    }

    socket.to(code).emit("signal", {
      type: signal.type,
      data: signal.data
    });
  });

  socket.on("leave-room", () => {
    const code = socket.data.roomCode;

    if (!code) return;

    socket.to(code).emit("peer-left");

    socket.leave(code);

    delete socket.data.roomCode;
    delete socket.data.role;

    const room = io.sockets.adapter.rooms.get(code);

    if (!room || room.size === 0) {
      scheduleRoomCleanup(code);
    }

    console.log("[ROOM LEFT]", code);
  });

  socket.on("disconnect", (reason) => {
    const code = socket.data.roomCode;

    if (code) {
      scheduleRoomCleanup(code, socket.id);
    }

    console.log(
      "[DISCONNECTED]",
      socket.id,
      reason
    );
  });
});

const PORT = Number(
  process.env.SERVER_PORT || process.env.PORT || 3001
);

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log("--------------------------------");
  console.log("FileYar Server Started");
  console.log("Port:", PORT);
  console.log("Database: Disabled");
  console.log("Session Recovery: Enabled");
  console.log("Recovery Window: 120 seconds");
  console.log("--------------------------------");
});
