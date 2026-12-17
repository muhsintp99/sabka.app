import { Controller, Get, Param, ParseIntPipe, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { MatchingService } from './matching.service';

@Controller('matching')
export class MatchingController {
  constructor(private readonly matchingService: MatchingService) {}

  @UseGuards(JwtAuthGuard)
  @Get('jobs/:jobId/candidates')
  rankForJob(@Param('jobId', ParseIntPipe) jobId: number, @Query('limit') limit?: string) {
    return this.matchingService.rankCandidatesForJob(jobId, limit ? Number(limit) : 20);
  }
}
