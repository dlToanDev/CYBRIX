import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { CreatePricingRuleDto, ListPricingRulesDto } from './pricing.dto';
import { PricingService } from './pricing.service';

@Controller('pricing-rules')
export class PricingController {
  constructor(private readonly pricing: PricingService) {}

  @Get()
  @RequirePermissions('pricing.read')
  list(@Query() q: ListPricingRulesDto) {
    return this.pricing.list(q.zoneId);
  }

  @Post()
  @RequirePermissions('pricing.manage')
  create(@CurrentActor() actor: UserActor, @Body() dto: CreatePricingRuleDto) {
    return this.pricing.create(actor.id, dto);
  }
}
