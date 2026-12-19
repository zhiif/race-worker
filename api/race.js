export default async function handler(req, res) {
  if (req.method === "GET") {
    return res.status(200).send("Race Worker OK");
  }

  if (req.method !== "POST") {
    return res.status(405).send("Method not allowed");
  }

  if (!process.env.DISCORD_WEBHOOK_URL) {
    return res.status(500).json({
      ok: false,
      error: "DISCORD_WEBHOOK_URL belum dikonfigurasi"
    });
  }

  function normalizeUrl(value) {
    const text = String(value || "").trim();
    if (!text) return "";
    return /^https?:\/\//i.test(text) ? text : "https://" + text;
  }

  try {
    const data = typeof req.body === "string"
      ? JSON.parse(req.body)
      : req.body || {};

    const title = [
      data.mode,
      data.map,
      data.promoter ? "BY " + data.promoter : "",
      data.prizePool ? "PRIZEPOOL " + data.prizePool : "",
      data.winners ? "DIAMBIL " + data.winners : ""
    ].filter(Boolean).join(" ");

    const rules = [
      ...(Array.isArray(data.rules) ? data.rules : []),
      data.rulesExtra
    ].filter(Boolean)
      .map(rule => "• " + String(rule))
      .join("\n") || "—";

    const tag = String(data.tagRole || "").trim();
    let content = "";
    const allowedMentions = { parse: [], roles: [] };

    if (tag === "@everyone") {
      content = "@everyone";
      allowedMentions.parse = ["everyone"];
    } else if (/^\d+$/.test(tag)) {
      content = "<@&" + tag + ">";
      allowedMentions.roles = [tag];
    } else if (/^<@&\d+>$/.test(tag)) {
      content = tag;
      allowedMentions.roles = [tag.match(/\d+/)[0]];
    }

    const tagLabel = tag === "@everyone"
      ? "@everyone"
      : /^\d+$/.test(tag)
        ? "<@&" + tag + ">"
        : /^<@&\d+>$/.test(tag)
          ? tag
          : "—";

    const povUrl = normalizeUrl(data.povUrl);
    const privateServerUrl = normalizeUrl(data.privateServer);

    const pov = povUrl
      ? "[" + (data.povName || "Lihat POV Caster") + "](" + povUrl + ")"
      : (data.povName || "—");

    const privateServer = privateServerUrl
      ? "[GABUNG PRIVATE SERVER](" + privateServerUrl + ")"
      : "—";

    const bannerResponse = await fetch(process.env.DISCORD_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "SILENTIA OBSTACLE",
        embeds: [{
          color: 0x8B5CF6,
          image: {
            url: "https://raw.githubusercontent.com/zhiif/race-worker/refs/heads/main/silentia.png"
          }
        }]
      })
    });

    if (!bannerResponse.ok) {
      const bannerError = await bannerResponse.text();
      return res.status(502).json({
        ok: false,
        error: "Banner Discord gagal",
        status: bannerResponse.status,
        detail: bannerError.slice(0, 300)
      });
    }

    const payload = {
      username: "SILENTIA OBSTACLE",
      content,
      allowed_mentions: allowedMentions,
      embeds: [{
        color: 0x8B5CF6,
        author: {
          name: "SILENTIA OBSTACLE • RACE ANNOUNCEMENT"
        },
        title: "🏁 " + (title || "Race Announcement"),
        description: "Race announcement resmi.",
        fields: [
          {
            name: "🔁 LAP / SESI",
            value: String(data.lapSesi || "—"),
            inline: false
          },
          {
            name: "🗓️ START",
            value: String(data.start || "—"),
            inline: false
          },
          {
            name: "📣 TAG",
            value: tagLabel,
            inline: false
          },
          {
            name: "📜 RULES",
            value: rules.slice(0, 1024),
            inline: false
          },
          {
            name: "🎥 POV CASTER",
            value: pov.slice(0, 1024),
            inline: false
          },
          {
            name: "🔗 PRIVATE SERVER",
            value: privateServer.slice(0, 1024),
            inline: false
          }
        ],
        footer: {
          text: "SILENTIA OBSTACLE • Race Announcement"
        },
        timestamp: new Date().toISOString()
      }]
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    let discordResponse;

    try {
      discordResponse = await fetch(process.env.DISCORD_WEBHOOK_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!discordResponse.ok) {
      const errorBody = await discordResponse.text();
      return res.status(502).json({
        ok: false,
        error: "Discord webhook gagal",
        status: discordResponse.status,
        detail: errorBody.slice(0, 300)
      });
    }

    return res.status(200).json({
      ok: true,
      message: "Announcement berhasil dikirim ke Discord"
    });
  } catch (error) {
    return res.status(500).json({
      ok: false,
      error: String(error)
    });
  }
}
