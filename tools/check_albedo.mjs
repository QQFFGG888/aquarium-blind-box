import { bakeTank } from '../web/tank.js';
const { baked } = bakeTank();
for (const name of ['far','mid','surface','fore']) {
  const b = baked.buffers[name];
  let n=0,rs=0,gs=0,bs=0, mx=0;
  for (let i=0;i<b.w*b.h;i++) { const p=i*4; if(!b.aux[p]) continue; n++; rs+=b.albedo[p]; gs+=b.albedo[p+1]; bs+=b.albedo[p+2]; mx=Math.max(mx,b.albedo[p],b.albedo[p+1],b.albedo[p+2]); }
  console.log(name, 'n=',n, 'avgRGB=', [rs/n|0, gs/n|0, bs/n|0], 'max', mx);
}
