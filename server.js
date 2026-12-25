const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(express.static(path.join(__dirname, 'public')));

io.on('connection', (socket) => {
  socket.on('join-room', (roomId, username) => {
    socket.join(roomId);
    socket.data.username = username || 'Kullanıcı';
    socket.data.roomId = roomId;

    // Odadaki diğer kişilere yeni birinin geldiğini bildir
    socket.to(roomId).emit('user-joined', { id: socket.id, username: socket.data.username });

    // Yeni gelen kişiye odada zaten kimler olduğunu gönder
    const users = [];
    const room = io.sockets.adapter.rooms.get(roomId);
    if (room) {
      for (const id of room) {
        if (id !== socket.id) {
          const s = io.sockets.sockets.get(id);
          users.push({ id, username: s?.data?.username || 'Kullanıcı' });
        }
      }
    }
    socket.emit('existing-users', users);
  });

  // WebRTC sinyalleşme mesajlarını karşı tarafa ilet
  socket.on('signal', ({ to, signal }) => {
    io.to(to).emit('signal', { from: socket.id, signal, username: socket.data.username });
  });

  // Metin sohbeti
  socket.on('chat-message', (msg) => {
    if (socket.data.roomId) {
      io.to(socket.data.roomId).emit('chat-message', {
        username: socket.data.username,
        text: msg,
        time: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
      });
    }
  });

  socket.on('disconnect', () => {
    if (socket.data.roomId) {
      socket.to(socket.data.roomId).emit('user-left', socket.id);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Mini Discord çalışıyor: http://localhost:${PORT}`));