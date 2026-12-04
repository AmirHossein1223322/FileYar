import express from "express";
import http from "node:http";
import cors from "cors";
import { Server } from "socket.io";

const app = express();
const httpServer = http.createServer(app);

app.use(cors());
app.use(express.json());

const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  },
  maxHttpBufferSize: 1e6
});

app.get("/", (req, res) => {
  res.json({
    app: "FileYar",
    status: "online",
    database: false,
    version: "1.0.0"
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    server: "online",
    database: "not_required",
    time: new Date().toISOString()
  });
});

io.on("connection", (socket) => {
  console.log("[CONNECTED]", socket.id);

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

    if (count >= 2) {
      socket.emit("room-error", "Room is full");
      return;
    }

    socket.data.roomCode = code;
    socket.join(code);

    socket.emit("room-joined", {
      code,
      initiator: count === 0
    });

    if (count === 1) {
      socket.to(code).emit("peer-joined");
    }

    console.log("[ROOM]", code, "Users:", count + 1);
  });

  socket.on("signal", (signal) => {
    const code = socket.data.roomCode;

    if (!code || !signal) return;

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
  });

  socket.on("disconnect", () => {
    const code = socket.data.roomCode;

    if (code) {
      socket.to(code).emit("peer-left");
    }

    console.log("[DISCONNECTED]", socket.id);
  });
});

const PORT = process.env.PORT || 3001;

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log("--------------------------------");
  console.log("FileYar Server Started");
  console.log("Port:", PORT);
  console.log("Database: Disabled");
  console.log("--------------------------------");
});
