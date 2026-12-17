import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CandidatesService } from './candidates.service';

@Controller('candidates')
export class CandidatesController {
  constructor(private readonly candidatesService: CandidatesService) {}

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@Req() req: any) {
    return this.candidatesService.getCandidateProfile(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get('activity')
  activity(@Req() req: any) {
    return this.candidatesService.getCandidateActivity(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('me')
  updateMe(@Req() req: any, @Body() body: any) {
    return this.candidatesService.upsertCandidateProfile(req.user.sub, body);
  }

  @UseGuards(JwtAuthGuard)
  @Get('recommended-jobs')
  recommendedJobs(@Req() req: any, @Query('limit') limit?: string) {
    return this.candidatesService.getRecommendedJobs(req.user.sub, limit ? Number(limit) : 8);
  }

  @UseGuards(JwtAuthGuard)
  @Get('notifications')
  notifications(@Req() req: any) {
    return this.candidatesService.getUserNotifications(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('notifications/read-all')
  markAllNotificationsRead(@Req() req: any) {
    return this.candidatesService.markAllNotificationsRead(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('notifications/:id/read')
  markNotificationRead(@Req() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.candidatesService.markNotificationRead(req.user.sub, id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('support')
  supportTickets(@Req() req: any) {
    return this.candidatesService.getUserSupportTickets(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Post('support')
  createSupportTicket(
    @Req() req: any,
    @Body() body: { topic?: string; query?: string; name?: string; mobile?: string; email?: string; source?: string },
  ) {
    return this.candidatesService.createSupportTicket(req.user.sub, body);
  }

  @Post('support/public')
  createPublicSupportTicket(
    @Body() body: { topic?: string; query?: string; name?: string; mobile?: string; email?: string; source?: string },
  ) {
    return this.candidatesService.createSupportTicket(null, body);
  }

  @UseGuards(JwtAuthGuard)
  @Post('cv/parse')
  parseCv(@Body() body: { filename?: string; mimeType?: string; rawText?: string; fileBase64?: string }) {
    return this.candidatesService.parseCvText(body);
  }

  @Post('cv/inspect')
  inspectCvPublic(@Body() body: { filename?: string; mimeType?: string; rawText?: string; fileBase64?: string }) {
    return this.candidatesService.parseCvText(body);
  }

  @UseGuards(JwtAuthGuard)
  @Post('cv/generate')
  generateCv(@Body() body: Record<string, any>) {
    return this.candidatesService.generateAiCv(body);
  }

  @UseGuards(JwtAuthGuard)
  @Post('cv/save')
  saveCv(@Req() req: any, @Body() body: any) {
    return this.candidatesService.saveGeneratedCv(req.user.sub, body);
  }
}
