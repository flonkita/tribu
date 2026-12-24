import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { EventsGateway } from '../events/events.gateway.js';
import { CreatePostDto } from './dto/create-post.dto.js';

@Injectable()
export class PostsService {
  constructor(
    private prisma: PrismaService,
    private eventsGateway: EventsGateway,
  ) {}

  async create(data: CreatePostDto, userId: string) {
    const newPost = await this.prisma.post.create({
      data: {
        content: data.content,
        authorId: userId,
      },
      include: {
        author: {
          select: {
            username: true,
            avatarUrl: true,
          },
        },
        medias: true,
        comments: {
          include: {
            author: {
              select: {
                username: true,
              },
            },
          },
        },
      },
    });

    this.eventsGateway.emitNewPost(newPost);
    return newPost;
  }

  async findAll() {
    return this.prisma.post.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        author: {
          select: {
            username: true,
            avatarUrl: true,
          },
        },
        medias: true,
        comments: {
          include: {
            author: {
              select: {
                username: true,
              },
            },
          },
        },
      },
    });
  }
}
