import { defineConfig, loadEnv, type Plugin } from "vite";
import { TanStackRouterVite } from "@tanstack/router-plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import parseLinkHandler from "./api/parse-link";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function contactApiPlugin(env: Record<string, string>): Plugin {
  return {
    name: "contact-api-plugin",
    configureServer(server) {
      server.middlewares.use("/api/contact", (req, res) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Method not allowed" }));
          return;
        }

        const esc = (v: unknown) =>
          String(v ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#x27;")
            .replace(/\//g, "&#x2F;");
        const cleanHeader = (v: unknown, max: number) =>
          String(v ?? "").replace(/[\r\n\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

        let body = "";
        let tooLarge = false;
        req.on("data", (chunk) => {
          body += chunk;
          if (body.length > 16_384) {
            tooLarge = true;
            req.destroy();
          }
        });

        req.on("end", async () => {
          if (tooLarge) {
            res.statusCode = 413;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: "Payload too large" }));
            return;
          }
          try {
            const parsed = JSON.parse(body || "{}");
            const validTopics = new Set(["General", "Verification", "Partnerships", "Technical"]);
            const name = cleanHeader(parsed?.name, 120);
            const email = cleanHeader(parsed?.email, 254).toLowerCase();
            const rawTopic = cleanHeader(parsed?.topic, 40);
            const topic = validTopics.has(rawTopic) ? rawTopic : "General";
            const message = String(parsed?.message ?? "").replace(/\u0000/g, "").trim();

            if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || message.length < 5 || message.length > 4000) {
              res.statusCode = 400;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ error: "Invalid contact inquiry fields." }));
              return;
            }

            const resendApiKey = env.RESEND_API_KEY || process.env.RESEND_API_KEY || "";
            if (!resendApiKey) {
              res.statusCode = 500;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ error: "Missing RESEND_API_KEY environment variable" }));
              return;
            }

            const emailHtml = `
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e4e4e7; border-radius: 12px; background: #ffffff;">
                <div style="border-bottom: 1px solid #f4f4f5; padding-bottom: 16px; margin-bottom: 20px;">
                  <span style="background: #000000; color: #ffffff; padding: 4px 10px; border-radius: 9999px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">PureLearn Inquiry</span>
                  <h2 style="font-size: 20px; font-weight: 700; color: #09090b; margin: 12px 0 4px;">New Contact Inquiry: ${esc(topic)}</h2>
                  <p style="font-size: 13px; color: #71717a; margin: 0;">Received from PureLearn.ai Contact Form</p>
                </div>
                <div style="margin-bottom: 18px;">
                  <strong style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; color: #71717a; display: block; margin-bottom: 4px;">Sender Details</strong>
                  <p style="font-size: 15px; color: #09090b; margin: 0 0 4px; font-weight: 600;">${esc(name)}</p>
                  <p style="font-size: 14px; color: #3b82f6; margin: 0;"><a href="mailto:${esc(email)}" style="color: #2563eb; text-decoration: none;">${esc(email)}</a></p>
                </div>
                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
                  <strong style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; display: block; margin-bottom: 8px;">Message Content</strong>
                  <p style="font-size: 14px; color: #1e293b; line-height: 1.6; margin: 0; white-space: pre-wrap;">${esc(message)}</p>
                </div>
                <div style="border-top: 1px solid #f4f4f5; padding-top: 14px; font-size: 12px; color: #a1a1aa; text-align: center;">
                  Forwarded directly to emmanhabumugisha@gmail.com &bull; PureLearn.ai
                </div>
              </div>
            `;

            const resendRes = await fetch("https://api.resend.com/emails", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${resendApiKey.trim()}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                from: "PureLearn Inquiries <onboarding@resend.dev>",
                to: ["emmanhabumugisha@gmail.com"],
                reply_to: email,
                subject: `[PureLearn Inquiry] ${topic}: ${name}`,
                html: emailHtml,
                text: `Inquiry from ${name} (${email}) [${topic}]:\n\n${message}`,
              }),
            });

            const data = await resendRes.json();
            res.setHeader("Content-Type", "application/json");
            res.statusCode = resendRes.ok ? 200 : 400;
            res.end(JSON.stringify(data));
          } catch (err: any) {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: err?.message || "Internal server error" }));
          }
        });
      });

      server.middlewares.use("/api/demo", (req, res) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Method not allowed" }));
          return;
        }

        const esc = (v: unknown) =>
          String(v ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#x27;")
            .replace(/\//g, "&#x2F;");
        const cleanHeader = (v: unknown, max: number) =>
          String(v ?? "").replace(/[\r\n\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

        let body = "";
        let tooLarge = false;
        req.on("data", (chunk) => {
          body += chunk;
          if (body.length > 16_384) {
            tooLarge = true;
            req.destroy();
          }
        });

        req.on("end", async () => {
          if (tooLarge) {
            res.statusCode = 413;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: "Payload too large" }));
            return;
          }
          try {
            const parsed = JSON.parse(body || "{}");
            const name = cleanHeader(parsed?.name, 120);
            const email = cleanHeader(parsed?.email, 254).toLowerCase();
            const organization = cleanHeader(parsed?.organization, 160);
            const role = cleanHeader(parsed?.role, 80) || "Educator";
            const studentCount = cleanHeader(parsed?.studentCount, 40) || "50-200";
            const useCase = String(parsed?.useCase ?? "").replace(/\u0000/g, "").trim().slice(0, 2000);
            const startIso = cleanHeader(parsed?.startIso, 64);
            const timeZone = cleanHeader(parsed?.timeZone, 64) || "UTC";

            if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || organization.length < 2) {
              res.statusCode = 400;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ error: "Invalid demo request fields." }));
              return;
            }

            const parsedStart =
              startIso && !Number.isNaN(Date.parse(startIso))
                ? new Date(startIso)
                : new Date(Date.now() + 24 * 60 * 60 * 1000);
            const parsedEnd = new Date(parsedStart.getTime() + 30 * 60 * 1000);
            const toGCal = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

            const meetingTitle = `PureLearn.ai Live Demo — ${organization} (${name})`;
            const meetingDesc = [
              `Requester: ${name} (${email})`,
              `Organization: ${organization}`,
              `Role: ${role} | Learners: ${studentCount}`,
              `Timezone: ${timeZone}`,
              useCase ? `Notes: ${useCase}` : "",
            ]
              .filter(Boolean)
              .join("\n");

            let meetUrl: string | null = null;
            let calendarEventUrl: string | null = null;

            const clientId = env.CLIENT_ID || process.env.CLIENT_ID || "";
            const clientSecret = env.CLIENT_SECRET || process.env.CLIENT_SECRET || "";
            const refreshToken = env.GOOGLE_REFRESH_TOKEN || process.env.GOOGLE_REFRESH_TOKEN || "";

            if (clientId && clientSecret && refreshToken) {
              try {
                const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
                  method: "POST",
                  headers: { "Content-Type": "application/x-www-form-urlencoded" },
                  body: new URLSearchParams({
                    client_id: clientId,
                    client_secret: clientSecret,
                    refresh_token: refreshToken,
                    grant_type: "refresh_token",
                  }),
                });
                const tokenData = await tokenRes.json();
                if (tokenData?.access_token) {
                  const eventRes = await fetch(
                    "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1&sendUpdates=all",
                    {
                      method: "POST",
                      headers: {
                        Authorization: `Bearer ${tokenData.access_token}`,
                        "Content-Type": "application/json",
                      },
                      body: JSON.stringify({
                        summary: meetingTitle,
                        description: meetingDesc,
                        start: { dateTime: parsedStart.toISOString() },
                        end: { dateTime: parsedEnd.toISOString() },
                        attendees: [{ email: "emmanhabumugisha@gmail.com" }, { email }],
                        conferenceData: {
                          createRequest: {
                            requestId: `purelearn-demo-${Date.now()}`,
                            conferenceSolutionKey: { type: "hangoutsMeet" },
                          },
                        },
                      }),
                    },
                  );
                  if (eventRes.ok) {
                    const eventData = await eventRes.json();
                    meetUrl = eventData?.hangoutLink || eventData?.conferenceData?.entryPoints?.[0]?.uri || null;
                    calendarEventUrl = eventData?.htmlLink || null;
                  }
                }
              } catch {
                // Fall back to email + Google Calendar link
              }
            }

            const qs = new URLSearchParams({
              action: "TEMPLATE",
              text: meetingTitle,
              dates: `${toGCal(parsedStart)}/${toGCal(parsedEnd)}`,
              details: meetingDesc,
              add: email,
            });
            const addToCalendarUrl = calendarEventUrl || `https://calendar.google.com/calendar/render?${qs.toString()}`;

            const resendApiKey = env.RESEND_API_KEY || process.env.RESEND_API_KEY || "";
            let emailDispatched = false;
            if (resendApiKey) {
              const formattedSlot = `${parsedStart.toUTCString()} (${timeZone})`;
              const meetBlock = meetUrl
                ? `<div style="margin:16px 0;padding:14px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;"><strong style="font-size:12px;color:#065f46;display:block;margin-bottom:4px;">Google Meet Auto-Created</strong><a href="${esc(meetUrl)}" style="color:#047857;font-weight:600;font-size:14px;">${esc(meetUrl)}</a></div>`
                : `<div style="margin:16px 0;"><a href="${esc(addToCalendarUrl)}" style="display:inline-block;background:#000;color:#fff;padding:10px 18px;border-radius:9999px;text-decoration:none;font-size:13px;font-weight:600;">Add to Google Calendar &amp; Attach Google Meet</a></div>`;

              const emailHtml = `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e4e4e7;border-radius:12px;background:#fff;"><div style="border-bottom:1px solid #f4f4f5;padding-bottom:16px;margin-bottom:20px;"><span style="background:#000;color:#fff;padding:4px 10px;border-radius:9999px;font-size:11px;font-weight:700;text-transform:uppercase;">PureLearn Demo Request</span><h2 style="font-size:20px;font-weight:700;color:#09090b;margin:12px 0 4px;">Live Demo Request: ${esc(organization)}</h2><p style="font-size:13px;color:#71717a;margin:0;">Requested slot: <strong>${esc(formattedSlot)}</strong></p></div><div style="margin-bottom:16px;font-size:14px;color:#18181b;line-height:1.6;"><div><strong>Name:</strong> ${esc(name)}</div><div><strong>Email:</strong> <a href="mailto:${esc(email)}" style="color:#2563eb;text-decoration:none;">${esc(email)}</a></div><div><strong>Organization:</strong> ${esc(organization)}</div><div><strong>Role / Learners:</strong> ${esc(role)} (${esc(studentCount)})</div></div><div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;margin-bottom:16px;"><strong style="font-size:12px;text-transform:uppercase;color:#64748b;display:block;margin-bottom:6px;">Notes</strong><p style="font-size:14px;color:#1e293b;margin:0;white-space:pre-wrap;">${esc(useCase || "No additional notes provided.")}</p></div>${meetBlock}<div style="border-top:1px solid #f4f4f5;padding-top:14px;font-size:12px;color:#a1a1aa;text-align:center;">Forwarded to emmanhabumugisha@gmail.com &bull; PureLearn.ai</div></div>`;

              const resendRes = await fetch("https://api.resend.com/emails", {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${resendApiKey.trim()}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  from: "PureLearn Demos <onboarding@resend.dev>",
                  to: ["emmanhabumugisha@gmail.com"],
                  reply_to: email,
                  subject: `[PureLearn Demo] ${organization} — ${name}`,
                  html: emailHtml,
                  text: `${meetingDesc}\n\nRequested slot: ${formattedSlot}\n${meetUrl ? `Google Meet: ${meetUrl}` : `Add to Calendar: ${addToCalendarUrl}`}`,
                }),
              });
              emailDispatched = resendRes.ok;
            }

            res.setHeader("Content-Type", "application/json");
            res.statusCode = 200;
            res.end(
              JSON.stringify({
                ok: true,
                emailDispatched,
                meetUrl,
                addToCalendarUrl,
                startIso: parsedStart.toISOString(),
                endIso: parsedEnd.toISOString(),
              }),
            );
          } catch (err: any) {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: err?.message || "Internal server error" }));
          }
        });
      });

      let cachedDevDbKey: string | null = null;
      let cachedDevDbKeyAt = 0;
      const resolveDevGeminiKey = async (): Promise<string> => {
        const now = Date.now();
        if (cachedDevDbKey && now - cachedDevDbKeyAt < 60_000) {
          return cachedDevDbKey;
        }
        const sbUrl = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "").trim();
        const sbKey = (
          env.SUPABASE_SERVICE_ROLE_KEY ||
          process.env.SUPABASE_SERVICE_ROLE_KEY ||
          env.SUPABASE_ANON_KEY ||
          env.VITE_SUPABASE_ANON_KEY ||
          ""
        ).trim();
        if (sbUrl && sbKey) {
          try {
            const r = await fetch(
              `${sbUrl.replace(/\/$/, "")}/rest/v1/system_settings?select=key,value&key=in.(gemini_api_key,system_api_key)`,
              { headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` } },
            );
            if (r.ok) {
              const rows: any = await r.json();
              const found = Array.isArray(rows) ? rows.find((row: any) => row?.value && String(row.value).trim()) : null;
              if (found?.value) {
                cachedDevDbKey = String(found.value).trim();
                cachedDevDbKeyAt = now;
                return cachedDevDbKey;
              }
            }
          } catch {
            // fall back to env
          }
        }
        return (env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY || process.env.GEMINI_API_KEY || "").trim();
      };

      // Server-side YouTube & Web Link parser (/api/parse-link) matching Vercel Edge runtime
      server.middlewares.use("/api/parse-link", (req, res) => {
        if (req.method === "OPTIONS") {
          res.statusCode = 204;
          res.end();
          return;
        }
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Method not allowed" }));
          return;
        }

        let body = "";
        req.on("data", (chunk) => {
          body += chunk;
        });

        req.on("end", async () => {
          try {
            const webReq = new Request("http://localhost:8080/api/parse-link", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Origin: req.headers.origin || "http://localhost:8080",
              },
              body,
            });
            const webRes = await parseLinkHandler(webReq);
            res.statusCode = webRes.status;
            webRes.headers.forEach((value, key) => {
              res.setHeader(key, value);
            });
            res.end(await webRes.text());
          } catch (err: any) {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: err?.message || "Link parser failed" }));
          }
        });
      });

      // Server-side AI proxy (/api/ai) so browser Network tab never sees generativelanguage.googleapis.com or API keys
      server.middlewares.use("/api/ai", (req, res) => {
        if (req.method === "OPTIONS") {
          res.statusCode = 204;
          res.end();
          return;
        }
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Method not allowed" }));
          return;
        }

        let body = "";
        req.on("data", (chunk) => {
          body += chunk;
        });

        req.on("end", async () => {
          try {
            const parsed = JSON.parse(body || "{}");
            const model = String(parsed?.model || "gemini-3.5-flash").trim();
            const stream = Boolean(parsed?.stream);
            const payload = parsed?.payload;

            if (!/^[a-zA-Z0-9._-]{3,64}$/.test(model) || !payload || typeof payload !== "object") {
              res.statusCode = 400;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ error: "Invalid AI request payload." }));
              return;
            }

            const apiKey = await resolveDevGeminiKey();

            if (!apiKey) {
              res.statusCode = 500;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ error: "AI service API key is not configured on server." }));
              return;
            }

            const fallbackChain = Array.from(
              new Set([
                model,
                "gemini-3.5-flash",
                "gemini-3.5-flash-lite",
                "gemini-2.5-flash",
                "gemini-flash-lite-latest",
              ]),
            );

            let lastRes: Response | null = null;

            for (const candidate of fallbackChain) {
              const upstreamUrl = stream
                ? `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidate)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`
                : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidate)}:generateContent?key=${encodeURIComponent(apiKey)}`;

              const upstreamRes = await fetch(upstreamUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
              });

              if (upstreamRes.ok) {
                if (stream && upstreamRes.body) {
                  res.statusCode = upstreamRes.status;
                  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
                  res.setHeader("Cache-Control", "no-cache, no-transform");
                  res.setHeader("X-AI-Model", candidate);
                  const reader = upstreamRes.body.getReader();
                  while (true) {
                    const { value, done } = await reader.read();
                    if (done) break;
                    if (value) res.write(Buffer.from(value));
                  }
                  res.end();
                  return;
                }

                const text = await upstreamRes.text();
                res.statusCode = upstreamRes.status;
                res.setHeader("Content-Type", "application/json; charset=utf-8");
                res.setHeader("X-AI-Model", candidate);
                res.end(text);
                return;
              }

              lastRes = upstreamRes;
              if (upstreamRes.status !== 503 && upstreamRes.status !== 429 && upstreamRes.status !== 404) {
                break;
              }
            }

            const text = lastRes ? await lastRes.text() : JSON.stringify({ error: "AI gateway unavailable." });
            res.statusCode = lastRes?.status || 503;
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.end(text);
          } catch (err: any) {
            res.statusCode = 502;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: err?.message || "AI gateway request failed." }));
          }
        });
      });

      // Server-side Studio Neural TTS proxy (/api/tts) for realistic human-like podcast voices in local dev
      server.middlewares.use("/api/tts", (req, res) => {
        if (req.method === "OPTIONS") {
          res.statusCode = 204;
          res.end();
          return;
        }
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Method not allowed" }));
          return;
        }

        let body = "";
        req.on("data", (chunk) => {
          body += chunk;
        });

        req.on("end", async () => {
          try {
            const parsed = JSON.parse(body || "{}");
            const rawTurns = Array.isArray(parsed?.turns)
              ? parsed.turns
                  .filter((t: any) => t && typeof t.text === "string" && t.text.trim())
                  .map((t: any) => ({
                    speaker: String(t.speaker || "Host").trim().slice(0, 32),
                    text: String(t.text).trim().slice(0, 2000),
                  }))
              : [];
            const rawText = String(parsed?.text || "").trim();
            const text = (rawText || rawTurns.map((t: any) => `${t.speaker}: ${t.text}`).join("\n")).slice(0, 14000);
            if (!text) {
              res.statusCode = 400;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ error: "Text is required for speech synthesis." }));
              return;
            }

            const validVoices = new Set(["Kore", "Puck", "Fenrir", "Aoede", "Zephyr", "Charon", "Leda", "Orus"]);
            const requestedVoice = String(parsed?.voiceName || "Aoede").trim();
            const voiceName = validVoices.has(requestedVoice) ? requestedVoice : "Aoede";

            const multiSpeakers = Array.isArray(parsed?.speakers)
              ? parsed.speakers
                  .filter((s: any) => s && typeof s.speaker === "string" && s.speaker.trim())
                  .slice(0, 2)
                  .map((s: any) => ({
                    speaker: s.speaker.trim().slice(0, 32),
                    voiceConfig: {
                      prebuiltVoiceConfig: {
                        voiceName: validVoices.has(String(s.voiceName || "").trim())
                          ? String(s.voiceName).trim()
                          : "Aoede",
                      },
                    },
                  }))
              : [];

            const speechConfig =
              multiSpeakers.length === 2
                ? { multiSpeakerVoiceConfig: { speakerVoiceConfigs: multiSpeakers } }
                : { voiceConfig: { prebuiltVoiceConfig: { voiceName } } };

            const apiKey = await resolveDevGeminiKey();

            if (!apiKey) {
              res.statusCode = 500;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ error: "TTS API key is not configured on server." }));
              return;
            }

            const MODEL_RE = /^[a-zA-Z0-9._-]{3,64}$/;
            const reqModel = typeof parsed?.model === "string" && MODEL_RE.test(parsed.model.trim()) ? parsed.model.trim() : "";
            const envModel = (env.GEMINI_TTS_MODEL || env.VITE_GEMINI_TTS_MODEL || process.env.GEMINI_TTS_MODEL || "").trim();
            const ttsModels = Array.from(
              new Set(
                [
                  reqModel,
                  MODEL_RE.test(envModel) ? envModel : "",
                  "gemini-3.8-flash-tts",
                  "gemini-2.5-flash-preview-tts",
                  "gemini-2.5-pro-preview-tts",
                ].filter(Boolean),
              ),
            );
            let base64Audio: string | undefined;
            let mimeType = "";
            let winningModel = "";
            let lastStatus = 502;
            let lastDetail = "";

            for (const ttsModel of ttsModels) {
              const upstreamUrl = `https://generativelanguage.googleapis.com/v1beta/models/${ttsModel}:generateContent?key=${encodeURIComponent(apiKey)}`;
              const isGemini3Tts = /^gemini-3/i.test(ttsModel);
              const partsPayload =
                multiSpeakers.length === 2 && isGemini3Tts && rawTurns.length > 0
                  ? rawTurns.map((t: any) => ({
                      text: t.text,
                      speech_metadata: { speaker: t.speaker },
                    }))
                  : [{ text }];

              const upstreamRes = await fetch(upstreamUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  contents: [{ role: "user", parts: partsPayload }],
                  generationConfig: {
                    responseModalities: ["AUDIO"],
                    speechConfig,
                  },
                }),
              });

              if (!upstreamRes.ok) {
                lastStatus = upstreamRes.status;
                lastDetail = (await upstreamRes.text().catch(() => "")).slice(0, 300);
                continue;
              }
              const json: any = await upstreamRes.json();
              const audioPart = json?.candidates?.[0]?.content?.parts?.find((p: any) => p?.inlineData?.data);
              if (audioPart?.inlineData?.data) {
                base64Audio = audioPart.inlineData.data;
                mimeType = String(audioPart.inlineData.mimeType || "").toLowerCase();
                winningModel = ttsModel;
                break;
              }
            }

            if (!base64Audio) {
              res.statusCode = lastStatus;
              res.setHeader("Content-Type", "application/json");
              res.end(
                JSON.stringify({
                  error:
                    lastStatus === 429
                      ? "Daily neural voice quota reached on Gemini Free Tier."
                      : "Neural TTS did not return audio.",
                  detail: lastDetail,
                }),
              );
              return;
            }

            const pcmBytes = Buffer.from(base64Audio, "base64");
            let outBuffer: Buffer = pcmBytes;
            let outContentType = "audio/wav";

            if (mimeType.includes("mp3") || mimeType.includes("mpeg")) {
              outContentType = "audio/mpeg";
            } else if (mimeType.includes("ogg")) {
              outContentType = "audio/ogg";
            } else if (!mimeType.includes("wav")) {
              const rateMatch = mimeType.match(/rate=(\d+)/);
              const sampleRate = rateMatch ? Number(rateMatch[1]) || 24000 : 24000;
              const header = Buffer.alloc(44);
              const dataSize = pcmBytes.length;
              header.write("RIFF", 0);
              header.writeUInt32LE(36 + dataSize, 4);
              header.write("WAVE", 8);
              header.write("fmt ", 12);
              header.writeUInt32LE(16, 16);
              header.writeUInt16LE(1, 20);
              header.writeUInt16LE(1, 22);
              header.writeUInt32LE(sampleRate, 24);
              header.writeUInt32LE(sampleRate * 2, 28);
              header.writeUInt16LE(2, 32);
              header.writeUInt16LE(16, 34);
              header.write("data", 36);
              header.writeUInt32LE(dataSize, 40);
              outBuffer = Buffer.concat([header, pcmBytes]);
            }

            res.statusCode = 200;
            res.setHeader("Content-Type", outContentType);
            res.setHeader("Cache-Control", "private, max-age=3600");
            res.setHeader("X-TTS-Model", winningModel);
            res.setHeader("Access-Control-Expose-Headers", "X-TTS-Model");
            res.end(outBuffer);
          } catch (err: any) {
            res.statusCode = 502;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: err?.message || "Neural TTS gateway error." }));
          }
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    base: "/",
    plugins: [
      tailwindcss(),
      TanStackRouterVite({ autoCodeSplitting: true }),
      viteReact(),
      contactApiPlugin(env),
    ].filter(Boolean),
    css: {
      transformer: "lightningcss",
    },
    resolve: {
      tsconfigPaths: true,
      alias: {
        "@": resolve(__dirname, "./src"),
      },
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
      ],
      ignoreOutdatedRequests: true,
    },
    build: {
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) return;
            if (id.includes("recharts") || id.includes("d3-")) return "vendor-charts";
            if (id.includes("katex")) return "vendor-katex";
            if (id.includes("@supabase")) return "vendor-supabase";
            if (id.includes("@radix-ui")) return "vendor-radix";
            if (id.includes("lucide-react")) return "vendor-icons";
            if (id.includes("@tanstack")) return "vendor-tanstack";
            if (id.includes("pdfjs-dist") || id.includes("mammoth") || id.includes("jszip")) return "vendor-docs";
          },
        },
      },
    },
    server: {
      host: "::",
      port: 8080,
      watch: {
        awaitWriteFinish: {
          stabilityThreshold: 1000,
          pollInterval: 100,
        },
      },
    },
  };
});
