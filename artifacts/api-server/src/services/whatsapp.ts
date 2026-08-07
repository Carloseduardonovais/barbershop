/**
 * WhatsApp Notification Service
 * ─────────────────────────────
 * Isolated service layer for WhatsApp communication.
 * Currently uses Evolution API (self-hosted).
 * Designed so the provider can be swapped to the Official Meta API
 * with zero changes outside this file — callers only use sendMessage().
 *
 * To swap to Meta Cloud API:
 *  1. Change the buildUrl() helper and request shape inside sendMessage()
 *  2. Update the env vars (WHATSAPP_API_URL → META_API_URL, add META_TOKEN)
 *  3. All callers stay the same
 */

import { logger } from "../lib/logger";

export interface WhatsAppMessage {
  to: string;      // phone number with country code, e.g. "5511999999999"
  text: string;    // message body
}

export interface WhatsAppProvider {
  sendMessage(msg: WhatsAppMessage): Promise<boolean>;
}

// ── Evolution API Provider ────────────────────────────────────────────────────

class EvolutionApiProvider implements WhatsAppProvider {
  private readonly apiUrl: string;
  private readonly apiKey: string;
  private readonly instance: string;

  constructor() {
    this.apiUrl = process.env.WHATSAPP_API_URL ?? "";
    this.apiKey = process.env.WHATSAPP_API_KEY ?? "";
    this.instance = process.env.WHATSAPP_INSTANCE ?? "barberhub";
  }

  async sendMessage(msg: WhatsAppMessage): Promise<boolean> {
    if (!this.apiUrl || !this.apiKey) {
      logger.warn("WhatsApp not configured — message skipped");
      return false;
    }

    const url = `${this.apiUrl}/message/sendText/${this.instance}`;

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: this.apiKey,
        },
        body: JSON.stringify({
          number: msg.to,
          text: msg.text,
        }),
      });

      if (!res.ok) {
        const body = await res.text();
        logger.error({ status: res.status, body }, "WhatsApp send failed");
        return false;
      }

      logger.info({ to: msg.to }, "WhatsApp message sent");
      return true;
    } catch (err) {
      logger.error({ err }, "WhatsApp request error");
      return false;
    }
  }
}

// ── Singleton & Public API ────────────────────────────────────────────────────

const provider: WhatsAppProvider = new EvolutionApiProvider();

export async function sendWhatsApp(msg: WhatsAppMessage): Promise<boolean> {
  return provider.sendMessage(msg);
}

// ── Message Templates ─────────────────────────────────────────────────────────

export function buildConfirmationMessage(params: {
  clientName: string;
  professionalName: string;
  serviceName: string;
  date: string;
  time: string;
  shopName: string;
}): string {
  return (
    `Olá, ${params.clientName}! 🪒\n\n` +
    `Seu agendamento no *${params.shopName}* foi confirmado.\n\n` +
    `📅 Data: ${params.date}\n` +
    `⏰ Hora: ${params.time}\n` +
    `💈 Serviço: ${params.serviceName}\n` +
    `👤 Profissional: ${params.professionalName}\n\n` +
    `Até lá!`
  );
}

export function buildReminderMessage(params: {
  clientName: string;
  professionalName: string;
  date: string;
  time: string;
  shopName: string;
  hoursAhead: number;
}): string {
  const when = params.hoursAhead === 24 ? "amanhã" : "em 1 hora";
  return (
    `Olá, ${params.clientName}! Lembrete: você tem um agendamento *${when}*.\n\n` +
    `📅 ${params.date} às ${params.time}\n` +
    `💈 ${params.shopName} com ${params.professionalName}\n\n` +
    `Nos vemos logo!`
  );
}

export function buildCancellationMessage(params: {
  clientName: string;
  date: string;
  time: string;
  shopName: string;
  reason?: string;
}): string {
  return (
    `Olá, ${params.clientName}. Seu agendamento no *${params.shopName}*\n` +
    `(${params.date} às ${params.time}) foi cancelado.\n` +
    (params.reason ? `\nMotivo: ${params.reason}\n` : "") +
    `\nPara reagendar, acesse nosso site.`
  );
}

export function buildBirthdayMessage(params: {
  clientName: string;
  shopName: string;
}): string {
  return (
    `Feliz aniversário, ${params.clientName}! 🎂🎉\n\n` +
    `A equipe do *${params.shopName}* deseja um dia cheio de alegria e realizações!\n\n` +
    `Como presente, venha nos visitar — teremos um mimo especial esperando por você. 🎁\n\n` +
    `Agende agora e celebre com estilo! ✂️💈`
  );
}

export function buildReturnReminderMessage(params: {
  clientName: string;
  shopName: string;
  daysSince: number;
}): string {
  return (
    `Olá, ${params.clientName}! Saudades de você! 💈\n\n` +
    `Faz ${params.daysSince} dias que você não nos visita no *${params.shopName}*.\n\n` +
    `Que tal marcar um horário e voltar com o visual renovado? ✂️\n\n` +
    `Agende agora — estamos esperando você!`
  );
}
