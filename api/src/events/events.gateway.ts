import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: {
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      const allowedOrigins = (
        process.env.FRONTEND_URL || 'http://localhost:3001'
      )
        .split(',')
        .map((o) => o.trim().replace(/\/$/, ''));

      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Origine WebSocket non autorisée'));
      }
    },
    credentials: true,
  },
})
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  handleConnection(client: Socket) {
    console.log(`📡 Nouveau client connecté : ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`🔌 Client déconnecté : ${client.id}`);
  }

  emitNewAnswer(answer: any) {
    this.server.emit('newAnswer', answer);
  }

  emitNewPost(post: any) {
    this.server.emit('newPost', post);
  }

  emitNewMedia(media: any) {
    this.server.emit('newMedia', media);
  }

  emitPostUpdated(post: any) {
    this.server.emit('postUpdated', post);
  }

  emitPostDeleted(postId: string) {
    this.server.emit('postDeleted', { id: postId });
  }

  emitAnswerUpdated(answer: any) {
    this.server.emit('answerUpdated', answer);
  }

  emitAnswerDeleted(payload: { id: string; postId: string }) {
    this.server.emit('answerDeleted', payload);
  }
}
