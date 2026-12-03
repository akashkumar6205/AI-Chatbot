require('dotenv').config();
const app = require("./src/app");
const { createServer } = require("http");
const { Server } = require("socket.io");
const generateResponse = require("./src/service/ai.service");

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST"],
    }
});

const chatHistory = [
]

io.on("connection", (socket) => {
    console.log("a user is connected");

    socket.on("disconnect", () => {
        console.log("user disconnected");
    })

    socket.on("ai-message", async (data) => {
        if (typeof data !== "string" || !data.trim()) return;

        console.log("Recived AI message: ", data);

        chatHistory.push({
            role: "user",
            parts: [{ text: data }],
        });

        try {
            const response = await generateResponse(chatHistory);

            chatHistory.push({
                role: "model",
                parts: [{ text: response }]
            });

            socket.emit("ai-message-response", { response });
        } catch (error) {
            chatHistory.pop();
            console.error("Failed to generate AI response:", error);
            socket.emit("ai-message-error", {
                message: "Failed to generate AI response. Please check the server logs and API configuration.",
            });
        }
    })
});

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => {
    console.log(`server is running at port ${PORT}`);

})