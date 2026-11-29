require('dotenv').config();
const app = require("./src/app");
const { createServer } = require("http");
const { Server } = require("socket.io");
const generateResponse = require("./src/service/ai.service");

const httpServer = createServer(app);
const io = new Server(httpServer, { });

io.on("connection", (socket) => {
    console.log("a user is connected"); 

    socket.on("disconnect", () => {
        console.log("user disconnected"); 
    })

    socket.on("ai-message", async (data) => {
        console.log("Recived AI message", data.prompt);
        const response = await generateResponse(data.prompt);
        console.log("AI Response", response);
        socket.emit("ai-message-response", {response});
    })
});

httpServer.listen(3000, () =>{
    console.log("server is running at port 3000 ");
})