const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (req, res) => {
    res.json({
        application: "GkChat Community",
        version: "1.0.0",
        status: "online"
    });
});

app.listen(PORT, "0.0.0.0", () => {
    console.log("----------------------------------");
    console.log("       GKCHAT COMMUNITY");
    console.log("----------------------------------");
    console.log(`Servidor: http://localhost:${PORT}`);
});
