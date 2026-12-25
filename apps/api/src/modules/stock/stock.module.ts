import { Module } from '@nestjs/common';
import { StockOrdersService } from './stock-orders.service';
import { StockUseService } from './stock-use.service';
import { StockController } from './stock.controller';
import { StockService } from './stock.service';

@Module({
  controllers: [StockController],
  providers: [StockService, StockOrdersService, StockUseService],
  exports: [StockUseService],
})
export class StockModule {}
