import { Controller, Get } from '@nestjs/common';
import type { MemberDto, OrganizationDto } from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser } from '../../common/auth/decorators';
import { PrismaService } from '../../infrastructure/database/prisma.service';

/** The logged-in user's clinic. There is no route that takes a clinic id. */
@Controller('organization')
export class OrganizationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async current(@CurrentUser() user: AuthUser): Promise<OrganizationDto> {
    const org = await this.prisma.organization.findUniqueOrThrow({
      where: { id: user.organizationId },
    });
    return {
      id: org.id,
      name: org.name,
      slug: org.slug,
      timezone: org.timezone,
    };
  }

  @Get('members')
  async members(@CurrentUser() user: AuthUser): Promise<MemberDto[]> {
    const memberships = await this.prisma.membership.findMany({
      where: { organizationId: user.organizationId },
      include: { user: true },
      orderBy: { createdAt: 'asc' },
    });
    return memberships.map((m) => ({
      membershipId: m.id,
      userId: m.userId,
      name: m.user.name,
      email: m.user.email,
      role: m.role,
      joinedAt: m.createdAt.toISOString(),
    }));
  }
}
