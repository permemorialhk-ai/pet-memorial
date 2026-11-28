const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const srv=http.createServer((q,s)=>{const f=path.join(__dirname,q.url.split('?')[0]);try{const d=fs.readFileSync(f);s.setHeader('content-type',f.endsWith('.html')?'text/html':'text/javascript');s.end(d)}catch{s.statusCode=404;s.end()}}).listen(3199,async()=>{
const b=await chromium.launch();const p=await b.newPage({viewport:{width:2560,height:1300}});p.on('pageerror',e=>console.log('PE',e.message));
await p.goto('http://localhost:3199/sheet.html');await p.waitForFunction('window.DONE',null,{timeout:60000});console.log('ERR',await p.evaluate('window.ERR'));
await p.screenshot({path:__dirname+'/sheet.png',fullPage:true});await b.close();srv.close()});
