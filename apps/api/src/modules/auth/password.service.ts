import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import bcrypt from 'bcryptjs';

@Injectable()
export class PasswordService {
  private readonly rounds: number;
  /** Compared against when the email is unknown, so timing doesn't reveal it. */
  private readonly dummyHash: string;

  constructor(config: ConfigService) {
    this.rounds = Number(config.get('BCRYPT_ROUNDS') ?? 12);
    this.dummyHash = bcrypt.hashSync('dentalflow-dummy-password', this.rounds);
  }

  hash(password: string): Promise<string> {
    return bcrypt.hash(password, this.rounds);
  }

  verify(password: string, hash: string | undefined): Promise<boolean> {
    return bcrypt.compare(password, hash ?? this.dummyHash);
  }
}
