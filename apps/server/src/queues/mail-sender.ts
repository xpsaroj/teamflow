import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport';
import { AuthConfig } from '../config/auth';
import { smtpConfiguration } from '../config/smtp';

type ActionEmail = {
  to: string;
  id: string;
  subject: string;
  description: string;
  action: string;
  link: URL;
  footer: string;
};

function escape(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

@Injectable()
export class MailSender implements OnApplicationShutdown {
  private readonly from: string;
  private readonly transport: Transporter<
    SMTPTransport.SentMessageInfo,
    SMTPTransport.Options
  >;

  constructor(config: AuthConfig) {
    const mail = smtpConfiguration(config.production);
    this.from = mail.from;
    this.transport = createTransport(mail.options);
  }

  async send(message: ActionEmail): Promise<void> {
    const { to, id, subject, description, action, link, footer } = message;
    try {
      await this.transport.sendMail({
        from: this.from,
        to: { name: '', address: to },
        messageId: `<${id}@${link.hostname}>`,
        subject,
        text: `${description}\n\n${link.href}\n\n${footer}`,
        html: `<!doctype html><html lang="en"><body style="font:16px system-ui,sans-serif;color:#202736"><main style="max-width:520px;margin:32px auto;padding:24px"><h1 style="font-size:24px">${escape(subject)}</h1><p>${escape(description)}</p><p><a href="${escape(link.href)}" style="display:inline-block;padding:12px 18px;background:#164e63;color:white;border-radius:5px">${escape(action)}</a></p><p>${escape(footer)}</p></main></body></html>`,
      });
    } catch {
      // Queue failure records should not contain recipient addresses or SMTP credentials.
      throw new Error('SMTP delivery failed');
    }
  }

  onApplicationShutdown(): void {
    this.transport.close();
  }
}
