import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as mysql from 'mysql2/promise';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private pool!: mysql.Pool;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit() {
    const host = this.config.get<string>('DB_HOST', '127.0.0.1');
    const useSsl = this.config.get<string>('DB_SSL', 'false') === 'true';
    const allowPubKeyEnv = this.config.get<string>('DB_ALLOW_PUBLIC_KEY_RETRIEVAL');
    const isLocalHost = host === '127.0.0.1' || host === 'localhost';
    const allowPublicKeyRetrieval =
      allowPubKeyEnv !== undefined ? allowPubKeyEnv === 'true' : !useSsl && isLocalHost;

    this.pool = mysql.createPool({
      host,
      port: Number(this.config.get<string>('DB_PORT', '3306')),
      user: this.config.get<string>('DB_USER', 'root'),
      password: this.config.get<string>('DB_PASSWORD', ''),
      database: this.config.get<string>('DB_DATABASE') || this.config.get<string>('DB_NAME', 'sabkaworld_db'),
      ...(useSsl
        ? { ssl: { rejectUnauthorized: this.config.get<string>('DB_SSL_REJECT_UNAUTHORIZED', 'true') !== 'false' } }
        : {}),
      allowPublicKeyRetrieval,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      dateStrings: true,
    });

    try {
      await this.pool.query('SELECT 1');
      this.logger.log('Connected to MySQL database successfully.');
    } catch (err: any) {
      this.logger.warn(
        `MySQL connection check failed (${err?.code || err?.message}). Check backend/.env DB_USER/DB_PASSWORD/DB_NAME.`,
      );
    }
  }

  async onModuleDestroy() {
    if (this.pool) {
      await this.pool.end();
    }
  }

  async query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
    const [rows] = await this.pool.query(sql, params);
    return rows as T[];
  }

  async queryOne<T = any>(sql: string, params: any[] = []): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] ?? null;
  }

  async execute(sql: string, params: any[] = []): Promise<mysql.ResultSetHeader> {
    const [result] = await this.pool.execute(sql, params);
    return result as mysql.ResultSetHeader;
  }

  async healthCheck(): Promise<{ connected: boolean; tableCount?: number; error?: string }> {
    try {
      const row = await this.queryOne<{ cnt: number }>(
        'SELECT COUNT(*) AS cnt FROM information_schema.tables WHERE table_schema = DATABASE()',
      );
      return { connected: true, tableCount: row?.cnt ?? 0 };
    } catch (err: any) {
      return { connected: false, error: err?.message || 'Database unreachable' };
    }
  }
}
