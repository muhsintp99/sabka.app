import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { DatabaseService } from './database/database.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly db: DatabaseService,
    private readonly config: ConfigService,
  ) {}

  @Get()
  async check() {
    const dbHealth = await this.db.healthCheck();
    let aiHealth: { connected: boolean; status?: string; error?: string } = { connected: false };
    try {
      const aiUrl = this.config.get<string>('AI_SERVICE_URL', 'http://127.0.0.1:4041');
      const res = await axios.get(`${aiUrl}/health`, { timeout: 2500 });
      aiHealth = { connected: true, status: res.data?.status || 'ok' };
    } catch (err: any) {
      aiHealth = { connected: false, error: err?.message || 'AI service unreachable' };
    }

    return {
      service: 'sabka-backend',
      status: dbHealth.connected ? 'ok' : 'degraded',
      database: dbHealth,
      aiService: aiHealth,
      timestamp: new Date().toISOString(),
    };
  }
}
