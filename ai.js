const model='Xenova/paraphrase-multilingual-MiniLM-L12-v2';
let extractor;
async function embed(text){
 if(!extractor)extractor=(async()=>{
   const {env,pipeline}=await import('@huggingface/transformers');
   env.allowRemoteModels=false;
   env.localModelPath=__dirname+'/models/';
   return pipeline('feature-extraction',model,{dtype:'q8',session_options:{intraOpNumThreads:1,interOpNumThreads:1,graphOptimizationLevel:'disabled',enableCpuMemArena:false}});
 })();
 const pipe=await extractor;
 const tokens=await pipe(text.slice(0,800),{pooling:'mean',normalize:true});
 return Array.from(tokens.data,x=>Math.round(x*10000)/10000);
}
module.exports={embed};
const anchors={
 pursuit:'On me poursuit, je tente de fuir et de me cacher, j’ai peur.',
 flight:'Je vole dans les airs, libre au-dessus des paysages.',
 late:'Je suis en retard, je rate le train ou mon avion part sans moi.',
 lost:'Je suis perdue et je ne retrouve plus mon chemin dans un endroit inconnu.',
 test:'Je passe un examen sans avoir révisé, je ne connais aucune réponse.',
 reunion:'Je retrouve une personne qui me manque et je la prends dans mes bras.',
 fall:'Je tombe dans le vide, le sol se dérobe sous mes pieds.',
 voice:'Je veux crier mais aucun son ne sort de ma bouche.',
 home:'Je retourne dans la maison de mon enfance et découvre des pièces oubliées.',
 work:'Au travail, mes collègues et mon responsable me mettent sous pression.',
 ocean:'La mer monte, des vagues immenses envahissent la plage.'
};
let refs;
async function describe(input){
 if(!refs){
   refs={};
   for(const [id,prompt] of Object.entries(anchors))refs[id]=await embed(prompt);
 }
 const vector=await embed(input);
 const scores=Object.entries(refs).map(([id,v])=>[id,v.reduce((s,n,i)=>s+n*vector[i],0)]).sort((a,b)=>b[1]-a[1]);
 return {vector,topic:scores[0][1]>.51&&scores[0][1]-scores[1][1]>.055?scores[0][0]:null};
}
module.exports.describe=describe;
