import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: nodemailer.Transporter;
  private readonly from: string;
  private readonly frontendUrl: string;

  constructor() {
    this.from = process.env.SMTP_FROM ?? process.env.SMTP_USER ?? 'no-reply@docslate.com';
    this.frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';

    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST ?? 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  // ─── Auth emails ──────────────────────────────────────────────────────────

  async sendVerificationEmail(to: string, token: string): Promise<void> {
    const link = `${this.frontendUrl}/verify-email?token=${token}`;
    await this.send(to, 'Verify your DocSlate account', `Click the link to verify your email:\n\n${link}`);
  }

  async sendPasswordResetEmail(to: string, token: string): Promise<void> {
    const link = `${this.frontendUrl}/reset-password?token=${token}`;
    await this.send(to, 'Reset your DocSlate password', `Click the link to reset your password:\n\n${link}`);
  }

  async sendDoctorApprovalEmail(to: string, name: string): Promise<void> {
    const subject = 'Doctor Application Approved — DocSlate';
    const link = `${this.frontendUrl}/dashboard/doctor`;
    const html = this.apptTemplate(
      `Hi Dr. ${name},`,
      'Congratulations! Your doctor application has been approved. You can now access all doctor features on DocSlate.',
      [
        { label: 'Status', value: 'Approved' },
      ],
      `Please <a href="${link}" style="color:#3b82f6;">log in to DocSlate</a> to start managing appointments and serving patients.`,
    );
    await this.sendHtml(to, subject, html);
  }

  // ─── Appointment emails ───────────────────────────────────────────────────

  async sendAppointmentBooked(
    patientEmail: string,
    patientName: string,
    doctorName: string,
    date: string,
    time: string,
  ): Promise<void> {
    const subject = 'Appointment Request Submitted — DocSlate';
    const html = this.apptTemplate(
      `Hi ${patientName},`,
      'Your appointment request has been submitted and is pending confirmation from the doctor.',
      [
        { label: 'Doctor', value: doctorName },
        { label: 'Date', value: date },
        { label: 'Time', value: time },
        { label: 'Status', value: 'Pending Confirmation' },
      ],
      'You will receive another email once the doctor confirms or declines your request.',
    );
    await this.sendHtml(patientEmail, subject, html);
  }

  async sendNewAppointmentRequest(
    doctorEmail: string,
    doctorName: string,
    patientName: string,
    date: string,
    time: string,
  ): Promise<void> {
    const subject = 'New Appointment Request — DocSlate';
    const link = `${this.frontendUrl}/appointments`;
    const html = this.apptTemplate(
      `Hi Dr. ${doctorName},`,
      `You have a new appointment request from a patient.`,
      [
        { label: 'Patient', value: patientName },
        { label: 'Date', value: date },
        { label: 'Time', value: time },
      ],
      `Please <a href="${link}" style="color:#3b82f6;">log in to DocSlate</a> to accept or decline this request.`,
    );
    await this.sendHtml(doctorEmail, subject, html);
  }

  async sendAppointmentConfirmed(
    patientEmail: string,
    patientName: string,
    doctorName: string,
    date: string,
    time: string,
  ): Promise<void> {
    const subject = 'Appointment Confirmed — DocSlate';
    const html = this.apptTemplate(
      `Hi ${patientName},`,
      'Great news! Your appointment has been confirmed.',
      [
        { label: 'Doctor', value: doctorName },
        { label: 'Date', value: date },
        { label: 'Time', value: time },
        { label: 'Status', value: 'Confirmed' },
      ],
      'Please arrive a few minutes early. If you need to cancel, do so at least 2 hours before the appointment.',
    );
    await this.sendHtml(patientEmail, subject, html);
  }

  async sendAppointmentCancelled(
    toEmail: string,
    toName: string,
    date: string,
    time: string,
  ): Promise<void> {
    const subject = 'Appointment Cancelled — DocSlate';
    const html = this.apptTemplate(
      `Hi ${toName},`,
      'An appointment has been cancelled.',
      [
        { label: 'Date', value: date },
        { label: 'Time', value: time },
        { label: 'Status', value: 'Cancelled' },
      ],
      'If you have any questions, please contact us through the DocSlate platform.',
    );
    await this.sendHtml(toEmail, subject, html);
  }

  async sendAppointmentDeclined(
    patientEmail: string,
    patientName: string,
    doctorName: string,
    date: string,
    time: string,
    reason?: string,
  ): Promise<void> {
    const subject = 'Appointment Request Declined — DocSlate';
    const details: { label: string; value: string }[] = [
      { label: 'Doctor', value: doctorName },
      { label: 'Date', value: date },
      { label: 'Time', value: time },
    ];
    if (reason) details.push({ label: 'Reason', value: reason });
    const html = this.apptTemplate(
      `Hi ${patientName},`,
      'Unfortunately, your appointment request was declined.',
      details,
      'You can search for another available doctor or time slot on DocSlate.',
    );
    await this.sendHtml(patientEmail, subject, html);
  }

  async sendAppointmentReminder(
    toEmail: string,
    toName: string,
    doctorName: string,
    date: string,
    time: string,
    label: string,
  ): Promise<void> {
    const subject = `Reminder: Appointment in ${label} — DocSlate`;
    const html = this.apptTemplate(
      `Hi ${toName},`,
      `This is a friendly reminder that you have an upcoming appointment in ${label}.`,
      [
        { label: 'Doctor', value: doctorName },
        { label: 'Date', value: date },
        { label: 'Time', value: time },
      ],
      'If you need to cancel, please do so at least 2 hours before your appointment.',
    );
    await this.sendHtml(toEmail, subject, html);
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  private apptTemplate(
    greeting: string,
    intro: string,
    details: { label: string; value: string }[],
    footer: string,
  ): string {
    const rows = details
      .map(
        ({ label, value }) =>
          `<tr><td style="padding:6px 12px 6px 0;color:#6b7280;font-size:14px;white-space:nowrap">${label}</td><td style="padding:6px 0;color:#111827;font-size:14px;font-weight:600">${value}</td></tr>`,
      )
      .join('');

    return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 16px">
<table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.08)">
  <tr><td style="background:#3b82f6;padding:28px 32px">
    <p style="margin:0;font-size:22px;font-weight:700;color:#fff">DocSlate</p>
    <p style="margin:4px 0 0;font-size:13px;color:#bfdbfe">Your health, managed simply</p>
  </td></tr>
  <tr><td style="padding:32px">
    <p style="margin:0 0 8px;font-size:16px;font-weight:600;color:#111827">${greeting}</p>
    <p style="margin:0 0 24px;font-size:15px;color:#374151">${intro}</p>
    <table cellpadding="0" cellspacing="0" style="background:#f3f4f6;border-radius:8px;padding:16px 20px;width:100%">
      ${rows}
    </table>
    <p style="margin:24px 0 0;font-size:14px;color:#6b7280">${footer}</p>
  </td></tr>
  <tr><td style="padding:16px 32px;border-top:1px solid #f3f4f6;text-align:center">
    <p style="margin:0;font-size:12px;color:#9ca3af">&copy; ${new Date().getFullYear()} DocSlate. All rights reserved.</p>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
  }

  private async sendHtml(to: string, subject: string, html: string): Promise<void> {
    try {
      await this.transporter.sendMail({ from: this.from, to, subject, html });
      this.logger.log(`Email sent to ${to}: ${subject}`);
    } catch (err) {
      this.logger.error(`Failed to send email to ${to}: ${(err as Error).message}`);
      this.logger.log(`[EMAIL FALLBACK] ${subject} → ${to}`);
    }
  }

  private async send(to: string, subject: string, text: string): Promise<void> {
    try {
      await this.transporter.sendMail({ from: this.from, to, subject, text });
      this.logger.log(`Email sent to ${to}: ${subject}`);
    } catch (err) {
      this.logger.error(`Failed to send email to ${to}: ${(err as Error).message}`);
      this.logger.log(`[EMAIL FALLBACK] ${subject} → ${to} | ${text}`);
    }
  }
}
