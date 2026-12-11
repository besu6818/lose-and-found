import { io, type Socket } from 'socket.io-client';

const baseURL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000/api/v1';
const socketUrl = baseURL.replace(/\/api\/v1\/?$/, '');

let socket: Socket | null = null;

export function getSocket(): Socket {
    if (!socket) {
        socket = io(socketUrl, {
            withCredentials: true,
            transports: ['websocket', 'polling'],
        });
    }
    return socket;
}

export function disconnectSocket(): void {
    socket?.disconnect();
    socket = null;
}
