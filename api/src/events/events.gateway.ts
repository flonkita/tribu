import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: {
    origin: '*', // À remplacer par process.env.FRONTEND_URL en production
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
}
