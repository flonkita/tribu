import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { MediaService } from '../media/media.service.js';
import { EventsGateway } from '../events/events.gateway.js';
import { CreatePostDto } from './dto/create-post.dto.js';

const POST_INCLUDE = {
  author: {
    select: {
      username: true,
      firstName: true,
      lastName: true,
      avatarUrl: true,
    },
  },
  medias: true,
  comments: {
    include: {
      author: {
        select: {
          username: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  },
};

@Injectable()
export class PostsService {
  constructor(
    private prisma: PrismaService,
    private mediaService: MediaService,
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
            firstName: true,
            lastName: true,
            avatarUrl: true,
          },
        },
        medias: true,
        comments: {
          include: {
            author: {
              select: {
                username: true,
                firstName: true,
                lastName: true,
                avatarUrl: true,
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
            firstName: true,
            lastName: true,
            avatarUrl: true,
          },
        },
        medias: true,
        comments: {
          include: {
            author: {
              select: {
                username: true,
                firstName: true,
                lastName: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
    });
  }

  async update(postId: string, userId: string, data: CreatePostDto) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });

    if (!post) {
      throw new NotFoundException('Publication introuvable.');
    }

    if (post.authorId !== userId) {
      throw new ForbiddenException(
        'Vous ne pouvez modifier que vos propres publications.',
      );
    }

    const updatedPost = await this.prisma.post.update({
      where: { id: postId },
      data: { content: data.content },
      include: {
        author: {
          select: {
            username: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
          },
        },
        medias: true,
        comments: {
          include: {
            author: {
              select: {
                username: true,
                firstName: true,
                lastName: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
    });

    this.eventsGateway.emitPostUpdated(updatedPost);
    return updatedPost;
  }

  async remove(postId: string, userId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      include: { medias: true },
    });

    if (!post) {
      throw new NotFoundException('Publication introuvable.');
    }

    if (post.authorId !== userId) {
      throw new ForbiddenException(
        'Vous ne pouvez supprimer que vos propres publications.',
      );
    }

    // 1. Nettoyage des fichiers sur Supabase Storage
    if (post.medias.length > 0) {
      await this.mediaService.deleteFiles(post.medias.map((m) => m.url));
    }

    // 2. Suppression en base de données (sécurisée sans dépendre de Cascade)
    await this.prisma.$transaction([
      this.prisma.comment.deleteMany({ where: { postId } }),
      this.prisma.media.deleteMany({ where: { postId } }),
      this.prisma.post.delete({ where: { id: postId } }),
    ]);

    // 3. Synchronisation temps réel
    this.eventsGateway.emitPostDeleted(postId);

    return { deleted: true, id: postId };
  }

  async findByAuthor(userId: string) {
    return this.prisma.post.findMany({
      where: { authorId: userId },
      orderBy: { createdAt: 'desc' },
      include: POST_INCLUDE,
    });
  }
}
