
module.exports = async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({
            message: "Method not allowed"
        });
    }

    try {
        const { url } = req.body || {};

        if (!url) {
            return res.status(400).json({
                message: "Please provide a website URL."
            });
        }

        let parsedUrl;

        try {
            parsedUrl = new URL(url);
        } catch {
            return res.status(400).json({
                message: "Invalid website URL."
            });
        }

        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
            return res.status(400).json({
                message: "Only HTTP and HTTPS URLs are supported."
            });
        }

        const hostname = parsedUrl.hostname.toLowerCase();

        let phishuntThreat = false;
        let urlhausThreat = false;
        let phishuntAvailable = false;
        let urlhausAvailable = false;

        // CHECK 1: PHISHUNT FEED
        try {
            const feedResponse = await fetch(
                "https://raw.githubusercontent.com/0xDanielLopez/phishunt-feed/main/feed.txt"
            );

            if (feedResponse.ok) {
                const feedText = await feedResponse.text();

                const domains = feedText
                    .split(/\r?\n/)
                    .map(line => line.trim().toLowerCase())
                    .filter(line => line && !line.startsWith("#"))
                    .map(line => {
                        try {
                            if (line.includes("://")) {
                                return new URL(line).hostname.toLowerCase();
                            }

                            return new URL("https://" + line).hostname.toLowerCase();
                        } catch {
                            return null;
                        }
                    })
                    .filter(Boolean);

                phishuntAvailable = true;

                phishuntThreat = domains.some(domain =>
                    hostname === domain ||
                    hostname === "www." + domain ||
                    domain === "www." + hostname
                );
            }
        } catch (error) {
            console.error("Phishunt error:", error.message);
        }

        // CHECK 2: URLHAUS
        const apiKey = process.env.URLHAUS_AUTH_KEY;

        if (apiKey) {
            try {
                const urlhausResponse = await fetch(
                    "https://urlhaus-api.abuse.ch/v1/url/",
                    {
                        method: "POST",
                        headers: {
                            "Auth-Key": apiKey,
                            "Content-Type": "application/x-www-form-urlencoded"
                        },
                        body: new URLSearchParams({
                            url: parsedUrl.href
                        })
                    }
                );

                if (urlhausResponse.ok) {
                    const data = await urlhausResponse.json();

                    if (data.query_status === "ok") {
                        urlhausThreat = true;
                        urlhausAvailable = true;
                    } else if (data.query_status === "no_results") {
                        urlhausAvailable = true;
                    }
                }
            } catch (error) {
                console.error("URLhaus error:", error.message);
            }
        }

        // FINAL RESULT
        if (phishuntThreat || urlhausThreat) {
            const sources = [];

            if (phishuntThreat) sources.push("Phishunt");
            if (urlhausThreat) sources.push("URLhaus");

            return res.status(200).json({
                threat: true,
                queryStatus: "results",
                sources,
                message:
                    "Potential threat detected by " +
                    sources.join(" and ") +
                    ". Avoid visiting this website."
            });
        }

        if (phishuntAvailable && urlhausAvailable) {
            return res.status(200).json({
                threat: false,
                queryStatus: "no_results",
                message:
                    "No known threat was found in the Phishunt or URLhaus databases. This does not guarantee that the website is safe."
            });
        }

        return res.status(200).json({
            threat: false,
            queryStatus: "inconclusive",
            message:
                "One or more threat databases could not be reached. The scan is incomplete, so the website cannot be confirmed safe."
        });

    } catch (error) {
        console.error("CyberShield scanner error:", error.message);

        return res.status(500).json({
            message: "Unable to complete the threat scan. Please try again later."
        });
    }
};
