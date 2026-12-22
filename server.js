const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {find}=require('geo-tz');
const fold=x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[-’']/g,' ').trim();
const cities=require('all-the-cities').map(c=>[fold(c.name),c.name,c.country,...c.loc.coordinates,c.population,c.adminCode]);
const assets={'/':['index.html','text/html'],'/astro.js':['node_modules/astronomy-engine/astronomy.browser.min.js','text/javascript'],'/time.js':['node_modules/luxon/build/global/luxon.min.js','text/javascript'],'/ritual.js':['ritual.js','text/javascript']};
let busy=false,count=0;
setInterval(()=>count=0,60000).unref();
async function serve(req,res){
 const u=new URL(req.url,'http://localhost');
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 function json(obj,status=200){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))}
 if(u.pathname==='/health')return json({aiReady:fs.existsSync('models/ready')});
 if(Object.hasOwn(assets,u.pathname)){
  const [file,mime]=assets[u.pathname];
  res.writeHead(200,{'Content-Type':mime+'; charset=utf-8'});
  fs.createReadStream(path.join(__dirname,file)).pipe(res);return;
 }
 if(u.pathname==='/cities'){
  const key=fold((u.searchParams.get('q')||'').slice(0,65));
  if(key.length<2)return json([]);
  const hits=cities.filter(c=>c[0].startsWith(key)).sort((a,b)=>(b[0]===key)-(a[0]===key)||(b[2]==='FR')-(a[2]==='FR')||b[5]-a[5]);
  return json(hits.slice(0,6).map(([,name,country,lon,lat,,region])=>({name,country,region,lon,lat,zone:find(lat,lon)[0]})));
 }
 if(u.pathname!=='/meaning'||req.method!=='POST')return json({},404);
 if(req.headers['content-type']!=='application/json'||req.headers['x-aubelyne']!=='1')return json({},403);
 if(!fs.existsSync('models/ready'))return json({},503);
 if(busy||++count>30)return json({},429);
 let text='';
 req.setEncoding('utf8');
 for await(const part of req){text+=part;if(text.length>5000)return json({},413)}
 const input=JSON.parse(text).text;
 if(typeof input!=='string'||!input.trim())return json({},400);
 busy=true;
 try{return json(await require('./ai').describe(input))}finally{busy=false}
}
http.createServer((req,res)=>serve(req,res).catch(()=>{if(!res.headersSent)res.writeHead(503);res.end()})).listen(process.env.PORT||3000,'0.0.0.0');
