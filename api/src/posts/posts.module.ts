import { Module } from '@nestjs/common';
import { PostsController } from './posts.controller.js';
import { PostsService } from './posts.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { MediaModule } from '../media/media.module.js';

@Module({
  imports: [PrismaModule, MediaModule],
  controllers: [PostsController],
  providers: [PostsService],
})
export class PostsModule {}
