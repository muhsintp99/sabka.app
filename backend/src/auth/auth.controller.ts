import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('admin/login')
  adminLogin(@Body() body: { email: string; password: string }) {
    return this.authService.adminLogin(body.email, body.password);
  }

  @Post('otp/request')
  requestOtp(@Body() body: { mobile: string; countryCode?: string; role?: 'candidate' | 'employer' }) {
    return this.authService.requestOtp(body.mobile, body.countryCode, body.role);
  }

  @Post('otp/verify')
  verifyOtp(@Body() body: { mobile: string; otp: string; name?: string }) {
    return this.authService.verifyOtp(body.mobile, body.otp, body.name);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@Req() req: any) {
    return this.authService.getMe(req.user.sub);
  }
}
