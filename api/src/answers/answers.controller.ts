import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  ParseUUIDPipe,
  UsePipes,
  ValidationPipe,
  Delete,
  Patch,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AnswersService } from './answers.service.js';
import { CreateAnswerDto } from './dto/create-answer.dto.js';

@Controller('posts') // Remarque : on se greffe sur la route posts !
export class AnswersController {
  constructor(private readonly answersService: AnswersService) {}

  @Post(':postId/answers')
  @UseGuards(AuthGuard('jwt'))
  @UsePipes(new ValidationPipe({ whitelist: true }))
  async create(
    @Param('postId', ParseUUIDPipe) postId: string,
    @Body() createAnswerDto: CreateAnswerDto,
    @Request() req: { user: { userId: string } },
  ) {
    return this.answersService.create(postId, req.user.userId, createAnswerDto);
  }

  @Patch(':postId/answers/:answerId')
  @UseGuards(AuthGuard('jwt'))
  @UsePipes(new ValidationPipe({ whitelist: true }))
  async update(
    @Param('answerId', ParseUUIDPipe) answerId: string,
    @Body() updateAnswerDto: CreateAnswerDto,
    @Request() req: { user: { userId: string } },
  ) {
    return this.answersService.update(
      answerId,
      req.user.userId,
      updateAnswerDto,
    );
  }

  @Delete(':postId/answers/:answerId')
  @UseGuards(AuthGuard('jwt'))
  async remove(
    @Param('answerId', ParseUUIDPipe) answerId: string,
    @Request() req: { user: { userId: string } },
  ) {
    return this.answersService.remove(answerId, req.user.userId);
  }
}
