import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { JobsService } from './jobs.service';

@Controller('jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Get()
  search(
    @Query('q') q?: string,
    @Query('location') location?: string,
    @Query('jobType') jobType?: string,
    @Query('industryId') industryId?: string,
    @Query('educationId') educationId?: string,
    @Query('experienceId') experienceId?: string,
    @Query('skillId') skillId?: string,
    @Query('minSalary') minSalary?: string,
    @Query('verified') verified?: string,
    @Query('sort') sort?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.jobsService.searchPublicJobs({
      q,
      location,
      jobType,
      industryId: industryId ? Number(industryId) : undefined,
      educationId: educationId ? Number(educationId) : undefined,
      experienceId: experienceId ? Number(experienceId) : undefined,
      skillId: skillId ? Number(skillId) : undefined,
      minSalary: minSalary ? Number(minSalary) : undefined,
      verified: verified === '1' || verified === 'true',
      sort,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 12,
    });
  }

  @Get('highlights')
  highlights() {
    return this.jobsService.getHomeVerifiedHighlights();
  }

  @Get('reels')
  reels() {
    return this.jobsService.getPublicReels();
  }

  @Get('stats')
  stats() {
    return this.jobsService.getPublicStats();
  }

  @Get('filters')
  filters() {
    return this.jobsService.getFilterOptions();
  }

  @UseGuards(JwtAuthGuard)
  @Get('employer/overview')
  employerOverview(@Req() req: any) {
    return this.jobsService.getEmployerOverview(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Post('employer/company')
  saveEmployerCompany(@Req() req: any, @Body() body: any) {
    return this.jobsService.saveEmployerCompany(req.user.sub, body);
  }

  @UseGuards(JwtAuthGuard)
  @Post('employer/create')
  createEmployerJob(@Req() req: any, @Body() body: any) {
    return this.jobsService.createEmployerJob(req.user.sub, body);
  }

  @Get(':id')
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.jobsService.getJobById(id);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/my-status')
  myStatus(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.jobsService.getMyJobStatus(id, req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/apply')
  apply(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.jobsService.applyToJob(id, req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/save')
  toggleSave(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.jobsService.toggleSaveJob(id, req.user.sub);
  }
}
