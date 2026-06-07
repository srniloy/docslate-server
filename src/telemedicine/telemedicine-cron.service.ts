import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { TelemedicineService } from './telemedicine.service';

@Injectable()
export class TelemedicineCronService {
  private readonly logger = new Logger(TelemedicineCronService.name);

  constructor(private telemedicineService: TelemedicineService) {}

  @Cron('* * * * *')
  async generateRoomsForUpcomingAppointments(): Promise<void> {
    try {
      const pending = await this.telemedicineService.getPendingTelemedicineAppointments();

      for (const appt of pending) {
        try {
          await this.telemedicineService.generateAndSaveRoomUrl(appt.id);
        } catch (err) {
          this.logger.error(
            `Failed to generate room for appointment ${appt.id}: ${(err as Error).message}`,
          );
        }
      }

      if (pending.length > 0) {
        this.logger.log(`Generated rooms for ${pending.length} upcoming telemedicine appointments`);
      }
    } catch (err) {
      this.logger.error(`Room generation cron failed: ${(err as Error).message}`);
    }
  }
}
