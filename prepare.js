const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const repo='Xenova/paraphrase-multilingual-MiniLM-L12-v2';
const hashes={
 'config.json':'05b570bff786faa5c4604152aa16f19f77ed6dfc31e47dd0f3dd987078693ac7',
 'tokenizer.json':'b60b6b43406a48bf3638526314f3d232d97058bc93472ff2de930d43686fa441',
 'tokenizer_config.json':'3f5961b9ac86288cccdb97f32fb848d6187c78e1603958c53f3ea1f296b7d8a2',
 'onnx/model_quantized.onnx':'66fc00f5f29afcaff34092e1bdd20008ca3918265a82fb9695a551e510cc4ebc'
};
async function download(file){
 const target='models/'+repo+'/'+file;
 fs.mkdirSync(path.dirname(target),{recursive:true});
 let data;
 if(fs.existsSync(target))data=fs.readFileSync(target);
 else{
   const res=await fetch('https://huggingface.co/'+repo+'/resolve/main/'+file,{signal:AbortSignal.timeout(100000)});
   if(!res.ok)throw Error('Model fetch '+res.status);
   data=Buffer.from(await res.arrayBuffer());
 }
 if(crypto.createHash('sha256').update(data).digest('hex')!==hashes[file])throw Error('Unexpected artifact '+file);
 fs.writeFileSync(target,data);
}
Promise.all(Object.keys(hashes).map(download)).then(()=>fs.writeFileSync('models/ready','1')).catch(e=>console.warn('Semantic search disabled:',e.message));
