import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  extractMultipartPayload,
  type MultipartRequest,
} from '../common/multipart.js';
import {
  itemDetailDtoSchema,
  itemDtoSchema,
  paginatedItemsDtoSchema,
  type ItemDetailDto,
  type ItemDto,
  type PaginatedItemsDto,
} from './items.dto.js';
import {
  createItemSchema,
  listItemsQuerySchema,
  updateItemSchema,
  type CreateItemDto,
  type ListItemsQueryDto,
  type UpdateItemDto,
} from './items.schemas.js';
import { ItemsService } from './items.service.js';

@ApiTags('Items')
@Controller('items')
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @Get()
  @ApiOperation({ summary: 'List items with pagination, filtering, and FTS' })
  @ApiOkResponse({ standardSchema: paginatedItemsDtoSchema })
  findAll(
    @Query({ schema: listItemsQuerySchema })
    query: ListItemsQueryDto,
  ): Promise<PaginatedItemsDto> {
    return this.itemsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get item by ID' })
  @ApiOkResponse({ standardSchema: itemDetailDtoSchema })
  findById(@Param('id', ParseUUIDPipe) id: string): Promise<ItemDetailDto> {
    return this.itemsService.findById(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create item' })
  @ApiCreatedResponse({ standardSchema: itemDtoSchema })
  create(
    @Body({ schema: createItemSchema })
    dto: CreateItemDto,
  ): Promise<ItemDto> {
    return this.itemsService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update item' })
  @ApiOkResponse({ standardSchema: itemDtoSchema })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: updateItemSchema })
    dto: UpdateItemDto,
  ): Promise<ItemDto> {
    return this.itemsService.update(id, dto);
  }

  @Post(':id/attachment')
  @ApiOperation({ summary: 'Upload an attachment file for an item' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOkResponse({ standardSchema: itemDetailDtoSchema })
  async uploadAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: MultipartRequest,
  ): Promise<ItemDetailDto> {
    const { file } = await extractMultipartPayload(req);
    return this.itemsService.uploadAttachment(id, file);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete item' })
  @ApiOkResponse({ standardSchema: itemDtoSchema })
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<ItemDto> {
    return this.itemsService.remove(id);
  }
}
