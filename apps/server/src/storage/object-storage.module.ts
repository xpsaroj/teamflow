import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { ObjectStorage } from './object-storage';
import { Uploads } from './uploads';

@Module({
  imports: [DatabaseModule],
  providers: [ObjectStorage, Uploads],
  exports: [ObjectStorage, Uploads],
})
export class ObjectStorageModule {}
