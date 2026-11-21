import { Global, Module } from '@nestjs/common';
import { LedgerService } from './ledger.service';
import { MeController } from '../me/me.controller';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';
import { WalletController } from './wallet.controller';
import { WalletService } from './wallet.service';

@Global()
@Module({ controllers: [WalletController, TransactionsController, MeController], providers: [LedgerService, WalletService, TransactionsService], exports: [LedgerService] })
export class WalletModule {}
