import { Inject, Injectable, Logger, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PubSub } from 'graphql-subscriptions';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentStatus, AppointmentStatus, Role } from '@prisma/client';
import Stripe from 'stripe';

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);
  private stripe: any;

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    @Inject('PUB_SUB') private pubSub: PubSub,
  ) {
    const secretKey = this.config.get<string>('STRIPE_SECRET_KEY');
    if (!secretKey) {
      this.logger.warn('STRIPE_SECRET_KEY not set — Stripe payments disabled');
    } else {
      this.stripe = new Stripe(secretKey, { apiVersion: '2026-05-27.dahlia' as any });
    }
  }

  async createPaymentIntent(appointmentId: string, patientId: string): Promise<{ clientSecret: string; paymentIntentId: string }> {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: { doctor: { include: { doctorProfile: true } } },
    });
    if (!appointment) throw new NotFoundException('Appointment not found');
    if (appointment.patientId !== patientId) throw new ForbiddenException('Access denied');
    if (appointment.status !== AppointmentStatus.PENDING) {
      throw new BadRequestException('Payment can only be created for pending appointments');
    }

    const existingPayment = await this.prisma.payment.findUnique({ where: { appointmentId } });
    if (existingPayment && existingPayment.status !== PaymentStatus.FAILED) {
      throw new BadRequestException('Payment already exists for this appointment');
    }

    const fee = appointment.doctor.doctorProfile?.consultationFee;
    if (fee == null || fee <= 0) {
      throw new BadRequestException('Doctor consultation fee not configured');
    }

    const amountInCents = Math.round(fee * 100);

    const paymentIntent = await this.stripe.paymentIntents.create({
      amount: amountInCents,
      currency: 'usd',
      metadata: { appointmentId },
      automatic_payment_methods: { enabled: true },
    });

    await this.prisma.payment.upsert({
      where: { appointmentId },
      create: {
        appointmentId,
        patientId,
        doctorId: appointment.doctorId,
        amount: fee,
        status: PaymentStatus.PENDING,
        stripePaymentIntentId: paymentIntent.id,
      },
      update: {
        stripePaymentIntentId: paymentIntent.id,
        status: PaymentStatus.PENDING,
      },
    });

    this.logger.log(`PaymentIntent created: ${paymentIntent.id} for appointment ${appointmentId}`);
    return { clientSecret: paymentIntent.client_secret!, paymentIntentId: paymentIntent.id };
  }

  async handleWebhookEvent(event: any): Promise<void> {
    switch (event.type) {
      case 'payment_intent.succeeded':
        await this.handlePaymentSucceeded(event.data.object);
        break;
      case 'payment_intent.payment_failed':
        await this.handlePaymentFailed(event.data.object);
        break;
      default:
        this.logger.debug(`Unhandled Stripe event type: ${event.type}`);
    }
  }

  private async handlePaymentSucceeded(paymentIntent: any): Promise<void> {
    const appointmentId = paymentIntent.metadata.appointmentId;
    if (!appointmentId) {
      this.logger.warn('PaymentIntent succeeded but no appointmentId in metadata');
      return;
    }

    const payment = await this.prisma.payment.findUnique({ where: { appointmentId } });
    if (!payment) {
      this.logger.warn(`No payment record found for appointment ${appointmentId}`);
      return;
    }

    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: { patient: true, doctor: true },
    });
    if (!appointment) return;

    await this.prisma.payment.update({
      where: { id: payment.id },
      data: { status: PaymentStatus.SUCCEEDED, stripeChargeId: paymentIntent.latest_charge as string },
    });

    await this.prisma.appointment.update({
      where: { id: appointmentId },
      data: { status: AppointmentStatus.CONFIRMED },
    });

    const makeNotif = (userId: string, type: string, title: string, body: string) =>
      this.prisma.notification.create({ data: { userId, type, title, body, relatedEntityId: appointmentId } })
        .then((n) => this.pubSub.publish('NOTIFICATION_CREATED', { onNotification: n }));

    await Promise.all([
      makeNotif(appointment.patientId, 'PAYMENT_RECEIVED', 'Payment Successful',
        `Your payment of $${payment.amount.toFixed(2)} has been received. Your appointment is confirmed.`),
      makeNotif(appointment.doctorId, 'APPOINTMENT_CONFIRMED', 'Appointment Confirmed',
        `Appointment with ${appointment.patient.name} on ${appointment.scheduledDate} is confirmed.`),
    ]);

    this.logger.log(`Payment succeeded for appointment ${appointmentId}`);
  }

  private async handlePaymentFailed(paymentIntent: any): Promise<void> {
    const appointmentId = paymentIntent.metadata.appointmentId;
    if (!appointmentId) return;

    const payment = await this.prisma.payment.findUnique({ where: { appointmentId } });
    if (!payment) return;

    const attemptCount = paymentIntent.attempt_count ?? 1;
    if (attemptCount >= 3) {
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.FAILED },
      });

      const appointment = await this.prisma.appointment.findUnique({
        where: { id: appointmentId },
        include: { patient: true },
      });
      if (appointment) {
        const n = await this.prisma.notification.create({
          data: {
            userId: appointment.patientId,
            type: 'PAYMENT_FAILED',
            title: 'Payment Failed',
            body: 'Your payment has failed after multiple attempts. Please try booking again.',
            relatedEntityId: appointmentId,
          },
        });
        await this.pubSub.publish('NOTIFICATION_CREATED', { onNotification: n });
      }

      this.logger.warn(`Payment failed permanently for appointment ${appointmentId}`);
    } else {
      this.logger.warn(`Payment attempt ${attemptCount} failed for appointment ${appointmentId}, retrying...`);
    }
  }

  async refundIfPaid(appointmentId: string): Promise<void> {
    const payment = await this.prisma.payment.findUnique({
      where: { appointmentId },
    });
    if (!payment || payment.status !== PaymentStatus.SUCCEEDED) return;
    await this.refundPayment(appointmentId);
  }

  async refundPayment(appointmentId: string): Promise<string> {
    const payment = await this.prisma.payment.findUnique({
      where: { appointmentId },
      include: { appointment: true },
    });
    if (!payment) throw new NotFoundException('Payment not found for this appointment');
    if (payment.status !== PaymentStatus.SUCCEEDED) {
      throw new BadRequestException('Only successful payments can be refunded');
    }

    if (payment.stripePaymentIntentId) {
      await this.stripe.refunds.create({ payment_intent: payment.stripePaymentIntentId });
    }

    const updated = await this.prisma.payment.update({
      where: { id: payment.id },
      data: { status: PaymentStatus.REFUNDED },
    });

    const notif = await this.prisma.notification.create({
      data: {
        userId: payment.patientId,
        type: 'PAYMENT_REFUNDED',
        title: 'Payment Refunded',
        body: `Your payment of $${payment.amount.toFixed(2)} has been refunded.`,
        relatedEntityId: appointmentId,
      },
    });
    await this.pubSub.publish('NOTIFICATION_CREATED', { onNotification: notif });

    this.logger.log(`Payment refunded for appointment ${appointmentId}`);
    return updated.status;
  }

  async paymentHistory(userId: string, role: Role) {
    const where = role === Role.DOCTOR ? { doctorId: userId } : { patientId: userId };
    const payments = await this.prisma.payment.findMany({
      where: { ...where, status: PaymentStatus.SUCCEEDED },
      include: {
        appointment: { select: { scheduledDate: true } },
        patient: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return payments.map((p: any) => ({
      id: p.id,
      amount: p.amount,
      status: p.status,
      appointmentDate: p.appointment.scheduledDate,
      patientName: p.patient?.name,
      createdAt: p.createdAt,
    }));
  }
}
