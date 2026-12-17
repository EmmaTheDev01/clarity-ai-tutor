export const config = {
  runtime: "edge",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_BODY_BYTES = 16_384;

function escapeHtml(input: unknown): string {
  return String(input ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;")
    .replace(/\//g, "&#x2F;");
}

function sanitizeHeader(input: unknown, maxLen: number): string {
  return String(input ?? "")
    .replace(/[\r\n\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function toGoogleCalDate(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function buildGoogleCalendarUrl(params: {
  title: string;
  details: string;
  startIso: string;
  endIso: string;
  guestEmail: string;
}): string {
  const qs = new URLSearchParams({
    action: "TEMPLATE",
    text: params.title,
    dates: `${toGoogleCalDate(params.startIso)}/${toGoogleCalDate(params.endIso)}`,
    details: params.details,
    add: params.guestEmail,
  });
  return `https://calendar.google.com/calendar/render?${qs.toString()}`;
}

/**
 * Optional FREE Google Calendar + Google Meet auto-creation.
 * Activates automatically when GOOGLE_REFRESH_TOKEN + CLIENT_ID + CLIENT_SECRET are set.
 */
async function tryCreateGoogleMeetEvent(params: {
  title: string;
  description: string;
  startIso: string;
  endIso: string;
  attendeeEmail: string;
}): Promise<{ meetUrl: string | null; calendarEventUrl: string | null }> {
  const clientId = process.env.CLIENT_ID || process.env.GOOGLE_CLIENT_ID || "";
  const clientSecret = process.env.CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || "";
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN || "";

  if (!clientId || !clientSecret || !refreshToken) {
    return { meetUrl: null, calendarEventUrl: null };
  }

  try {
    // 1. Exchange refresh token for short-lived access token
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
    if (!tokenRes.ok) return { meetUrl: null, calendarEventUrl: null };
    const tokenData = await tokenRes.json();
    const accessToken = tokenData?.access_token;
    if (!accessToken) return { meetUrl: null, calendarEventUrl: null };

    // 2. Create Calendar event with auto-generated Google Meet link & invite both parties
    const eventRes = await fetch(
      "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1&sendUpdates=all",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          summary: params.title,
          description: params.description,
          start: { dateTime: params.startIso },
          end: { dateTime: params.endIso },
          attendees: [
            { email: "emmanhabumugisha@gmail.com" },
            { email: params.attendeeEmail },
          ],
          conferenceData: {
            createRequest: {
              requestId: `purelearn-demo-${Date.now()}`,
              conferenceSolutionKey: { type: "hangoutsMeet" },
            },
          },
        }),
      },
    );

    if (!eventRes.ok) return { meetUrl: null, calendarEventUrl: null };
    const eventData = await eventRes.json();
    return {
      meetUrl: eventData?.hangoutLink || eventData?.conferenceData?.entryPoints?.[0]?.uri || null,
      calendarEventUrl: eventData?.htmlLink || null,
    };
  } catch {
    return { meetUrl: null, calendarEventUrl: null };
  }
}

export default async function handler(req: Request) {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const rawBody = await req.text();
    if (rawBody.length > MAX_BODY_BYTES) {
      return new Response(JSON.stringify({ error: "Payload too large" }), {
        status: 413,
        headers: { "Content-Type": "application/json" },
      });
    }

    const parsed = JSON.parse(rawBody || "{}");
    const name = sanitizeHeader(parsed?.name, 120);
    const email = sanitizeHeader(parsed?.email, 254).toLowerCase();
    const organization = sanitizeHeader(parsed?.organization, 160);
    const role = sanitizeHeader(parsed?.role, 80) || "Educator";
    const studentCount = sanitizeHeader(parsed?.studentCount, 40) || "50-200";
    const useCase = String(parsed?.useCase ?? "").replace(/\u0000/g, "").trim().slice(0, 2000);
    const startIso = sanitizeHeader(parsed?.startIso, 64);
    const timeZone = sanitizeHeader(parsed?.timeZone, 64) || "UTC";

    if (name.length < 2 || !EMAIL_RE.test(email) || organization.length < 2) {
      return new Response(JSON.stringify({ error: "Invalid demo request fields." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Default to tomorrow 10:00 UTC if no valid slot passed
    const parsedStart = startIso && !Number.isNaN(Date.parse(startIso))
      ? new Date(startIso)
      : new Date(Date.now() + 24 * 60 * 60 * 1000);
    const parsedEnd = new Date(parsedStart.getTime() + 30 * 60 * 1000);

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

    // 1. Try creating a direct Google Calendar + Google Meet event (free via Google Calendar API)
    const { meetUrl, calendarEventUrl } = await tryCreateGoogleMeetEvent({
      title: meetingTitle,
      description: meetingDesc,
      startIso: parsedStart.toISOString(),
      endIso: parsedEnd.toISOString(),
      attendeeEmail: email,
    });

    // Fallback 1-click Google Calendar template link pre-filled with the chosen slot & guest
    const addToCalendarUrl =
      calendarEventUrl ||
      buildGoogleCalendarUrl({
        title: meetingTitle,
        details: meetingDesc,
        startIso: parsedStart.toISOString(),
        endIso: parsedEnd.toISOString(),
        guestEmail: email,
      });

    // 2. Always send the demo request email to emmanhabumugisha@gmail.com via Resend
    const resendApiKey = process.env.RESEND_API_KEY || "";
    let emailDispatched = false;

    if (resendApiKey) {
      const formattedSlot = `${parsedStart.toUTCString()} (${timeZone})`;
      const safeName = escapeHtml(name);
      const safeEmail = escapeHtml(email);
      const safeOrg = escapeHtml(organization);
      const safeRole = escapeHtml(role);
      const safeSize = escapeHtml(studentCount);
      const safeSlot = escapeHtml(formattedSlot);
      const safeNotes = escapeHtml(useCase || "No additional notes provided.");

      const meetBlock = meetUrl
        ? `<div style="margin: 16px 0; padding: 14px; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px;">
            <strong style="font-size: 12px; color: #065f46; display: block; margin-bottom: 4px;">Google Meet Auto-Created</strong>
            <a href="${escapeHtml(meetUrl)}" style="color: #047857; font-weight: 600; font-size: 14px;">${escapeHtml(meetUrl)}</a>
           </div>`
        : `<div style="margin: 16px 0;">
            <a href="${escapeHtml(addToCalendarUrl)}" style="display: inline-block; background: #000000; color: #ffffff; padding: 10px 18px; border-radius: 9999px; text-decoration: none; font-size: 13px; font-weight: 600;">Add to Google Calendar &amp; Attach Google Meet</a>
           </div>`;

      const emailHtml = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e4e4e7; border-radius: 12px; background: #ffffff;">
          <div style="border-bottom: 1px solid #f4f4f5; padding-bottom: 16px; margin-bottom: 20px;">
            <span style="background: #000000; color: #ffffff; padding: 4px 10px; border-radius: 9999px; font-size: 11px; font-weight: 700; text-transform: uppercase;">PureLearn Demo Request</span>
            <h2 style="font-size: 20px; font-weight: 700; color: #09090b; margin: 12px 0 4px;">Live Demo Request: ${safeOrg}</h2>
            <p style="font-size: 13px; color: #71717a; margin: 0;">Requested slot: <strong>${safeSlot}</strong></p>
          </div>
          <div style="margin-bottom: 16px; font-size: 14px; color: #18181b; line-height: 1.6;">
            <div><strong>Name:</strong> ${safeName}</div>
            <div><strong>Email:</strong> <a href="mailto:${safeEmail}" style="color: #2563eb; text-decoration: none;">${safeEmail}</a></div>
            <div><strong>Organization:</strong> ${safeOrg}</div>
            <div><strong>Role / Learners:</strong> ${safeRole} (${safeSize})</div>
          </div>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; margin-bottom: 16px;">
            <strong style="font-size: 12px; text-transform: uppercase; color: #64748b; display: block; margin-bottom: 6px;">Notes</strong>
            <p style="font-size: 14px; color: #1e293b; margin: 0; white-space: pre-wrap;">${safeNotes}</p>
          </div>
          ${meetBlock}
          <div style="border-top: 1px solid #f4f4f5; padding-top: 14px; font-size: 12px; color: #a1a1aa; text-align: center;">
            Forwarded to emmanhabumugisha@gmail.com &bull; PureLearn.ai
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

    return new Response(
      JSON.stringify({
        ok: true,
        emailDispatched,
        meetUrl,
        addToCalendarUrl,
        startIso: parsedStart.toISOString(),
        endIso: parsedEnd.toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    );
  } catch {
    return new Response(JSON.stringify({ error: "Invalid request." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
}
