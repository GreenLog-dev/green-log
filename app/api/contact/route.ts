import { NextRequest, NextResponse } from "next/server"
import nodemailer from "nodemailer"
import { logger } from "@/lib/logger"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function getEnv(name: string, required = true): string | null {
  const v = process.env[name]
  if (!v || !String(v).trim()) {
    if (required) return null
    return null
  }
  return String(v)
}

function sanitize(s: unknown, max = 2000) {
  return String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max)
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))

    // honeypot anti-bot
    if (body?.website) {
      return NextResponse.json({ ok: true }, { status: 200 })
    }

    const name = sanitize(body?.name, 120)
    const email = sanitize(body?.email, 180)
    const subject = sanitize(body?.subject, 180)
    const message = String(body?.message ?? "").trim().slice(0, 8000)
    const company = sanitize(body?.company, 180)
    const phone = sanitize(body?.phone, 80)

    if (!name || name.length < 2) {
      return NextResponse.json({ error: "Nom invalide" }, { status: 400 })
    }
    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Email invalide" }, { status: 400 })
    }
    if (!subject || subject.length < 3) {
      return NextResponse.json({ error: "Sujet invalide" }, { status: 400 })
    }
    if (!message || message.length < 10) {
      return NextResponse.json({ error: "Message trop court" }, { status: 400 })
    }

    const SMTP_HOST = getEnv("SMTP_HOST")
    const SMTP_PORT = getEnv("SMTP_PORT")
    const SMTP_USER = getEnv("SMTP_USER")
    const SMTP_PASS = getEnv("SMTP_PASS")
    const CONTACT_TO = getEnv("CONTACT_TO")

    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !CONTACT_TO) {
      return NextResponse.json(
        { error: "Email non configuré côté serveur (SMTP)." },
        { status: 500 }
      )
    }

    const portNum = Number(SMTP_PORT)
    const secure = portNum === 465

    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: portNum,
      secure,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    })

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      ""

    const fullSubject = `[GreenLog Contact] ${subject}`
    const text = [
      `Nom: ${name}`,
      `Email: ${email}`,
      company ? `Société: ${company}` : null,
      phone ? `Téléphone: ${phone}` : null,
      ip ? `IP: ${ip}` : null,
      "",
      "Message:",
      message,
    ]
      .filter(Boolean)
      .join("\n")

    await transporter.sendMail({
      from: `"GreenLog" <${SMTP_USER}>`,
      to: CONTACT_TO,
      replyTo: email,
      subject: fullSubject,
      text,
    })

    return NextResponse.json({ ok: true })
  } catch (error) {
    logger.error("api/contact", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}

