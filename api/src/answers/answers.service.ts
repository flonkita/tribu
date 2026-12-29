import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateAnswerDto } from './dto/create-answer.dto.js';
import { EventsGateway } from '../events/events.gateway.js'; // <-- L'import du Gateway

@Injectable()
export class AnswersService {
  constructor(
    private prisma: PrismaService,
    private eventsGateway: EventsGateway, // <-- L'injection dans le constructeur
  ) {}

  async create(postId: string, userId: string, data: CreateAnswerDto) {
    // 1. On enregistre en base de données
    const answer = await this.prisma.comment.create({
      data: {
        content: data.content,
        postId: postId,
        authorId: userId,
      },
    });

    // 2. On déclenche le signal en temps réel vers tous les clients
    this.eventsGateway.emitNewAnswer(answer);

    return answer;
  }

  async update(answerId: string, userId: string, data: CreateAnswerDto) {
    const answer = await this.prisma.comment.findUnique({
      where: { id: answerId },
    });

    if (!answer) {
      throw new NotFoundException('Commentaire introuvable.');
    }

    if (answer.authorId !== userId) {
      throw new ForbiddenException(
        'Vous ne pouvez modifier que vos propres commentaires.',
      );
    }

    const updatedAnswer = await this.prisma.comment.update({
      where: { id: answerId },
      data: { content: data.content },
      include: {
        author: {
          select: {
            username: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    this.eventsGateway.emitAnswerUpdated(updatedAnswer);
    return updatedAnswer;
  }

  async remove(answerId: string, userId: string) {
    const answer = await this.prisma.comment.findUnique({
      where: { id: answerId },
    });

    if (!answer) {
      throw new NotFoundException('Commentaire introuvable.');
    }

    if (answer.authorId !== userId) {
      throw new ForbiddenException(
        'Vous ne pouvez supprimer que vos propres commentaires.',
      );
    }

    await this.prisma.comment.delete({
      where: { id: answerId },
    });

    this.eventsGateway.emitAnswerDeleted({
      id: answerId,
      postId: answer.postId,
    });

    return { deleted: true, id: answerId };
  }
}
