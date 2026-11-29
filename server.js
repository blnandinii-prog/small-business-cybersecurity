
const express = require("express");
const path = require("path");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

// Parse incoming JSON requests
app.use(express.json());

// Serve the CyberShield website
app.use(express.static(path.join(__dirname, "public")));

// Connect the URL analysis API
app.post("/api/analyse", async (req, res) => {
    try {
        const handler = require("./api/analyse");
        await handler(req, res);
    } catch (error) {
        console.error("Analysis API error:", error);
        if (!res.headersSent) {
            res.status(500).json({
                message: "Unable to analyse the website."
            });
        }
    }
});

// Connect the security checkup API
app.post("/api/security-checkup", async (req, res) => {
    try {
        const handler = require("./api/security-checkup");
        await handler(req, res);
    } catch (error) {
        console.error("Security checkup API error:", error);
        if (!res.headersSent) {
            res.status(500).json({
                message: "Unable to complete the security checkup."
            });
        }
    }
});

// Send the homepage
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Start the local server
app.listen(PORT, () => {
    console.log(`CyberShield is running at http://localhost:${PORT}`);
});
