import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { EventsGateway } from '../events/events.gateway.js';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { extname } from 'path';
import 'multer';

@Injectable()
export class MediaService {
  private supabase: SupabaseClient;

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
    private eventsGateway: EventsGateway,
  ) {
    const supabaseUrl = this.configService.get<string>('SUPABASE_URL')!;
    const supabaseKey = this.configService.get<string>('SUPABASE_KEY')!;
    this.supabase = createClient(supabaseUrl, supabaseKey);
  }

  async uploadToPost(
    postId: string,
    file: Express.Multer.File,
    mediaType: 'IMAGE' | 'VIDEO',
  ) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const fileExt = extname(file.originalname);
    const fileName = `${postId}/${uniqueSuffix}${fileExt}`;

    const { error } = await this.supabase.storage
      .from('medias')
      .upload(fileName, file.buffer, {
        contentType: file.mimetype,
      });

    if (error) {
      throw new InternalServerErrorException(
        "Erreur lors de l'upload vers Supabase : " + error.message,
      );
    }

    const { data: publicUrlData } = this.supabase.storage
      .from('medias')
      .getPublicUrl(fileName);

    const newMedia = await this.prisma.media.create({
      data: {
        url: publicUrlData.publicUrl,
        type: mediaType,
        postId: postId,
      },
    });

    this.eventsGateway.emitNewMedia(newMedia);
    return newMedia;
  }

  async deleteFiles(urls: string[]) {
    if (urls.length === 0) return;

    const paths = urls
      .map((url) => url.split('/object/public/medias/')[1])
      .filter((path): path is string => Boolean(path));

    if (paths.length === 0) return;

    const { error } = await this.supabase.storage.from('medias').remove(paths);
    if (error) {
      console.error('Erreur suppression Supabase Storage :', error.message);
    }
  }

  async uploadAvatar(userId: string, file: Express.Multer.File) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const fileExt = extname(file.originalname) || '.jpg';
    const fileName = `avatars/${userId}/${uniqueSuffix}${fileExt}`;

    const { error } = await this.supabase.storage
      .from('medias')
      .upload(fileName, file.buffer, {
        contentType: file.mimetype,
      });

    if (error) {
      throw new InternalServerErrorException(
        "Erreur lors de l'upload de l'avatar : " + error.message,
      );
    }

    const { data: publicUrlData } = this.supabase.storage
      .from('medias')
      .getPublicUrl(fileName);

    return publicUrlData.publicUrl;
  }
}
