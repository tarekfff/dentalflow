import { Injectable, NotFoundException } from '@nestjs/common';
import type { Service } from '@dentalflow/database';
import type {
  CreateServiceInput,
  ServiceDto,
  UpdateServiceInput,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { PrismaService } from '../../infrastructure/database/prisma.service';

@Injectable()
export class ServicesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(auth: AuthUser): Promise<ServiceDto[]> {
    const services = await this.prisma.service.findMany({
      where: { organizationId: auth.organizationId },
      orderBy: [{ active: 'desc' }, { name: 'asc' }],
    });
    return services.map(toDto);
  }

  async create(auth: AuthUser, input: CreateServiceInput): Promise<ServiceDto> {
    const service = await this.prisma.service.create({
      data: { ...input, organizationId: auth.organizationId },
    });
    return toDto(service);
  }

  async update(
    auth: AuthUser,
    id: string,
    input: UpdateServiceInput,
  ): Promise<ServiceDto> {
    // Scoped by clinic: another clinic's service is "not found".
    const { count } = await this.prisma.service.updateMany({
      where: { id, organizationId: auth.organizationId },
      data: input,
    });
    if (count === 0) throw new NotFoundException('Service not found');
    return toDto(
      await this.prisma.service.findUniqueOrThrow({ where: { id } }),
    );
  }
}

function toDto(service: Service): ServiceDto {
  return {
    id: service.id,
    name: service.name,
    durationMinutes: service.durationMinutes,
    bufferMinutes: service.bufferMinutes,
    icon: service.icon,
    price: service.price,
    active: service.active,
  };
}
