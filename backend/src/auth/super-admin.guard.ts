import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { AuthUserPayload } from './jwt-auth.guard';

export function isSuperAdminPayload(user?: Partial<AuthUserPayload> | null): boolean {
  if (!user) return false;
  const normalized = String(user.roleName || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
  return Number(user.roleId) === 1 || normalized === 'superadmin';
}

@Injectable()
export class SuperAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const user = req.user as AuthUserPayload | undefined;
    if (!user || !user.isAdmin || !isSuperAdminPayload(user)) {
      throw new ForbiddenException('Staff Directory is restricted to Super Admin accounts');
    }
    return true;
  }
}
