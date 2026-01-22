import WebTorrent from 'webtorrent';
import http from 'http';
import mime from 'mime';
import { exec } from 'child_process';

import * as readline from 'node:readline/promises';

async function prompt(mLink) {

  let rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  try {

    if (!mLink) {

      let answer = await rl.question('Enter Magnet Link or Torrent URL: ');
      return answer;

    } else if (mLink.length > 9 && mLink.startsWith('magnet:')) {

        return mLink;

    } else {

      console.log('No valid Magnet Link provided.');
      let answer = await rl.question('Enter Magnet Link or Torrent URL: ');

      if (answer.length > 9 && answer.startsWith('magnet:')) {

        return answer;

      }

    }
  } finally {
    rl.close();
  }
}

let uri = await prompt();
let port = 8888;
let client = new WebTorrent();


if (Number.isInteger(port) === false) {
  console.error('Invalid port number. Using default port 8888.');
  port = 8888;
} else {
  console.log('Using port:', port);
}

console.log('Adding Magnet Link to play queue:',uri.substring(0, 120),'...');

client.add(uri, torrent => {
  let file = torrent.files.find(f => f.name.endsWith('.mp4') || f.name.endsWith('.mkv'));
  let ofile = torrent.files.find(f => f.name.endsWith('/\..*/'));

  if (!file) {
    console.log('Hidden file detected:', ofile.name);
    if (ofile) { 
      if ((file.fileName !== file.name.endsWith('.mp4')) || (file.fileName !== file.name.endsWith('.mkv'))) {
        console.error('No playable video file inside the torrent.');
        return false;
      } 
    }
  }
  
  console.log('Torrent info hash:', torrent.infoHash);
 
  if (!file) {
    console.error('No playable video file inside the torrent.');
    return;
  }
  
  let server = http.createServer((req, res) => {
    let range = req.headers.range;
    let fileSize = file.length;
    let mimeType = mime.getType(file.name) || 'video/mp4';
    
    if (!range) {
      let stream = file.createReadStream({ start, end });
      
      res.writeHead(200, {'Content-Length': fileSize, 'Content-Type': mimeType});

      stream.on('error', err => {

        console.error('Stream Error:', err);
        res.end();
      });

      req.on('close', () => {

        stream.destroy();
        console.log('Client disconnected');
      });

      stream.pipe(res);
    } else {
      let [startStr, endStr] = range.replace(/bytes=/, '').split('-');
      let start = parseInt(startStr, 10);
      let end = endStr ? parseInt(endStr, 10) : fileSize - 1;
      let chunkSize = end - start + 1;
      let stream = file.createReadStream({ start, end });

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': mimeType
      });

      req.on('start', () => {
        console.log('Client connected');
      });

      stream.on('error', err => {
        console.error('Stream error:', err);
        res.end();
      });

      req.on('close', () => {
        console.log('Client disconnected');
        stream.destroy();
      });

      torrent.on('download', () => {
        let progress = (torrent.progress * 100).toFixed(2);
        let uploaded = (torrent.uploaded / 1024).toFixed(2);
        let downloaded = (torrent.downloaded / 1024).toFixed(2);
        let ratio = (uploaded / downloaded).toFixed(2);
        let peers = torrent.numPeers;
        let uploadSpeed = (torrent.uploadSpeed / 1024).toFixed(2);
        let downloadSpeed = (torrent.downloadSpeed / 1024).toFixed(2);
        let speeds = `↓ ${downloadSpeed} kB/s ↑ ${uploadSpeed} kB/s`;

        let percentages = [1, 2, 3, 4, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100];

        if (percentages.includes(progress) && percentages % 5) {
          popnum = progress
          console.log(`Progress: ${progress}% - Speed: ${speeds}`);
          percentages.pop(popnum);
          console.log('popped ', popnum);
        }

        if ((torrent.progress).toFixed(0) === 1) { 

          if (typeof seeders === 'undefined') seeders = 0;
          
          console.log(`Progress: ${progress}% - Speed: ${speeds}`);
          console.log(`Uploaded: ${(uploaded/1024).toFixed(2)} MB - Downloaded: ${(downloaded/1024).toFixed(2)} MB - Ratio: ${ratio} - Peers: ${peers}`);
        } 
      });

      stream.pipe(res);
    }
  });


  
  server.listen(port, () => {
    console.log(`Streaming on http://localhost:${port}`);
    console.log('Launching VLC player...');

    exec(`vlc --network-caching=1000 http://localhost:${port}`, err => {
      if (err) {
        console.error('Failed to launch VLC:', err);
      } else {
        console.log('VLC player closed');
      }
    });
  });
});