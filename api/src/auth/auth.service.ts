import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import multer from 'multer';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterDto } from './dto/register.dto.js';
import * as bcrypt from 'bcrypt';
import { LoginDto } from './dto/login.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { MediaService } from '../media/media.service.js';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private mediaService: MediaService,
    private jwtService: JwtService,
  ) {}

  async register(registerDto: RegisterDto) {
    // 1. Génération d'un username temporaire silencieux (ex: "andre_842")
    const fallbackUsername =
      registerDto.username ||
      `${registerDto.firstName?.toLowerCase()}_${Math.floor(Math.random() * 1000)}`;

    // 2. Vérifier si l'utilisateur existe déjà
    const existingUser = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: registerDto.email }, { username: fallbackUsername }],
      },
    });

    if (existingUser) {
      throw new ConflictException('Cet email ou ce pseudo est déjà pris.');
    }

    // 3. Hacher le mot de passe
    const hashedPassword = await bcrypt.hash(registerDto.password, 10);

    // 4. Enregistrer l'utilisateur dans PostgreSQL
    const newUser = await this.prisma.user.create({
      data: {
        email: registerDto.email,
        firstName: registerDto.firstName,
        lastName: registerDto.lastName,
        password: hashedPassword,
        username: fallbackUsername, // <-- On injecte le pseudo généré
      },
    });

    // 5. Sécurité : extraire et retirer le mot de passe haché
    const { password, ...userWithoutPassword } = newUser;

    return userWithoutPassword;
  }

  async login(loginDto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: loginDto.email },
    });

    if (!user) {
      throw new UnauthorizedException('Identifiants incorrects');
    }

    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Identifiants incorrects');
    }

    // Le jeton JWT emporte le username auto-généré sans perturber le front
    const payload = { sub: user.id, username: user.username, role: user.role };

    return {
      access_token: await this.jwtService.signAsync(payload),
    };
  }

  async getProfile(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        firstName: true,
        lastName: true,
        email: true,
        avatarUrl: true,
      },
    });
  }

  async updateProfile(userId: string, data: UpdateProfileDto) {
    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data: {
          ...(data.firstName !== undefined && {
            firstName: data.firstName.trim(),
          }),
          ...(data.lastName !== undefined && {
            lastName: data.lastName.trim(),
          }),
          ...(data.username !== undefined && {
            username: data.username.trim(),
          }),
        },
        select: {
          id: true,
          username: true,
          firstName: true,
          lastName: true,
          email: true,
          avatarUrl: true,
        },
      });
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictException('Ce pseudo est déjà utilisé.');
      }
      throw error;
    }
  }

  async updateAvatar(userId: string, file: Express.Multer.File) {
    const currentUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { avatarUrl: true },
    });

    const newAvatarUrl = await this.mediaService.uploadAvatar(userId, file);

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: newAvatarUrl },
      select: {
        id: true,
        username: true,
        firstName: true,
        lastName: true,
        email: true,
        avatarUrl: true,
      },
    });

    // Nettoyage de l'ancien avatar s'il existait sur Supabase
    if (currentUser?.avatarUrl) {
      await this.mediaService.deleteFiles([currentUser.avatarUrl]);
    }

    return updatedUser;
  }
}
