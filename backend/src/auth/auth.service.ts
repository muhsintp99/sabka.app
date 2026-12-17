import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { DatabaseService } from '../database/database.service';
import { AuthUserPayload } from './jwt-auth.guard';

const NON_ADMIN_PRIVATE_ROLES = new Set(['User', 'Deleted', 'EXPIRED']);

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  private normalizeLaravelHash(hash: string): string {
    return hash.startsWith('$2y$') ? `$2a$${hash.slice(4)}` : hash;
  }

  private isAdminRole(roleId: number, roleName: string, roleType: string): boolean {
    if (roleId === 1) return true;
    return roleType === 'private' && !NON_ADMIN_PRIVATE_ROLES.has(roleName);
  }

  private isSuperAdminRole(roleId: number, roleName: string): boolean {
    const normalized = String(roleName || '')
      .trim()
      .toLowerCase()
      .replace(/[\s_-]+/g, '');
    return roleId === 1 || normalized === 'superadmin';
  }

  async adminLogin(email: string, password: string) {
    if (!email || !password) {
      throw new BadRequestException('Email and password are required');
    }

    const user = await this.db.queryOne<any>(
      `SELECT u.id, u.name, u.email, u.mobile, u.password, u.status, u.role_id,
              r.name AS role_name, r.type AS role_type
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.email = ? LIMIT 1`,
      [email.trim()],
    );

    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (user.status !== 'active') {
      throw new UnauthorizedException(`Account is ${user.status}`);
    }

    const isAdmin = this.isAdminRole(Number(user.role_id), user.role_name, user.role_type);
    if (!isAdmin) {
      throw new UnauthorizedException('This account does not have admin access');
    }

    const valid = await bcrypt.compare(password, this.normalizeLaravelHash(user.password));
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const permissions = await this.db.query<{ permission: string }>(
      'SELECT permission FROM permissions WHERE role_id = ?',
      [user.role_id],
    );

    const payload: AuthUserPayload = {
      sub: Number(user.id),
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      roleId: Number(user.role_id),
      roleName: user.role_name,
      roleType: user.role_type,
      isAdmin: true,
    };

    return {
      accessToken: await this.jwtService.signAsync(payload),
      user: {
        ...payload,
        isSuperAdmin: this.isSuperAdminRole(Number(user.role_id), user.role_name),
        permissions: permissions.map((p) => p.permission),
      },
    };
  }

  async requestOtp(mobile: string, countryCode = '+91', role: 'candidate' | 'employer' = 'candidate') {
    const cleanMobile = mobile.replace(/\D/g, '');
    if (cleanMobile.length < 8 || cleanMobile.length > 12) {
      throw new BadRequestException('Enter a valid mobile number');
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const existing = await this.db.queryOne<any>(
      'SELECT id, status FROM users WHERE mobile = ? LIMIT 1',
      [cleanMobile],
    );

    if (existing) {
      if (existing.status !== 'active') {
        throw new UnauthorizedException(`Account is ${existing.status}`);
      }
      await this.db.execute('UPDATE users SET otp = ?, updated_at = NOW() WHERE id = ?', [
        otp,
        existing.id,
      ]);
    } else {
      const roleId = role === 'employer' ? 2 : 3;
      const tempExisting = await this.db.queryOne<any>(
        'SELECT id FROM temp_signup WHERE mobile = ? LIMIT 1',
        [cleanMobile],
      );
      if (tempExisting) {
        await this.db.execute('UPDATE temp_signup SET otp = ?, updated_at = NOW() WHERE id = ?', [
          otp,
          tempExisting.id,
        ]);
      } else {
        await this.db.execute(
          `INSERT INTO temp_signup (name, country_code, mobile, email, password, otp, status, created_at, updated_at)
           VALUES (?, ?, ?, '', '', ?, ?, NOW(), NOW())`,
          [role === 'employer' ? 'New Employer' : 'New Candidate', countryCode, cleanMobile, otp, String(roleId)],
        );
      }
    }

    // In local development we return devOtp; in production integrate SMS/WhatsApp provider from .env
    const isDev = process.env.NODE_ENV !== 'production';
    return {
      message: 'OTP generated',
      mobile: cleanMobile,
      ...(isDev ? { devOtp: otp } : {}),
    };
  }

  async verifyOtp(mobile: string, otp: string, name?: string) {
    const cleanMobile = mobile.replace(/\D/g, '');
    if (!cleanMobile || !otp) {
      throw new BadRequestException('Mobile and OTP are required');
    }

    let user = await this.db.queryOne<any>(
      `SELECT u.id, u.name, u.email, u.mobile, u.otp, u.status, u.role_id,
              r.name AS role_name, r.type AS role_type
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.mobile = ? LIMIT 1`,
      [cleanMobile],
    );

    if (user) {
      if (!user.otp || user.otp !== otp.trim()) {
        throw new UnauthorizedException('Invalid OTP');
      }
      await this.db.execute('UPDATE users SET otp = NULL, updated_at = NOW() WHERE id = ?', [user.id]);
    } else {
      const temp = await this.db.queryOne<any>(
        'SELECT * FROM temp_signup WHERE mobile = ? LIMIT 1',
        [cleanMobile],
      );
      if (!temp || temp.otp !== otp.trim()) {
        throw new UnauthorizedException('Invalid OTP');
      }
      const roleId = temp.status === '2' ? 2 : 3;
      const inserted = await this.db.execute(
        `INSERT INTO users (name, country_code, mobile, email, password, otp, status, role_id, created_at, updated_at)
         VALUES (?, ?, ?, NULL, '', NULL, 'active', ?, NOW(), NOW())`,
        [name?.trim() || temp.name || 'SABKA User', temp.country_code || '+91', cleanMobile, roleId],
      );
      await this.db.execute('DELETE FROM temp_signup WHERE id = ?', [temp.id]);
      user = await this.db.queryOne<any>(
        `SELECT u.id, u.name, u.email, u.mobile, u.status, u.role_id,
                r.name AS role_name, r.type AS role_type
         FROM users u JOIN roles r ON r.id = u.role_id
         WHERE u.id = ? LIMIT 1`,
        [inserted.insertId],
      );
    }

    const payload: AuthUserPayload = {
      sub: Number(user.id),
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      roleId: Number(user.role_id),
      roleName: user.role_name,
      roleType: user.role_type,
      isAdmin: this.isAdminRole(Number(user.role_id), user.role_name, user.role_type),
    };

    return {
      accessToken: await this.jwtService.signAsync(payload),
      user: payload,
    };
  }

  async getMe(userId: number) {
    const user = await this.db.queryOne<any>(
      `SELECT u.id, u.name, u.email, u.mobile, u.country_code, u.status, u.role_id,
              r.name AS role_name, r.type AS role_type
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.id = ? LIMIT 1`,
      [userId],
    );
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    const permissions = await this.db.query<{ permission: string }>(
      'SELECT permission FROM permissions WHERE role_id = ?',
      [user.role_id],
    );
    return {
      ...user,
      sub: Number(user.id),
      roleId: Number(user.role_id),
      roleName: user.role_name,
      roleType: user.role_type,
      isAdmin: this.isAdminRole(Number(user.role_id), user.role_name, user.role_type),
      isSuperAdmin: this.isSuperAdminRole(Number(user.role_id), user.role_name),
      permissions: permissions.map((p) => p.permission),
    };
  }
}
