import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  createStockItemSchema,
  createStockItemsSchema,
  createStockMovementSchema,
  createStockOrderSchema,
  receiveStockOrderSchema,
  stockCountSchema,
  stockListQuerySchema,
  supplierSchema,
  treatmentSuppliesSchema,
  updateStockItemSchema,
  updateSupplierSchema,
  type CreateStockItemsValues,
  type CreateStockItemValues,
  type CreateStockMovementValues,
  type CreateStockOrderValues,
  type ReceiveStockOrderValues,
  type StockCountInput,
  type StockItemDetailDto,
  type StockItemDto,
  type StockListQuery,
  type StockOrderDto,
  type StockSummaryDto,
  type SupplierDto,
  type SupplierValues,
  type TreatmentSuppliesDto,
  type TreatmentSuppliesInput,
  type UpdateStockItemValues,
  type UpdateSupplierValues,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser } from '../../common/auth/decorators';
import { RequiresFeature } from '../../common/plan/plan.guard';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { StockOrdersService } from './stock-orders.service';
import { StockService } from './stock.service';

const uuid = new ParseUUIDPipe();

/** The whole team works with the stock. Prices are only read and written by the owner. */
@RequiresFeature('STOCK')
@Controller('stock')
export class StockController {
  constructor(
    private readonly stock: StockService,
    private readonly orders: StockOrdersService,
  ) {}

  @Get('summary')
  summary(@CurrentUser() user: AuthUser): Promise<StockSummaryDto> {
    return this.stock.summary(user);
  }

  @Get('items')
  list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(stockListQuerySchema)) query: StockListQuery,
  ): Promise<StockItemDto[]> {
    return this.stock.list(user, query);
  }

  @Get('items/:id')
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
  ): Promise<StockItemDetailDto> {
    return this.stock.get(user, id);
  }

  @Post('items')
  async create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createStockItemSchema))
    body: CreateStockItemValues,
  ): Promise<StockItemDto> {
    return (await this.stock.create(user, [body]))[0];
  }

  @Post('items/batch')
  createMany(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createStockItemsSchema))
    body: CreateStockItemsValues,
  ): Promise<StockItemDto[]> {
    return this.stock.create(user, body.items);
  }

  @Patch('items/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(updateStockItemSchema))
    body: UpdateStockItemValues,
  ): Promise<StockItemDto> {
    return this.stock.update(user, id, body);
  }

  @Post('items/:id/movements')
  move(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(createStockMovementSchema))
    body: CreateStockMovementValues,
  ): Promise<StockItemDto> {
    return this.stock.move(user, id, body);
  }

  @Post('count')
  @HttpCode(204)
  count(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(stockCountSchema)) body: StockCountInput,
  ): Promise<void> {
    return this.stock.count(user, body);
  }

  @Get('suppliers')
  suppliers(@CurrentUser() user: AuthUser): Promise<SupplierDto[]> {
    return this.stock.suppliers(user);
  }

  @Post('suppliers')
  createSupplier(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(supplierSchema)) body: SupplierValues,
  ): Promise<SupplierDto> {
    return this.stock.createSupplier(user, body);
  }

  @Patch('suppliers/:id')
  updateSupplier(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(updateSupplierSchema))
    body: UpdateSupplierValues,
  ): Promise<SupplierDto> {
    return this.stock.updateSupplier(user, id, body);
  }

  @Get('orders')
  listOrders(@CurrentUser() user: AuthUser): Promise<StockOrderDto[]> {
    return this.orders.list(user);
  }

  @Post('orders')
  order(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createStockOrderSchema))
    body: CreateStockOrderValues,
  ): Promise<StockOrderDto> {
    return this.orders.create(user, body);
  }

  @Post('orders/:id/receive')
  @HttpCode(200)
  receive(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(receiveStockOrderSchema))
    body: ReceiveStockOrderValues,
  ): Promise<StockOrderDto> {
    return this.orders.receive(user, id, body);
  }

  @Post('orders/:id/cancel')
  @HttpCode(200)
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
  ): Promise<StockOrderDto> {
    return this.orders.cancel(user, id);
  }

  @Get('treatments')
  treatments(@CurrentUser() user: AuthUser): Promise<TreatmentSuppliesDto[]> {
    return this.stock.treatments(user);
  }

  @Put('treatments/:serviceId')
  @HttpCode(204)
  setTreatment(
    @CurrentUser() user: AuthUser,
    @Param('serviceId', uuid) serviceId: string,
    @Body(new ZodValidationPipe(treatmentSuppliesSchema))
    body: TreatmentSuppliesInput,
  ): Promise<void> {
    return this.stock.setTreatment(user, serviceId, body);
  }
}
