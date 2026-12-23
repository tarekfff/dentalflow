import { Global, Module } from '@nestjs/common';
import { OpenWaClient } from './openwa.client';
import { WhatsappProvider } from './whatsapp-provider';
import { WhatsappController } from './whatsapp.controller';
import { WhatsappProcessor } from './whatsapp.processor';
import { WhatsappQueue } from './whatsapp.queue';
import { WhatsappService } from './whatsapp.service';
import { WhatsappWorker } from './whatsapp.worker';

@Global()
@Module({
  controllers: [WhatsappController],
  providers: [
    { provide: WhatsappProvider, useClass: OpenWaClient },
    WhatsappQueue,
    WhatsappProcessor,
    WhatsappService,
    WhatsappWorker,
  ],
  exports: [WhatsappQueue],
})
export class WhatsappModule {}
