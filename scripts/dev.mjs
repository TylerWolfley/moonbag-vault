import http from 'node:http';import worker from '../dist/server/index.js';
const port=Number(process.env.PORT||3000);
http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1:'+port),r=await worker.fetch(new Request(u));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}catch(e){res.writeHead(500);res.end('Preview error')}}).listen(port,'0.0.0.0',()=>console.log('Preview listening '+port))
