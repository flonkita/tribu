import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterDto } from './dto/register.dto.js';
import * as bcrypt from 'bcrypt';
import { LoginDto } from './dto/login.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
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
}
