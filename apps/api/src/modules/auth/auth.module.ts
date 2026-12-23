import { randomBytes } from 'node:crypto';
import { Global, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AuthGuard } from '../../common/auth/auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { PlanGuard } from '../../common/plan/plan.guard';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { SessionService } from './session.service';

/**
 * The secret that signs login tokens. It must come from the environment:
 * a secret written in the (public) repo would let anyone forge a login.
 * In production a missing or short secret stops the API. Elsewhere a random
 * one is made for this process, so logins end when the API restarts.
 */
export function resolveJwtSecret(
  secret: string | undefined,
  nodeEnv: string | undefined,
): string {
  if (secret && secret.length >= 32) return secret;
  if (nodeEnv === 'production') {
    throw new Error(
      'JWT_SECRET must be set to at least 32 characters in production (e.g. openssl rand -base64 48)',
    );
  }
  new Logger('AuthModule').warn(
    secret
      ? 'JWT_SECRET is shorter than 32 characters; using a random secret for this run instead'
      : 'JWT_SECRET is not set; using a random secret for this run (logins end when the API restarts)',
  );
  return randomBytes(48).toString('base64url');
}

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = resolveJwtSecret(
          config.get<string>('JWT_SECRET'),
          config.get<string>('NODE_ENV'),
        );
        return {
          secret,
          signOptions: {
            expiresIn: (config.get<string>('JWT_EXPIRES_IN') ?? '7d') as '7d',
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    PasswordService,
    SessionService,
    // Order matters: authenticate first, then check the role, then the clinic's plan.
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: PlanGuard },
  ],
  exports: [PasswordService, SessionService],
})
export class AuthModule {}
