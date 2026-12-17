import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { mkdirSync } from 'fs';
import { extname, join } from 'path';
import { AdminRoleGuard } from '../auth/admin-role.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SuperAdminGuard } from '../auth/super-admin.guard';
import { MatchingService } from '../matching/matching.service';
import { AdminService } from './admin.service';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { diskStorage } = require('multer');

const REELS_UPLOAD_DIR = join(process.cwd(), 'uploads', 'reels');
const ALLOWED_REEL_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.mp4', '.webm', '.mov', '.m4v']);

@UseGuards(JwtAuthGuard, AdminRoleGuard)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly matchingService: MatchingService,
  ) {}

  @Get('kpis')
  kpis() {
    return this.adminService.getKpis();
  }

  @Get('employers')
  employers(
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listEmployers(status, q, page ? Number(page) : 1, limit ? Number(limit) : 20);
  }

  @Get('employers/:id')
  employerDetail(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.getEmployerDetail(id);
  }

  @Patch('employers/:id/status')
  updateEmployerStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { status: string; reason?: string },
    @Req() req: any,
  ) {
    return this.adminService.updateEmployerStatus(id, body.status, body.reason, req.user.sub);
  }

  @Get('jobs')
  jobs(
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listJobs(status, q, page ? Number(page) : 1, limit ? Number(limit) : 20);
  }

  @Get('jobs/:id')
  jobDetail(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.getJobDetail(id);
  }

  @Patch('jobs/:id/status')
  updateJobStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { status: string; reason?: string },
    @Req() req: any,
  ) {
    return this.adminService.updateJobStatus(id, body.status, body.reason, req.user.sub);
  }

  @Get('candidates')
  candidates(
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listCandidates(status, q, page ? Number(page) : 1, limit ? Number(limit) : 20);
  }

  @Get('candidates/:id')
  candidateDetail(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.getCandidateDetail(id);
  }

  @Patch('candidates/:id/status')
  updateCandidateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { status: string; reason?: string },
    @Req() req: any,
  ) {
    return this.adminService.updateCandidateStatus(id, body.status, body.reason, req.user.sub);
  }

  @Get('reports')
  reports() {
    return this.adminService.getReports();
  }

  @Patch('reports/:kind/:id/resolve')
  resolveReport(
    @Param('kind') kind: 'job' | 'candidate' | 'grievance',
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
  ) {
    return this.adminService.resolveReport(kind, id, req.user.sub);
  }

  @UseGuards(SuperAdminGuard)
  @Get('staff')
  staff() {
    return this.adminService.getStaffDirectory();
  }

  @Get('roles')
  roles() {
    return this.adminService.getRolesDirectory();
  }

  @UseGuards(SuperAdminGuard)
  @Post('staff')
  createStaff(
    @Body() body: { name: string; email: string; mobile: string; password: string; roleId: number; status?: string },
    @Req() req: any,
  ) {
    return this.adminService.createStaffMember(body, req.user.sub);
  }

  @UseGuards(SuperAdminGuard)
  @Patch('staff/:id')
  updateStaff(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { name: string; email: string; mobile: string; roleId: number; status?: string; password?: string },
    @Req() req: any,
  ) {
    return this.adminService.updateStaffMember(id, body, req.user.sub);
  }

  @UseGuards(SuperAdminGuard)
  @Patch('staff/:id/status')
  updateStaffStatus(@Param('id', ParseIntPipe) id: number, @Body() body: { status: string }, @Req() req: any) {
    return this.adminService.updateStaffStatus(id, body.status, req.user.sub);
  }

  @UseGuards(SuperAdminGuard)
  @Delete('staff/:id')
  deleteStaff(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.adminService.deleteStaffMember(id, req.user.sub);
  }

  @Post('roles')
  createRole(@Body() body: { name: string; status?: string; permissions?: string[] }, @Req() req: any) {
    return this.adminService.createStaffRole(body, req.user.sub);
  }

  @Patch('roles/:id')
  updateRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { name: string; status?: string; permissions?: string[] },
    @Req() req: any,
  ) {
    return this.adminService.updateStaffRole(id, body, req.user.sub);
  }

  @Patch('roles/:id/status')
  updateRoleStatus(@Param('id', ParseIntPipe) id: number, @Body() body: { status: string }, @Req() req: any) {
    return this.adminService.updateStaffRoleStatus(id, body.status, req.user.sub);
  }

  @Delete('roles/:id')
  deleteRole(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.adminService.deleteStaffRole(id, req.user.sub);
  }

  @Get('taxonomies')
  taxonomies() {
    return this.adminService.getTaxonomies();
  }

  @Post('taxonomies/:type')
  addTaxonomy(
    @Param('type') type: 'skills' | 'industries' | 'job_roles' | 'categories',
    @Body() body: { name: string; label?: string; status?: string },
    @Req() req: any,
  ) {
    return this.adminService.addTaxonomyItem(type, body, req.user.sub);
  }

  @Patch('taxonomies/:type/:id')
  updateTaxonomy(
    @Param('type') type: 'skills' | 'industries' | 'job_roles' | 'categories',
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { name: string; label?: string; status?: string },
    @Req() req: any,
  ) {
    return this.adminService.updateTaxonomyItem(type, id, body, req.user.sub);
  }

  @Patch('taxonomies/:type/:id/status')
  updateTaxonomyStatus(
    @Param('type') type: 'skills' | 'industries' | 'job_roles' | 'categories',
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { status: string },
    @Req() req: any,
  ) {
    return this.adminService.updateTaxonomyStatus(type, id, body.status, req.user.sub);
  }

  @Delete('taxonomies/:type/:id')
  deleteTaxonomy(
    @Param('type') type: 'skills' | 'industries' | 'job_roles' | 'categories',
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
  ) {
    return this.adminService.deleteTaxonomyItem(type, id, req.user.sub);
  }

  @Get('matching-rules')
  matchingRules() {
    return this.adminService.getMatchingRules();
  }

  @Post('matching-rules')
  createMatchingRule(@Body() body: any, @Req() req: any) {
    return this.adminService.createMatchingRuleVersion(body, req.user.sub);
  }

  @Patch('matching-rules/:id/activate')
  activateMatchingRule(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.adminService.activateMatchingRuleVersion(id, req.user.sub);
  }

  @Delete('matching-rules/:id')
  deleteMatchingRule(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.adminService.deleteMatchingRuleVersion(id, req.user.sub);
  }

  @Post('matching/simulate')
  simulateMatching(@Body() body: any) {
    const jobId = Number(body?.jobId);
    const limit = Math.min(20, Math.max(1, Number(body?.limit || 8)));
    const override = body?.useDraft
      ? { weights: body.weights, hardRules: body.hardRules }
      : undefined;
    return this.matchingService.rankCandidatesForJob(jobId, limit, override);
  }

  @Get('subscriptions')
  subscriptions() {
    return this.adminService.getSubscriptionsAndRevenue();
  }

  @Get('billing/records')
  billingRecords(
    @Query('tab') tab?: 'payments' | 'candidate_subs' | 'employer_subs' | 'featured' | 'enquiries',
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listBillingRecords(
      tab || 'payments',
      status,
      q,
      page ? Number(page) : 1,
      limit ? Number(limit) : 15,
    );
  }

  @Get('audit-logs')
  auditLogs() {
    return this.adminService.getAuditLogs();
  }

  @Get('notifications')
  notifications() {
    return this.adminService.getNotifications();
  }

  @Get('reels')
  reels() {
    return this.adminService.listReels();
  }

  @Post('reels/upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (_req: any, _file: any, cb: any) => {
          mkdirSync(REELS_UPLOAD_DIR, { recursive: true });
          cb(null, REELS_UPLOAD_DIR);
        },
        filename: (_req: any, file: any, cb: any) => {
          const ext = extname(String(file?.originalname || '')).toLowerCase();
          const safeExt = ALLOWED_REEL_EXTS.has(ext) ? ext : '.bin';
          cb(null, `reel-${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`);
        },
      }),
      limits: { fileSize: 35 * 1024 * 1024 },
      fileFilter: (_req: any, file: any, cb: any) => {
        const mime = String(file?.mimetype || '').toLowerCase();
        const ext = extname(String(file?.originalname || '')).toLowerCase();
        const ok = mime.startsWith('image/') || mime.startsWith('video/') || ALLOWED_REEL_EXTS.has(ext);
        if (!ok) {
          return cb(new BadRequestException('Only image (JPG, PNG, WebP, GIF) and video (MP4, WebM, MOV) files are allowed.'), false);
        }
        cb(null, true);
      },
    }),
  )
  uploadReelMedia(@UploadedFile() file: any) {
    if (!file) {
      throw new BadRequestException('Please select an image or video file to upload.');
    }
    const mime = String(file.mimetype || '').toLowerCase();
    const ext = extname(String(file.filename || '')).toLowerCase();
    const isVideo = mime.startsWith('video/') || ['.mp4', '.webm', '.mov', '.m4v'].includes(ext);
    return {
      url: `/uploads/reels/${file.filename}`,
      mediaKind: isVideo ? 'video' : 'image',
      originalName: file.originalname,
      size: file.size,
    };
  }

  @Post('reels')
  createReel(
    @Body()
    body: {
      title: string;
      description?: string;
      videoUrl?: string;
      image?: string;
      locationName?: string;
      target?: string;
      type?: string;
      status?: string;
      priority?: number;
    },
    @Req() req: any,
  ) {
    return this.adminService.createReel(body, req.user.sub);
  }

  @Patch('reels/:id')
  updateReel(
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      title: string;
      description?: string;
      videoUrl?: string;
      image?: string;
      locationName?: string;
      target?: string;
      type?: string;
      status?: string;
      priority?: number;
    },
    @Req() req: any,
  ) {
    return this.adminService.updateReel(id, body, req.user.sub);
  }

  @Patch('reels/:id/status')
  updateReelStatus(@Param('id', ParseIntPipe) id: number, @Body() body: { status: string }, @Req() req: any) {
    return this.adminService.updateReelStatus(id, body.status, req.user.sub);
  }

  @Delete('reels/:id')
  deleteReel(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.adminService.deleteReel(id, req.user.sub);
  }
}
