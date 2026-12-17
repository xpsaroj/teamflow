import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../modules/auth/auth.module';
import { PostgresRealtime } from './postgres-realtime';
import { RealtimeGateway } from './realtime.gateway';

@Module({
  imports: [AuthModule, DatabaseModule],
  providers: [RealtimeGateway, PostgresRealtime],
})
export class RealtimeModule {}
