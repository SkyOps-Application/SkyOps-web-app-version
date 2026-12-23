import { Server, ServerOptions } from 'socket.io';
import type { Server as HttpServer } from 'http';
import { ServerToClientEvents, ClientToServerEvents } from '@atc-radar-sim/shared';
import jwt, { JwtPayload, VerifyErrors } from 'jsonwebtoken';
import dotenv from 'dotenv';
import path from 'path';

// Load env from backend root
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const JWT_SECRET = process.env.JWT_SECRET_KEY || 'dev-secret-key-change-in-prod';

// Extend Socket type to include user data
declare module 'socket.io' {
    interface Socket {
        userId?: string;
    }
}

class SocketService {
    private static instance: SocketService;
    public io: Server<ClientToServerEvents, ServerToClientEvents> | null = null;

    private constructor() { }

    static getInstance(): SocketService {
        if (!SocketService.instance) {
            SocketService.instance = new SocketService();
        }
        return SocketService.instance;
    }

    initialize(httpServer: HttpServer, options?: Partial<ServerOptions>) {
        this.io = new Server(httpServer, options);

        // Authentication Middleware
        this.io.use((socket, next) => {
            const token = socket.handshake.auth.token;

            if (!token) {
                console.log('No token provided, treating as guest/anonymous');
                return next();
            }

            jwt.verify(token, JWT_SECRET, (err: VerifyErrors | null, decoded: string | JwtPayload | undefined) => {
                if (err) {
                    console.error('Socket Auth Error:', err.message);
                    return next(new Error('Authentication error'));
                }

                socket.userId = typeof decoded === 'object' ? decoded.sub : undefined;
                console.log(`Socket Auth Success: User ${socket.userId} connected`);
                next();
            });
        });

        return this.io;
    }
}

export const socketService = SocketService.getInstance();
